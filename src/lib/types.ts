export type Role = 'owner' | 'manager' | 'sales' | 'inventory' | 'accountant'
export type WithId<T> = T & { id: string }

export interface Product {
  name: string; sku?: string; barcode?: string; category?: string; unit: string
  buy: number; sell: number; qty: number; min: number; expiry?: string
  image?: string; demo?: boolean; createdAt: number
}
export interface SaleItem { productId: string; name: string; qty: number; price: number; cost: number; returned?: number }
export interface Sale {
  demo?: boolean
  number: number; items: SaleItem[]; subtotal: number; discount: number; total: number
  paid: number; remaining: number; method: 'cash' | 'credit' | 'partial'
  customerId?: string; customerName?: string; customerPhone?: string; customerAddress?: string; createdAt: number; by: string
  returnedTotal?: number; returnedCost?: number; debtCredited?: number
}
export interface PurchaseItem { productId: string; name: string; qty: number; price: number }
export interface Purchase {
  number: number; items: PurchaseItem[]; total: number; paid: number; remaining: number
  supplierId: string; supplierName: string; supplierPhone?: string; supplierAddress?: string; createdAt: number; by: string
}
export interface Party { name: string; phone?: string; address?: string; notes?: string; products?: string; debt: number; demo?: boolean; createdAt: number }
export interface Payment {
  number: number; type: 'payment' | 'debt'; kind: 'customer' | 'supplier'
  partyId: string; partyName: string; partyPhone?: string; partyAddress?: string; amount: number; balanceAfter: number
  note?: string; createdAt: number; by: string
}
export interface Expense { category: string; amount: number; description?: string; date: string; receipt?: string; createdAt: number; demo?: boolean }
export interface CashMove { demo?: boolean; type: 'in' | 'out'; amount: number; reason: string; kind: string; createdAt: number; by: string }
export interface ReturnDoc {
  saleId: string; saleNumber: number; items: SaleItem[]; total: number; cost: number
  debtReduction: number; cashRefund: number; customerId?: string; createdAt: number; by: string
}
export interface AiSalesSettings {
  enabled: boolean
  autoExecute: boolean
  triggerPrefix: string
  defaultCustomerName: string
  requireTriggerPhrase: boolean
  voiceFeedback: boolean
}

export type AiRuleMode = 'smart_parse' | 'preset_sale'

export interface AiSalesRule {
  phrase: string
  label: string
  mode: AiRuleMode
  active: boolean
  defaultProductId?: string
  defaultProductName?: string
  defaultQty?: number
  defaultPrice?: number
  defaultCustomerName?: string
  defaultMethod?: 'cash' | 'credit' | 'partial'
  createdAt: number
  by: string
}

export interface AiSalesLog {
  transcript: string
  matchedRulePhrase?: string
  status: 'executed' | 'preview' | 'failed'
  summary: string
  saleId?: string
  saleNumber?: number
  total?: number
  customerName?: string
  error?: string
  by: string
  createdAt: number
}

export interface StoreDoc {
  name: string; ownerId: string; planId: string; planStartsAt?: number | null; planExpires?: number | null; planExpiresAt?: number | null; status: 'active' | 'disabled'
  currency: string; phone?: string; address?: string; logo?: string
  defaultMinStock?: number; subAlertDays?: number
  aiSalesSettings?: AiSalesSettings
  counters?: { sale?: number; purchase?: number; payment?: number }; createdAt: number
}
export interface Member { name: string; email: string; role: Role; active: boolean; createdAt?: number }
export interface UserProfile { name: string; email: string; storeId: string; disabled?: boolean; createdAt: number }
export interface PlanFeatures { suppliers: boolean; employees: boolean; fullReports: boolean; backup: boolean; advancedInvoices: boolean; aiSales: boolean }
export interface Plan { id: string; name: string; price: number; maxProducts: number; features: PlanFeatures; description: string }
export interface SubRequest {
  uid: string; storeId: string; storeName: string; ownerName: string; planId: string; planName: string
  months: number; amount: number; reference: string; note?: string
  startsAt?: number; expiresAt?: number
  status: 'pending' | 'approved' | 'rejected'; adminNote?: string; createdAt: number; decidedAt?: number
}
export interface Complaint { uid: string; storeId: string; storeName: string; subject: string; message: string; status: 'open' | 'closed'; reply?: string; createdAt: number }
export interface PaymentMethodAccount {
  id: string
  provider: string
  number: string
  accountName?: string
  note?: string
  active: boolean
}
export interface PlatformSettings {
  paymentMethods?: PaymentMethodAccount[]
  paymentInfo?: string
  supportPhone?: string
  supportEmail?: string
}

export interface SiteConfig {
  heroKicker: string
  heroTitle: string
  heroSubtitle: string
  heroPrimaryCta: string
  heroSecondaryCta: string
  featuresTitle: string
  featuresSubtitle: string
  plansTitle: string
  plansSubtitle: string
  footerTagline: string
  announcementEnabled: boolean
  announcementText: string
  announcementLink?: string
  maintenanceMode: boolean
  maintenanceMessage: string
}

export interface DailyReportSummary {
  salesCount: number
  revenue: number
  cost: number
  grossProfit: number
  expensesTotal: number
  netProfit: number
  cashIn: number
  productsAddedCount: number
  expensesCount: number
  yesterdayRevenue: number
  yesterdayExpenses: number
  yesterdayNetProfit: number
  revenueDiff: number
  profitDiff: number
}

export interface DailyReportProductItem { name: string; unit: string; qty: number; buy: number; sell: number }
export interface DailyReportExpenseItem { category: string; amount: number; description?: string }

export interface DailyReport {
  date: string
  submittedByUid: string
  submittedByName: string
  submittedByRole: Role
  note?: string
  summary: DailyReportSummary
  newProducts: DailyReportProductItem[]
  newExpenses: DailyReportExpenseItem[]
  createdAt: number
}

export type NotificationKind = 'daily_report' | 'low_stock' | 'subscription'

export interface StoreNotification {
  kind?: NotificationKind
  greeting: string
  message: string
  detail: string
  reportId?: string
  productId?: string
  targetPath?: string
  date: string
  byName: string
  byUid: string
  read: boolean
  createdAt: number
}
