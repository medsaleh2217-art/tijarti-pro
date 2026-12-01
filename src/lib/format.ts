export function formatMoney(value: number, currency = 'MRU'): string {
  const n = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value || 0)
  return `${n} ${currency}`
}

export const formatNum = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n || 0)

export function formatDate(d: Date | string | number): string {
  return new Intl.DateTimeFormat('ar-MR-u-nu-latn', { dateStyle: 'medium' }).format(new Date(d))
}
export function formatDateTime(d: Date | string | number): string {
  return new Intl.DateTimeFormat('ar-MR-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d))
}
export const pad = (n: number, w = 4) => String(n).padStart(w, '0')
