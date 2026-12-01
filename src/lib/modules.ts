import {
  LayoutDashboard, Package, ShoppingCart, Bot, Truck, Users, Building2, Receipt,
  Wallet, BarChart3, ClipboardCheck, UserCog, Landmark, Settings, Crown,
  type LucideIcon,
} from 'lucide-react'
import type { PageKey } from './perms'

export interface AppModule { path: string; key: PageKey; title: string; icon: LucideIcon }

export const modules: AppModule[] = [
  { path: '/', key: 'dashboard', title: 'لوحة التحكم', icon: LayoutDashboard },
  { path: '/sales', key: 'sales', title: 'المبيعات ونقطة البيع', icon: ShoppingCart },
  { path: '/ai-sales', key: 'aiSales', title: 'المساعد الذكي للمبيعات', icon: Bot },
  { path: '/products', key: 'products', title: 'المنتجات والمخزون', icon: Package },
  { path: '/purchases', key: 'purchases', title: 'المشتريات', icon: Truck },
  { path: '/customers', key: 'customers', title: 'الزبائن والديون', icon: Users },
  { path: '/suppliers', key: 'suppliers', title: 'الموردون', icon: Building2 },
  { path: '/expenses', key: 'expenses', title: 'المصاريف', icon: Wallet },
  { path: '/invoices', key: 'invoices', title: 'الفواتير', icon: Receipt },
  { path: '/cash', key: 'cash', title: 'الصندوق', icon: Landmark },
  { path: '/reports', key: 'reports', title: 'التقارير والأرباح', icon: BarChart3 },
  { path: '/daily-report', key: 'dailyReport', title: 'التقرير اليومي', icon: ClipboardCheck },
  { path: '/employees', key: 'employees', title: 'الموظفون والصلاحيات', icon: UserCog },
  { path: '/subscription', key: 'subscription', title: 'الاشتراك والباقات', icon: Crown },
  { path: '/settings', key: 'settings', title: 'الإعدادات', icon: Settings },
]
