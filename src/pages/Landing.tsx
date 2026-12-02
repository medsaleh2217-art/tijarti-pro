import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, Boxes, Check, ChevronDown,
  Receipt, ShieldCheck, ShoppingCart, Users, Wallet,
} from 'lucide-react'
import { Logo } from '../components/Layout'
import { PWAInstallButton } from '../components/PWAControls'
import { useAuth } from '../lib/auth'
import { formatProductLimit } from '../lib/perms'
import { formatMoney } from '../lib/format'

const CAPABILITIES = [
  {
    num: '01',
    icon: ShoppingCart,
    title: 'نقطة بيع سريعة وكاشير بالباركود',
    desc: 'أضف عدة أصناف في فاتورة واحدة، امسح الباركود أو ابحث بالاسم، واختر الدفع نقداً أو بالدين أو دفعاً جزئياً بالأوقية (MRU).',
  },
  {
    num: '02',
    icon: Boxes,
    title: 'إدارة المخزون وتنبيهات النفاد والصلاحية',
    desc: 'تُخصم الكمية تلقائياً عند البيع وتُضاف عند الشراء مع حساب متوسط التكلفة المرجّح وتنبيهات قبل نفاد البضاعة.',
  },
  {
    num: '03',
    icon: Users,
    title: 'متابعة الزبائن والموردين وكشوف الديون',
    desc: 'سجّل مبيعات الدين والدفعات الجزئية، واطبع كشف حساب مفصّلاً لكل زبون أو مورد بالرصيد المتبقي بالأوقية.',
  },
  {
    num: '04',
    icon: Wallet,
    title: 'الصندوق والمصاريف وحساب صافي الربح',
    desc: 'كل عملية نقدية أو مصروف تُسجَّل في الصندوق تلقائياً، ليظهر لك صافي الربح الحقيقي بعد خصم التكلفة والمصاريف والمرتجعات.',
  },
  {
    num: '05',
    icon: Receipt,
    title: 'فواتير عربية وطباعة حرارية وتقارير',
    desc: 'أصدر فواتير مرقّمة جاهزة للطباعة الحرارية 80mm أو التنزيل كملف PDF، وصدّر تقارير المبيعات والمخزون إلى Excel بضغطة واحدة.',
  },
  {
    num: '06',
    icon: ShieldCheck,
    title: 'إدارة الموظفين والصلاحيات',
    desc: 'أنشئ حساباً لكل موظف (مدير، مبيعات، مخزون، محاسب) مع عزل كامل للصلاحيات في قاعدة البيانات.',
  },
]

const STEPS = [
  {
    num: '01',
    title: 'أنشئ حساب متجرك خلال دقيقة',
    desc: 'سجّل عبر Google أو البريد الإلكتروني، وأدخل اسم محلك واختر الأوقية الموريتانية (MRU) أو العملة المناسبة لتفتح مساحة عمل خاصة بمتجرك.',
  },
  {
    num: '02',
    title: 'أضف بضاعتك أو حمّل بيانات تجريبية',
    desc: 'أدخل منتجاتك وأسعار الشراء والبيع، أو جرّب برنامج إدارة المحل فوراً بنقرة واحدة عبر متجر تجريبي جاهز بالرسوم والفواتير.',
  },
  {
    num: '03',
    title: 'ابدأ البيع وتابع الحسابات لحظياً',
    desc: 'من نفس الشاشة تبيع، تتابع الديون، تحاسب الموظفين، وتراجع ربح اليوم والشهر بدون دفاتر ورقية.',
  },
]

const FAQS = [
  {
    q: 'هل يناسب تجارتي برو المحلات التجارية في موريتانيا؟',
    a: 'نعم، يدعم النظام الأوقية الموريتانية (MRU) بشكل افتراضي مع عملات متعددة، ويوفر واجهة عربية كاملة تناسب البقالات والصيدليات ومحلات الملابس والإلكترونيات في موريتانيا.',
  },
  {
    q: 'هل أحتاج خبرة محاسبية لاستخدام نظام المبيعات والمخزون؟',
    a: 'لا. كل الحسابات الصعبة تتم تلقائياً في الخلفية: خصم المخزون، حساب تكلفة المبيعات، تحديث دين الزبون، وترحيل المبالغ إلى الصندوق.',
  },
  {
    q: 'هل يمكنني تجربة النظام قبل إدخال بيانات محلي الحقيقية؟',
    a: 'نعم. بعد إنشاء متجرك ستجد في الصفحة الرئيسية زر «تحميل بيانات تجريبية» يملأ المتجر بمنتجات وفواتير ومصاريف تجريبية يمكن حذفها لاحقاً بنقرة واحدة.',
  },
  {
    q: 'كيف يسجّل الموظفون دخولهم إلى النظام؟',
    a: 'ينشئ صاحب المحل حساب الموظف من صفحة «الموظفون» باسم مستخدم وكلمة مرور ويحدد صلاحيته، ثم يدخل الموظف بنفس شاشة تسجيل الدخول.',
  },
  {
    q: 'كيف تتم الترقية من الباقة المجانية بالأوقية (MRU)؟',
    a: 'من صفحة «الاشتراك والباقات» داخل حسابك تختار الباقة المناسبة، وتحوّل المبلغ عبر وسائل الدفع المعتمدة مثل بنكيلي ثم ترسل رقم المرجع ليتم التفعيل.',
  },
]

