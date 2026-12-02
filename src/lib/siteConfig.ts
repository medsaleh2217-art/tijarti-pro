import type { SiteConfig } from './types'

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroKicker: 'تجارتي برو (Tijarti PRO) · إدارة المحلات في موريتانيا · مبيعات · مخزون · ديون',
  heroTitle: 'نظام إدارة المحلات والمبيعات والمخزون في موريتانيا، بدل الدفاتر الورقية.',
  heroSubtitle:
    'برنامج عربي متكامل لأصحاب المحلات التجارية والبقالات والصيدليات ومحلات الملابس والإلكترونيات في موريتانيا. كل عملية بيع بالأوقية الموريتانية (MRU) تخصم من المخزون وتُقيَّد في الصندوق وتضبط ديون الزبائن لحظياً.',
  heroPrimaryCta: 'أنشئ متجرك مجاناً',
  heroSecondaryCta: 'دخول التاجر أو الموظف',
  featuresTitle: 'نظام متكامل لإدارة المبيعات والمخزون والديون في متجرك',
  featuresSubtitle:
    'صُمّم برنامج تجارتي برو ليربط نقطة البيع بالمخزون والصندوق والفواتير تلقائياً دون إدخال مكرر أو جداول معقدة.',
  plansTitle: 'باقات برنامج إدارة المحلات بالأوقية الموريتانية (MRU)',
  plansSubtitle: 'ابدأ مجاناً، ورقِّ في أي وقت عندما يكبر متجرك وفريق عملك.',
  footerTagline: 'نظام إدارة المحلات والمبيعات والمخزون والديون في موريتانيا (MRU)',
  announcementEnabled: false,
  announcementText: '',
  announcementLink: '',
  maintenanceMode: false,
  maintenanceMessage: 'الموقع قيد التحديث والصيانة المؤقتة. سنعود للعمل خلال دقائق.',
}

function pickStr(v: unknown, fallback: string, max: number): string {
  if (typeof v !== 'string') return fallback
  const trimmed = v.trim()
  return trimmed ? trimmed.slice(0, max) : fallback
}

export function resolveSiteConfig(raw?: Partial<SiteConfig> | null): SiteConfig {
  if (!raw) return { ...DEFAULT_SITE_CONFIG }
  return {
    heroKicker: pickStr(raw.heroKicker, DEFAULT_SITE_CONFIG.heroKicker, 200),
    heroTitle: pickStr(raw.heroTitle, DEFAULT_SITE_CONFIG.heroTitle, 240),
    heroSubtitle: pickStr(raw.heroSubtitle, DEFAULT_SITE_CONFIG.heroSubtitle, 600),
    heroPrimaryCta: pickStr(raw.heroPrimaryCta, DEFAULT_SITE_CONFIG.heroPrimaryCta, 80),
    heroSecondaryCta: pickStr(raw.heroSecondaryCta, DEFAULT_SITE_CONFIG.heroSecondaryCta, 80),
    featuresTitle: pickStr(raw.featuresTitle, DEFAULT_SITE_CONFIG.featuresTitle, 200),
    featuresSubtitle: pickStr(raw.featuresSubtitle, DEFAULT_SITE_CONFIG.featuresSubtitle, 400),
    plansTitle: pickStr(raw.plansTitle, DEFAULT_SITE_CONFIG.plansTitle, 200),
    plansSubtitle: pickStr(raw.plansSubtitle, DEFAULT_SITE_CONFIG.plansSubtitle, 400),
    footerTagline: pickStr(raw.footerTagline, DEFAULT_SITE_CONFIG.footerTagline, 240),
    announcementEnabled: raw.announcementEnabled === true,
    announcementText: typeof raw.announcementText === 'string' ? raw.announcementText.trim().slice(0, 300) : '',
    announcementLink: typeof raw.announcementLink === 'string' ? raw.announcementLink.trim().slice(0, 200) : '',
    maintenanceMode: raw.maintenanceMode === true,
    maintenanceMessage: pickStr(raw.maintenanceMessage, DEFAULT_SITE_CONFIG.maintenanceMessage, 500),
  }
}

export function sanitizeSiteConfig(draft: SiteConfig): SiteConfig {
  const safeLink = (draft.announcementLink ?? '').trim().slice(0, 200)
  const validLink =
    safeLink && (safeLink.startsWith('/') || /^https?:\/\//i.test(safeLink)) ? safeLink : ''
  return {
    heroKicker: draft.heroKicker.trim().slice(0, 200) || DEFAULT_SITE_CONFIG.heroKicker,
    heroTitle: draft.heroTitle.trim().slice(0, 240) || DEFAULT_SITE_CONFIG.heroTitle,
    heroSubtitle: draft.heroSubtitle.trim().slice(0, 600) || DEFAULT_SITE_CONFIG.heroSubtitle,
    heroPrimaryCta: draft.heroPrimaryCta.trim().slice(0, 80) || DEFAULT_SITE_CONFIG.heroPrimaryCta,
    heroSecondaryCta: draft.heroSecondaryCta.trim().slice(0, 80) || DEFAULT_SITE_CONFIG.heroSecondaryCta,
    featuresTitle: draft.featuresTitle.trim().slice(0, 200) || DEFAULT_SITE_CONFIG.featuresTitle,
    featuresSubtitle: draft.featuresSubtitle.trim().slice(0, 400) || DEFAULT_SITE_CONFIG.featuresSubtitle,
    plansTitle: draft.plansTitle.trim().slice(0, 200) || DEFAULT_SITE_CONFIG.plansTitle,
    plansSubtitle: draft.plansSubtitle.trim().slice(0, 400) || DEFAULT_SITE_CONFIG.plansSubtitle,
    footerTagline: draft.footerTagline.trim().slice(0, 240) || DEFAULT_SITE_CONFIG.footerTagline,
    announcementEnabled: Boolean(draft.announcementEnabled && draft.announcementText.trim()),
    announcementText: draft.announcementText.trim().slice(0, 300),
    ...(validLink ? { announcementLink: validLink } : {}),
    maintenanceMode: Boolean(draft.maintenanceMode),
    maintenanceMessage: draft.maintenanceMessage.trim().slice(0, 500) || DEFAULT_SITE_CONFIG.maintenanceMessage,
  }
}
