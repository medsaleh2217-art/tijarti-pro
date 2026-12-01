export const LEGACY_EMPLOYEE_DOMAIN = 'tijarti.app'
export const EMPLOYEE_DOMAIN_SUFFIX = '.tijarti.invalid'
export const FALLBACK_VIRTUAL_DOMAIN = 'users.tijarti.invalid'

export function storeEmployeeTag(storeId: string): string {
  let h1 = 2166136261
  let h2 = 0x9e3779b9
  for (let i = 0; i < storeId.length; i++) {
    const c = storeId.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 16777619)
    h2 ^= c + i
    h2 = Math.imul(h2, 2246822519)
  }
  const combined = ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).replace(/[^a-z0-9]/g, '')
  return (combined + '000000').slice(0, 6)
}

export function buildEmployeeLoginHandle(username: string, storeId: string): string {
  return `${username.trim().toLowerCase()}@${storeEmployeeTag(storeId)}`
}

export function buildEmployeeEmail(username: string, storeId: string): string {
  return `${username.trim().toLowerCase()}@${storeEmployeeTag(storeId)}${EMPLOYEE_DOMAIN_SUFFIX}`
}

export function resolveLoginEmail(raw: string): string {
  const v = raw.trim()
  if (!v) return ''
  const at = v.indexOf('@')
  if (at === -1) return `${v.toLowerCase()}@${LEGACY_EMPLOYEE_DOMAIN}`
  const local = v.slice(0, at).trim().toLowerCase()
  const domain = v.slice(at + 1).trim().toLowerCase()
  if (!domain.includes('.') && /^[a-z0-9]{4,12}$/.test(domain)) {
    return `${local}@${domain}${EMPLOYEE_DOMAIN_SUFFIX}`
  }
  return v
}

export function isVirtualEmployeeEmail(raw: string): boolean {
  const v = raw.trim().toLowerCase()
  if (!v) return false
  const resolved = resolveLoginEmail(v).toLowerCase()
  return (
    resolved.endsWith(`@${LEGACY_EMPLOYEE_DOMAIN}`) ||
    resolved.endsWith(EMPLOYEE_DOMAIN_SUFFIX) ||
    resolved.endsWith(`@${FALLBACK_VIRTUAL_DOMAIN}`)
  )
}

export function formatDisplayEmail(email: string): string {
  const clean = (email ?? '').trim()
  const lower = clean.toLowerCase()
  if (lower.endsWith(`@${LEGACY_EMPLOYEE_DOMAIN}`)) {
    return clean.slice(0, -(LEGACY_EMPLOYEE_DOMAIN.length + 1))
  }
  if (lower.endsWith(EMPLOYEE_DOMAIN_SUFFIX)) {
    return clean.slice(0, -EMPLOYEE_DOMAIN_SUFFIX.length)
  }
  if (lower.endsWith(`@${FALLBACK_VIRTUAL_DOMAIN}`)) {
    return clean.slice(0, -(FALLBACK_VIRTUAL_DOMAIN.length + 1))
  }
  return clean
}
