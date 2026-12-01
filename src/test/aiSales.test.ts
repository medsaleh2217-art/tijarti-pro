import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AI_SALES_SETTINGS,
  applyLenientDefaults,
  createDraftFromAiResponse,
  draftToSaleProposal,
  getNextClarification,
  matchSavedRule,
  mergeDraftWithAiFollowUp,
  normalizeArabicText,
  parseArabicNumber,
  resolveAiSaleProposal,
  tryApplyDirectAnswer,
  tryMatchExactPresetRule,
} from '../lib/aiSales'
import type { AiSalesRule, Party, Product, WithId } from '../lib/types'

const products: WithId<Product>[] = [
  { id: 'p1', name: 'المسك الأبيض', unit: 'علبة', buy: 300, sell: 500, qty: 15, min: 3, createdAt: 1000 },
  { id: 'p2', name: 'شاي أخضر', unit: 'قطعة', buy: 100, sell: 150, qty: 2, min: 2, createdAt: 1000 },
]

const customers: WithId<Party>[] = [
  { id: 'c1', name: 'أحمد سالم', phone: '22001122', debt: 0, createdAt: 1000 },
]

const rules: WithId<AiSalesRule>[] = [
  {
    id: 'r1',
    phrase: 'تم بيع',
    label: 'أمر البيع السريع',
    mode: 'smart_parse',
    active: true,
    by: 'المالك',
    createdAt: 1000,
  },
  {
    id: 'r2',
    phrase: 'تم بيع باقة المسك المعتادة',
    label: 'باقة المسك',
    mode: 'preset_sale',
    active: true,
    defaultProductId: 'p1',
    defaultProductName: 'المسك الأبيض',
    defaultQty: 3,
    defaultPrice: 500,
    defaultCustomerName: 'زبون مباشر',
    defaultMethod: 'cash',
    by: 'المالك',
    createdAt: 2000,
  },
]

describe('normalizeArabicText & matchSavedRule & parseArabicNumber', () => {
  it('normalizes Arabic letters and digits and prefers longest matching rule', () => {
    expect(normalizeArabicText('تمّ بَيع ٣ عُلَب')).toBe('تم بيع 3 علب')
    const hit1 = matchSavedRule('تم بيع ثلاث علب من المسك', rules, DEFAULT_AI_SALES_SETTINGS)
    expect(hit1.triggerFound).toBe(true)
    expect(hit1.matchedRule?.id).toBe('r1')

    const hit2 = matchSavedRule('تم بيع باقة المسك المعتادة الآن', rules, DEFAULT_AI_SALES_SETTINGS)
    expect(hit2.triggerFound).toBe(true)
    expect(hit2.matchedRule?.id).toBe('r2')
  })

  it('parses Arabic numerals, number words, dual nouns, and compound hundreds', () => {
    expect(parseArabicNumber('٣')).toBe(3)
    expect(parseArabicNumber('ثلاث')).toBe(3)
    expect(parseArabicNumber('علبتين')).toBe(2)
    expect(parseArabicNumber('نصف')).toBe(0.5)
    expect(parseArabicNumber('خمسمائة')).toBe(500)
    expect(parseArabicNumber('الف وخمسمائة')).toBe(1500)
  })
})