export default function Landing() {
  const { plans, siteConfig } = useAuth()
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  return (
    <div className="min-h-full bg-[#f4f7fb] text-slate-900">
      {siteConfig.announcementEnabled && siteConfig.announcementText && (
        <div className="bg-brand-600 px-4 py-2 text-center text-xs font-bold text-white">
          <span>{siteConfig.announcementText}</span>
          {siteConfig.announcementLink && (
            siteConfig.announcementLink.startsWith('/') ? (
              <Link to={siteConfig.announcementLink} className="ms-2 underline hover:opacity-90">التفاصيل</Link>
            ) : (
              <a href={siteConfig.announcementLink} target="_blank" rel="noreferrer" className="ms-2 underline hover:opacity-90">التفاصيل</a>
            )
          )}
        </div>
      )}

      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 lg:px-8">
          <Link to="/" className="whitespace-nowrap shrink-0 text-lg font-extrabold tracking-tight text-navy-900">
            تجارتي برو
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex">
            <a href="#features" className="whitespace-nowrap shrink-0 transition hover:text-navy-900 hover:underline underline-offset-4">المميزات</a>
            <a href="#how" className="whitespace-nowrap shrink-0 transition hover:text-navy-900 hover:underline underline-offset-4">كيف يعمل</a>
            <a href="#plans" className="whitespace-nowrap shrink-0 transition hover:text-navy-900 hover:underline underline-offset-4">الباقات</a>
            <Link to="/login" className="whitespace-nowrap shrink-0 transition hover:text-navy-900 hover:underline underline-offset-4">تسجيل الدخول</Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <Link to="/login" className="whitespace-nowrap shrink-0 text-sm font-bold text-navy-900 md:hidden">دخول</Link>
            <Link to="/register" className="btn-brand whitespace-nowrap shrink-0 !py-2">
              ابدأ مجاناً
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 lg:px-8 lg:pt-16">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-semibold text-slate-500">
              {siteConfig.heroKicker}
            </p>
            <h1 className="mt-3 max-w-xl text-balance text-3xl font-extrabold leading-tight text-navy-900 sm:text-4xl lg:text-[2.65rem]">
              {siteConfig.heroTitle}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              {siteConfig.heroSubtitle}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/register" className="btn-brand whitespace-nowrap !px-6 !py-3 text-base">
                {siteConfig.heroPrimaryCta} <ArrowLeft size={18} />
              </Link>
              <Link to="/login" className="btn-ghost whitespace-nowrap !px-5 !py-3 text-base">
                {siteConfig.heroSecondaryCta}
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-500">
              <span>باقة مجانية حتى 10 منتجات</span>
              <span aria-hidden="true">·</span>
              <span>يدعم الأوقية الموريتانية <span dir="ltr">(MRU)</span></span>
              <span aria-hidden="true">·</span>
              <span>يعمل من الهاتف والحاسوب كنظام كاشير سحابي</span>
            </div>
          </div>

          {/* Site Introduction Card */}
          <div className="lg:col-span-6">
            <div className="card flex h-full flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-navy-900 px-5 py-3.5 text-white">
                <Logo light />
                <span className="text-xs font-semibold text-navy-100">برنامج إدارة المحلات</span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-extrabold text-navy-900">ما هو برنامج تجارتي برو لإدارة المحلات؟</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      نظام سحابي عربي صُمّم خصيصاً لأصحاب المحلات التجارية في موريتانيا لتنظيم المبيعات اليومية من أي جهاز،
                      حيث يربط نقطة البيع بالمخزون والصندوق وديون الزبائن والموردين بالأوقية <span dir="ltr">(MRU)</span> بدقة وسهولة.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                        <ShoppingCart size={16} className="shrink-0 text-brand-600" />
                        <span>مبيعات وفواتير فورية</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        نقطة بيع بالباركود مع دعم الدفع النقدي والآجل والجزئي والطباعة الحرارية.
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                        <Boxes size={16} className="shrink-0 text-brand-600" />
                        <span>مراقبة دقيقة للمخزون</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        تحديث تلقائي للكميات ومتوسط التكلفة مع تنبيهات النفاد وقرب انتهاء الصلاحية.
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                        <Users size={16} className="shrink-0 text-brand-600" />
                        <span>متابعة الديون والموردين</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        كشوف حساب واضحة للزبائن والموردين وتسجيل الدفعات مع تحديث الرصيد لحظياً.
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
                        <Wallet size={16} className="shrink-0 text-brand-600" />
                        <span>صندوق وأرباح حقيقية</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        تسجيل آلي للنقد والمصاريف والمرتجعات مع تقارير واضحة للأرباح وصلاحيات الموظفين.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-brand-600" />
                    عزل تام وآمن لبيانات كل متجر
                  </span>
                  <span>يدعم الهواتف والحاسوب · PDF و Excel</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="features" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">{siteConfig.featuresTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              {siteConfig.featuresSubtitle}
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map(({ num, icon: Icon, title, desc }) => (
              <div key={num} className="rounded-2xl border border-slate-200 bg-[#f8fafc] p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold tabular-nums text-brand-600">{num}.</span>
                  <Icon size={20} className="text-navy-900" />
                </div>
                <h3 className="mt-3 text-base font-extrabold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-t border-slate-200 py-16">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">كيف تبدأ العمل على نظام تجارتي برو؟</h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">ثلاث خطوات واضحة من التسجيل وحتى استخراج أول فاتورة بالأوقية MRU وتقرير صافي الربح.</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.num} className="card p-6">
                <div className="text-sm font-extrabold tabular-nums text-brand-600">الخطوة {s.num}</div>
                <h3 className="mt-2 text-lg font-extrabold text-navy-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">{siteConfig.plansTitle}</h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">{siteConfig.plansSubtitle}</p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {plans.map((p) => {
              const feats = [
                formatProductLimit(p.maxProducts),
                'المبيعات ونقطة البيع والزبائن والديون',
                'المصاريف والصندوق',
                ...(p.features.aiSales ? ['المساعد الذكي للمبيعات بالصوت والكتابة (AI)'] : []),
                ...(p.features.fullReports ? ['جميع التقارير + تصدير PDF و Excel'] : []),
                ...(p.features.suppliers ? ['إدارة الموردين والمشتريات'] : []),
                ...(p.features.employees ? ['إدارة الموظفين والصلاحيات'] : []),
                ...(p.features.backup ? ['نسخ احتياطي واستعادة كاملة'] : []),
              ]
              const featured = p.id === 'pro'
              return (
                <div key={p.id} className={`card flex flex-col p-6 ${featured ? 'ring-2 ring-brand-500' : ''}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold text-navy-900">{p.name}</h3>
                    {featured && <span className="text-xs font-extrabold text-brand-600">الأكثر اختياراً</span>}
                  </div>
                  <div className="my-3 text-2xl font-extrabold tabular-nums text-navy-900">
                    {p.price === 0 ? 'مجانية' : <>{formatMoney(p.price, 'MRU')} <span className="text-sm font-normal text-slate-500">/ شهر</span></>}
                  </div>
                  <p className="mb-4 text-sm text-slate-600">{p.description}</p>
                  <ul className="mb-6 flex-1 space-y-2 text-sm text-slate-700">
                    {feats.map((x) => (
                      <li key={x} className="flex items-start gap-2">
                        <Check size={16} className="mt-0.5 shrink-0 text-brand-600" />
                        <span>{x}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to="/register" className={featured ? 'btn-brand w-full' : 'btn-ghost w-full'}>
                    {p.price === 0 ? 'ابدأ مجاناً' : `ابدأ وجرّب باقة ${p.name}`}
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-slate-200 py-16">
        <div className="mx-auto max-w-4xl px-4 lg:px-8">
          <h2 className="text-2xl font-extrabold text-navy-900">أسئلة شائعة حول نظام إدارة المحلات في موريتانيا</h2>
          <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQS.map((item, i) => {
              const isOpen = openFaq === i
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-extrabold text-navy-900 hover:bg-slate-50 sm:text-base"
                  >
                    <span>{item.q}</span>
                    <ChevronDown size={18} className={`shrink-0 text-slate-500 transition ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600">{item.a}</div>}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-navy-900 py-8 text-navy-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm lg:px-8">
          <div>
            <div className="font-extrabold text-white">تجارتي برو — Tijarti PRO</div>
            <div className="mt-0.5 text-xs text-navy-100">{siteConfig.footerTagline}</div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
            <Link to="/register" className="hover:text-white">إنشاء حساب متجر</Link>
            <Link to="/login" className="hover:text-white">تسجيل الدخول</Link>
            <Link to="/forgot" className="hover:text-white">استعادة كلمة المرور</Link>
            <span>© Tijarti PRO</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
