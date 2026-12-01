export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const

export type OperationType = (typeof OperationType)[keyof typeof OperationType]

export interface FirestoreErrorInfo {
  error: string
  operationType: OperationType
  path: string | null
  authInfo: {
    userId?: string | null
    email?: string | null
    emailVerified?: boolean | null
    isAnonymous?: boolean | null
    tenantId?: string | null
    providerInfo?: {
      providerId?: string | null
      email?: string | null
    }[]
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const code = (error as { code?: string })?.code
  if (import.meta.env.DEV) {
    console.error('Firestore Error:', { operationType, path, code: code ?? 'unknown' })
  }
  const message =
    code === 'permission-denied'
      ? 'ليست لديك صلاحية لتنفيذ هذه العملية'
      : 'تعذر إتمام العملية على قاعدة البيانات، حاول مجدداً'
  const wrapped = new Error(message) as Error & { code?: string }
  if (code) wrapped.code = code
  throw wrapped
}
