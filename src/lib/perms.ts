import type { Plan, Role } from './types'

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'المالك', manager: 'مدير المحل', sales: 'موظف مبيعات', inventory: 'مسؤول مخزون', accountant: 'محاسب',
}

export type PageKey =
  | 'dashboard' | 'products' | 'sales' | 'aiSales' | 'purchases' | 'customers' | 'suppliers'
  | 'expenses' | 'invoices' | 'cash' | 'reports' | 'dailyReport' | 'employees' | 'subscription' | 'settings'

export const PAGE_ROLES: Record<PageKey, Role[]> = {
  dashboard: ['owner', 'manager', 'accountant'],
  products: ['owner', 'manager', 'inventory', 'sales', 'accountant'],
  sales: ['owner', 'manager', 'sales'],
  aiSales: ['owner', 'manager', 'sales'],
  purchases: ['owner', 'manager', 'inventory', 'accountant'],
  customers: ['owner', 'manager', 'sales', 'accountant'],
  suppliers: ['owner', 'manager', 'inventory', 'accountant'],
  expenses: ['owner', 'manager', 'accountant', 'sales', 'inventory'],
  invoices: ['owner', 'manager', 'sales', 'accountant'],
  cash: ['owner', 'manager', 'accountant'],
  reports: ['owner', 'manager', 'accountant'],
  dailyReport: ['owner', 'manager', 'sales', 'inventory', 'accountant'],
  employees: ['owner', 'manager'],
  subscription: ['owner'],
  settings: ['owner', 'manager'],
}

export const WRITE_PRODUCTS: Role[] = ['owner', 'manager', 'inventory']
export const WRITE_PURCHASES: Role[] = ['owner', 'manager', 'inventory']

export const DEFAULT_PLANS: Plan[] = [
  {
    id: 'free', name: 'المجانية', price: 0, maxProducts: 10,
    description: 'متجر واحد، حتى 10 منتجات، مبيعات وزبائن وديون وتقارير أساسية',
    features: { suppliers: false, employees: false, fullReports: false, backup: false, advancedInvoices: false, aiSales: false },
  },
  {
    id: 'pro', name: 'الاحترافية', price: 500, maxProducts: 500,
    description: 'حتى 500 منتج، الذكاء الاصطناعي للمبيعات، جميع التقارير، الموردون والموظفون',
    features: { suppliers: true, employees: true, fullReports: true, backup: true, advancedInvoices: true, aiSales: true },
  },
  {
    id: 'business', name: 'الأعمال', price: 1500, maxProducts: -1,
    description: 'منتجات غير محدودة، الذكاء الاصطناعي للمبيعات وجميع المميزات',
    features: { suppliers: true, employees: true, fullReports: true, backup: true, advancedInvoices: true, aiSales: true },
  },
]

export function formatProductLimit(maxProducts: number): string {
  if (maxProducts < 0) return 'منتجات غير محدودة'
  return maxProducts >= 3 && maxProducts <= 10 ? `حتى ${maxProducts} منتجات` : `حتى ${maxProducts} منتج`
}

export function normalizePlan(raw: Partial<Plan> & { id: string }): Plan {
  const base = DEFAULT_PLANS.find((p) => p.id === raw.id) ?? DEFAULT_PLANS[0]
  const rawMax = typeof raw.maxProducts === 'number' && Number.isFinite(raw.maxProducts) ? Math.trunc(raw.maxProducts) : base.maxProducts

  let maxProducts = rawMax
  if (raw.id === 'free') {
    maxProducts = rawMax > 0 && rawMax <= 10 ? rawMax : 10
  } else if (raw.id === 'pro') {
    maxProducts = rawMax > 0 && rawMax <= 500 ? rawMax : 500
  } else if (raw.id === 'business') {
    maxProducts = -1
  }

  const rawFeat: Partial<Plan['features']> = raw.features ?? {}
  const features: Plan['features'] = {
    suppliers: typeof rawFeat.suppliers === 'boolean' ? rawFeat.suppliers : base.features.suppliers,
    employees: typeof rawFeat.employees === 'boolean' ? rawFeat.employees : base.features.employees,
    fullReports: typeof rawFeat.fullReports === 'boolean' ? rawFeat.fullReports : base.features.fullReports,
    backup: typeof rawFeat.backup === 'boolean' ? rawFeat.backup : base.features.backup,
    advancedInvoices: typeof rawFeat.advancedInvoices === 'boolean' ? rawFeat.advancedInvoices : base.features.advancedInvoices,
    aiSales: raw.id === 'free' ? false : (typeof rawFeat.aiSales === 'boolean' ? rawFeat.aiSales : base.features.aiSales),
  }

  return {
    id: raw.id,
    name: (raw.name ?? base.name).trim() || base.name,
    price: typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price >= 0 ? raw.price : base.price,
    maxProducts,
    description: (raw.description ?? base.description).trim() || base.description,
    features,
  }
}

export function parsePlanDoc(raw: Partial<Plan> & { id: string }): Plan {
  const base = DEFAULT_PLANS.find((p) => p.id === raw.id) ?? DEFAULT_PLANS[0]
  const rawMax =
    typeof raw.maxProducts === 'number' && Number.isFinite(raw.maxProducts)
      ? Math.trunc(raw.maxProducts)
      : base.maxProducts
  const maxProducts = rawMax < 0 ? -1 : rawMax
  const rawFeat: Partial<Plan['features']> = raw.features ?? {}
  return {
    id: raw.id,
    name: (raw.name ?? base.name).trim() || raw.id,
    price: typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price >= 0 ? raw.price : base.price,
    maxProducts,
    description: typeof raw.description === 'string' ? raw.description.trim() : base.description,
    features: {
      suppliers: typeof rawFeat.suppliers === 'boolean' ? rawFeat.suppliers : base.features.suppliers,
      employees: typeof rawFeat.employees === 'boolean' ? rawFeat.employees : base.features.employees,
      fullReports: typeof rawFeat.fullReports === 'boolean' ? rawFeat.fullReports : base.features.fullReports,
      backup: typeof rawFeat.backup === 'boolean' ? rawFeat.backup : base.features.backup,
      advancedInvoices:
        typeof rawFeat.advancedInvoices === 'boolean' ? rawFeat.advancedInvoices : base.features.advancedInvoices,
      aiSales: typeof rawFeat.aiSales === 'boolean' ? rawFeat.aiSales : base.features.aiSales,
    },
  }
}

export const EXPENSE_CATEGORIES = ['الإيجار', 'الكهرباء', 'الماء', 'الرواتب', 'النقل', 'الصيانة', 'المشتريات التشغيلية', 'مصاريف أخرى']
export const CURRENCIES = ['MRU', 'XOF', 'MAD', 'EUR', 'USD']