describe('resolveAiSaleProposal', () => {
  it('builds auto-executable SaleInput when product, qty, and stock are valid', () => {
    const res = resolveAiSaleProposal({
      parsed: {
        matched: true,
        summaryArabic: 'بيع 3 علب من المسك الأبيض',
        method: 'cash',
        items: [{ productId: 'p1', productName: 'المسك الأبيض', qty: 3, unitPrice: 500, priceMode: 'unit' }],
      },
      matchedRule: rules[0],
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })

    expect(res.canAutoExecute).toBe(true)
    expect(res.warnings).toHaveLength(0)
    expect(res.total).toBe(1500)
    expect(res.saleInput).toEqual({
      items: [{ productId: 'p1', qty: 3, price: 500 }],
      discount: 0,
      method: 'cash',
      paid: 1500,
      customer: { name: 'زبون مباشر', saveToCustomers: false },
    })
  })

  it('supports total-price phrasing and preset_sale rule fallback', () => {
    const totalRes = resolveAiSaleProposal({
      parsed: {
        matched: true,
        method: 'cash',
        items: [{ productName: 'المسك الابيض', qty: 3, unitPrice: 1500, priceMode: 'total' }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(totalRes.canAutoExecute).toBe(true)
    expect(totalRes.previewItems[0].price).toBe(500)

    const presetRes = resolveAiSaleProposal({
      parsed: { matched: true, items: [] },
      matchedRule: rules[1],
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(presetRes.canAutoExecute).toBe(true)
    expect(presetRes.total).toBe(1500)
  })

  it('blocks auto-execution when stock is insufficient or credit sale lacks customer', () => {
    const lowStock = resolveAiSaleProposal({
      parsed: {
        matched: true,
        method: 'cash',
        items: [{ productId: 'p2', qty: 5, unitPrice: 150 }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(lowStock.canAutoExecute).toBe(false)
    expect(lowStock.warnings[0]).toContain('الكمية المتوفرة')

    const missingCreditCustomer = resolveAiSaleProposal({
      parsed: {
        matched: true,
        method: 'credit',
        items: [{ productId: 'p1', qty: 1, unitPrice: 500 }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(missingCreditCustomer.canAutoExecute).toBe(false)
    expect(missingCreditCustomer.warnings.some((w) => w.includes('اسم الزبون'))).toBe(true)
  })
})

describe('multi-turn guided clarification dialogue', () => {
  it('asks qty -> price -> method step-by-step for incomplete "علبة مسك" and auto-executes once answered', () => {
    let draft = createDraftFromAiResponse({
      transcript: 'علبة مسك',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [
          {
            productId: 'p1',
            productName: 'المسك الأبيض',
            qty: 1,
            qtyExplicit: false,
            unitPrice: 500,
            priceMode: 'catalog',
            priceExplicit: false,
          },
        ],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })

    // 1) سؤال الكمية
    const q1 = getNextClarification(draft)
    expect(q1?.step).toBe('qty')
    expect(q1?.question).toContain('كم من علبة')
    const a1 = tryApplyDirectAnswer({ draft, prompt: q1!, answer: 'ثلاث', customers })
    expect(a1.handled).toBe(true)
    draft = a1.nextDraft

    // 2) سؤال السعر
    const q2 = getNextClarification(draft)
    expect(q2?.step).toBe('price')
    expect(q2?.question).toContain('كم سعر')
    const a2 = tryApplyDirectAnswer({ draft, prompt: q2!, answer: '500', customers })
    expect(a2.handled).toBe(true)
    draft = a2.nextDraft

    // 3) سؤال طريقة الدفع
    const q3 = getNextClarification(draft)
    expect(q3?.step).toBe('method')
    expect(q3?.question).toContain('هل البيع نقداً')
    const a3 = tryApplyDirectAnswer({ draft, prompt: q3!, answer: 'نعم', customers })
    expect(a3.handled).toBe(true)
    draft = a3.nextDraft

    // اكتمال المعلومات
    expect(getNextClarification(draft)).toBeNull()
    const proposal = draftToSaleProposal({ draft, settings: DEFAULT_AI_SALES_SETTINGS })
    expect(proposal.canAutoExecute).toBe(true)
    expect(proposal.total).toBe(1500)
    expect(proposal.saleInput?.items).toEqual([{ productId: 'p1', qty: 3, price: 500 }])
  })

  it('stores immediately without asking questions when all info is explicitly provided', () => {
    const draft = createDraftFromAiResponse({
      transcript: 'تم بيع ثلاث علب من المسك بسعر 500 نقداً',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: true,
        items: [
          {
            productId: 'p1',
            productName: 'المسك الأبيض',
            qty: 3,
            qtyExplicit: true,
            unitPrice: 500,
            priceMode: 'unit',
            priceExplicit: true,
          },
        ],
      },
      matchedRule: rules[0],
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })

    expect(getNextClarification(draft)).toBeNull()
    const proposal = draftToSaleProposal({ draft, settings: DEFAULT_AI_SALES_SETTINGS })
    expect(proposal.canAutoExecute).toBe(true)
    expect(proposal.total).toBe(1500)
  })

  it('asks for customer when seller answers "بالدين" and resolves follow-up via AI merge', () => {
    const draft = createDraftFromAiResponse({
      transcript: 'علبة مسك',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [
          {
            productId: 'p1',
            productName: 'المسك الأبيض',
            qty: 2,
            qtyExplicit: true,
            unitPrice: 500,
            priceMode: 'catalog',
            priceExplicit: false,
          },
        ],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })

    const pricePrompt = getNextClarification(draft)!
    expect(pricePrompt.step).toBe('price')

    // محاكاة إجابة مركبة "450 بالدين" يعيدها الخادم بدون تكرار productId
    const merged = mergeDraftWithAiFollowUp({
      draft,
      prompt: pricePrompt,
      parsed: {
        matched: true,
        method: 'credit',
        methodExplicit: true,
        items: [{ qty: 2, qtyExplicit: false, unitPrice: 450, priceMode: 'unit', priceExplicit: true }],
      },
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
      answer: '450 بالدين',
    })

    expect(merged.warnings).toHaveLength(0)
    const customerPrompt = getNextClarification(merged)
    expect(customerPrompt?.step).toBe('customer')

    const withCust = tryApplyDirectAnswer({
      draft: merged,
      prompt: customerPrompt!,
      answer: 'أحمد سالم',
      customers,
    })
    expect(withCust.handled).toBe(true)
    expect(getNextClarification(withCust.nextDraft)).toBeNull()

    const finalProposal = draftToSaleProposal({ draft: withCust.nextDraft, settings: DEFAULT_AI_SALES_SETTINGS })
    expect(finalProposal.canAutoExecute).toBe(true)
    expect(finalProposal.method).toBe('credit')
    expect(finalProposal.paid).toBe(0)
    expect(finalProposal.customerId).toBe('c1')
  })

  it('executes exact preset_sale rules locally without needing a Gemini API call', () => {
    const exact = tryMatchExactPresetRule({
      transcript: 'تم بيع باقة المسك المعتادة الآن',
      rules,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(exact).not.toBeNull()
    expect(getNextClarification(exact!)).toBeNull()
    const proposal = draftToSaleProposal({ draft: exact!, settings: DEFAULT_AI_SALES_SETTINGS })
    expect(proposal.canAutoExecute).toBe(true)
    expect(proposal.total).toBe(1500)

    const modified = tryMatchExactPresetRule({
      transcript: 'تم بيع باقة المسك المعتادة بسعر 400',
      rules,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(modified).toBeNull()
  })
})

describe('Mauritanian Hassaniya dialect & lenient busy mode', () => {
  it('parses Hassaniya numbers, dual units, and Ouguiya amounts', () => {
    expect(parseArabicNumber('زوز')).toBe(2)
    expect(parseArabicNumber('بواطتين')).toBe(2)
    expect(parseArabicNumber('تلات')).toBe(3)
    expect(parseArabicNumber('تمانميه')).toBe(800)
    expect(parseArabicNumber('تلات الاف')).toBe(3000)
    expect(parseArabicNumber('500 اوقيه')).toBe(500)
  })

  it('matches Hassaniya synonyms and phonetic/typo product names tolerantly', () => {
    const draftTea = createDraftFromAiResponse({
      transcript: 'بواطتين اتاي اخضر',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [{ productName: 'اتاي اخضر', qty: 2, qtyExplicit: true, priceExplicit: false }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(draftTea.items[0]?.productId).toBe('p2')
    expect(draftTea.items[0]?.productName).toBe('شاي أخضر')

    const draftMuskTypo = createDraftFromAiResponse({
      transcript: 'المسق الابيض',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [{ productName: 'المسق الابيض', qty: 1, qtyExplicit: false, priceExplicit: false }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    expect(draftMuskTypo.items[0]?.productId).toBe('p1')
  })

  it('auto-completes partial sales in lenient mode while still guarding credit customer', () => {
    const incompleteCash = createDraftFromAiResponse({
      transcript: 'علبة مسك',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [{ productId: 'p1', productName: 'المسك الأبيض', qty: 1, qtyExplicit: false, unitPrice: 500, priceMode: 'catalog', priceExplicit: false }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    const lenientCash = applyLenientDefaults(incompleteCash, DEFAULT_AI_SALES_SETTINGS.defaultCustomerName)
    expect(getNextClarification(lenientCash)).toBeNull()
    const propCash = draftToSaleProposal({ draft: lenientCash, settings: DEFAULT_AI_SALES_SETTINGS })
    expect(propCash.canAutoExecute).toBe(true)
    expect(propCash.total).toBe(500)
    expect(propCash.saleInput?.method).toBe('cash')

    const incompleteCredit = createDraftFromAiResponse({
      transcript: 'مسك كريدي',
      parsed: {
        matched: true,
        method: 'credit',
        methodExplicit: true,
        items: [{ productId: 'p1', productName: 'المسك الأبيض', qty: 1, qtyExplicit: false, unitPrice: 500, priceMode: 'catalog', priceExplicit: false }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    const lenientCredit = applyLenientDefaults(incompleteCredit, DEFAULT_AI_SALES_SETTINGS.defaultCustomerName)
    expect(getNextClarification(lenientCredit)?.step).toBe('customer')
  })

  it('understands Hassaniya cash and credit replies directly', () => {
    const baseDraft = createDraftFromAiResponse({
      transcript: 'مسك',
      parsed: {
        matched: true,
        method: 'cash',
        methodExplicit: false,
        items: [{ productId: 'p1', productName: 'المسك الأبيض', qty: 1, qtyExplicit: true, unitPrice: 500, priceMode: 'unit', priceExplicit: true }],
      },
      matchedRule: null,
      products,
      customers,
      settings: DEFAULT_AI_SALES_SETTINGS,
    })
    const prompt = getNextClarification(baseDraft)!
    expect(prompt.step).toBe('method')

    expect(tryApplyDirectAnswer({ draft: baseDraft, prompt, answer: 'خالص', customers }).nextDraft.method).toBe('cash')
    expect(tryApplyDirectAnswer({ draft: baseDraft, prompt, answer: 'مريكل', customers }).nextDraft.method).toBe('cash')
    expect(tryApplyDirectAnswer({ draft: baseDraft, prompt, answer: 'كريدي', customers }).nextDraft.method).toBe('credit')
    expect(tryApplyDirectAnswer({ draft: baseDraft, prompt, answer: 'سلف', customers }).nextDraft.method).toBe('credit')
  })
})


