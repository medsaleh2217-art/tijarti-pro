import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import {
  EmailAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, reauthenticateWithCredential,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updatePassword, type User,
} from 'firebase/auth'
import { collection, doc, getDoc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { auth, configured, db } from './firebase'
import { OperationType, handleFirestoreError } from './firestoreError'
import { buildExpiredSubscriptionAlert } from './alerts'
import { DEFAULT_PLANS, PAGE_ROLES, parsePlanDoc, type PageKey } from './perms'
import { DEFAULT_SITE_CONFIG, resolveSiteConfig } from './siteConfig'
import type { Member, Plan, Role, SiteConfig, StoreDoc, UserProfile, WithId } from './types'

import {
  getStoreExpiry,
  isStorePlanExpired,
  isVerifiedPlatformAdmin,
} from './subscription'
import { FALLBACK_VIRTUAL_DOMAIN, isVirtualEmployeeEmail, resolveLoginEmail } from './employeeId'
export { getStoreExpiry } from './subscription'

interface AuthCtx {
  user: User | null
  loading: boolean
  profile: UserProfile | null
  store: WithId<StoreDoc> | null
  member: Member | null
  isAdmin: boolean
  role: Role | null
  plan: Plan
  plans: Plan[]
  siteConfig: SiteConfig
  currency: string
  blocked: string | null
  can: (p: PageKey) => boolean
  firstPage: () => string
  login: (email: string, password: string) => Promise<void>
  loginWithGoogle: () => Promise<void>
  createStore: (name: string, storeName: string) => Promise<void>
  register: (name: string, storeName: string, email: string, password: string) => Promise<void>
  reset: (email: string) => Promise<void>
  logout: () => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!configured)
  const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined)
  const [store, setStore] = useState<WithId<StoreDoc> | null | undefined>(undefined)
  const [member, setMember] = useState<Member | null | undefined>(undefined)
  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG)
  const [busy, setBusy] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const busyRef = useRef(false)
  const downgradedRef = useRef<string | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!configured) return
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setProfile(undefined); setStore(undefined); setMember(undefined)
      downgradedRef.current = null
      setReady(true)
    })
  }, [])

  // الباقات وإعدادات الموقع العامة (تعمل لحظياً للزوار والمستخدمين)
  useEffect(() => {
    if (!configured) return
    const offPlans = onSnapshot(
      collection(db, 'plans'),
      (s) => {
        if (!s.empty) {
          setPlans(
            s.docs
              .map((d) => parsePlanDoc({ ...(d.data() as Partial<Plan>), id: d.id }))
              .sort((a, b) => a.price - b.price),
          )
        } else {
          setPlans(DEFAULT_PLANS)
        }
      },
      () => undefined,
    )
    const offSite = onSnapshot(
      doc(db, 'settings', 'site'),
      (s) => setSiteConfig(resolveSiteConfig(s.exists() ? (s.data() as Partial<SiteConfig>) : null)),
      () => undefined,
    )
    return () => {
      offPlans()
      offSite()
    }
  }, [])

  // الملف الشخصي للمستخدم المسجّل
  useEffect(() => {
    if (!user || !auth?.currentUser) return
    return onSnapshot(
      doc(db, 'users', user.uid),
      (s) => setProfile(s.exists() ? (s.data() as UserProfile) : null),
      (e) => {
        setProfile(null)
        if (!auth?.currentUser) return
        try { handleFirestoreError(e, OperationType.GET, `users/${user.uid}`) } catch { /* logged */ }
      },
    )
  }, [user])

  const storeId = profile?.storeId
  useEffect(() => {
    if (!user || !auth?.currentUser || !storeId) { if (profile === null) { setStore(null); setMember(null) } return }
    const off = [
      onSnapshot(
        doc(db, 'stores', storeId),
        (s) => setStore(s.exists() ? { ...(s.data() as StoreDoc), id: s.id } : null),
        (e) => {
          setStore(null)
          if (!auth?.currentUser) return
          try { handleFirestoreError(e, OperationType.GET, `stores/${storeId}`) } catch { /* logged */ }
        },
      ),
      onSnapshot(
        doc(db, 'stores', storeId, 'members', user.uid),
        (s) => setMember(s.exists() ? (s.data() as Member) : null),
        (e) => {
          setMember(null)
          if (!auth?.currentUser) return
          try { handleFirestoreError(e, OperationType.GET, `stores/${storeId}/members/${user.uid}`) } catch { /* logged */ }
        },
      ),
    ]
    return () => off.forEach((f) => f())
  }, [user, storeId, profile])

  // لوحة الإدارة متاحة حصراً للبريد المؤكد medsaleh2217@gmail.com
  const isAdmin = isVerifiedPlatformAdmin(user)
  const role = member?.role ?? null
  const can = useCallback((p: PageKey) => (role ? PAGE_ROLES[p].includes(role) : false), [role])

  const expiresAt = getStoreExpiry(store)
  const planExpired = isStorePlanExpired(store, nowMs)

  useEffect(() => {
    if (!store || store.planId === 'free' || !expiresAt || expiresAt <= nowMs) return
    const delay = expiresAt - nowMs + 50
    if (delay > 86400000) return
    const t = setTimeout(() => setNowMs(Date.now()), delay)
    return () => clearTimeout(t)
  }, [store, expiresAt, nowMs])

  // إرجاع المتجر في Firestore إلى المجانية عند انتهاء مدة الاشتراك وإرسال إشعار للمدير
  useEffect(() => {
    if (!user || !store || !planExpired || !member?.active || expiresAt == null) return
    if (member.role !== 'owner' && member.role !== 'manager') return
    if (downgradedRef.current === `${store.id}:${store.planId}:${expiresAt}`) return
    downgradedRef.current = `${store.id}:${store.planId}:${expiresAt}`
    const expiredPlanName = plans.find((p) => p.id === store.planId)?.name ?? store.planId
    const alert = buildExpiredSubscriptionAlert({
      planId: store.planId,
      planName: expiredPlanName,
      expiresAt,
      byUid: user.uid,
      byName: member.name || user.displayName || 'المدير',
    })
    const notifRef = doc(db, 'stores', store.id, 'notifications', alert.id)
    void getDoc(notifRef)
      .then((snap) => (snap.exists() ? undefined : setDoc(notifRef, alert.data)))
      .catch(() => undefined)
      .finally(() => {
        updateDoc(doc(db, 'stores', store.id), { planId: 'free', planStartsAt: null, planExpiresAt: null, planExpires: null }).catch(() => undefined)
      })
  }, [user, store, planExpired, expiresAt, member, plans])

  const plan = useMemo(() => {
    const free = plans.find((p) => p.id === 'free') ?? DEFAULT_PLANS[0]
    if (!store || planExpired) return free
    return plans.find((p) => p.id === store.planId) ?? free
  }, [plans, store, planExpired])

  const loading = !ready || busy || (!!user && (profile === undefined || (!!profile && (store === undefined || member === undefined))))

  let blocked: string | null = null
  if (user && !loading) {
    if (profile?.disabled) blocked = 'تم تعطيل هذا الحساب. تواصل مع الدعم.'
    else if (store?.status === 'disabled') blocked = 'تم تعطيل هذا المتجر. تواصل مع الدعم.'
    else if (member && !member.active) blocked = 'تم تعطيل حسابك من قبل مدير المحل.'
  }

  const firstPage = useCallback(() => {
    const order: PageKey[] = ['dashboard', 'sales', 'products', 'purchases', 'customers', 'expenses']
    const p = order.find((k) => can(k))
    return p ? (p === 'dashboard' ? '/' : '/' + p) : '/profile'
  }, [can])

  async function initStoreForUid(uid: string, email: string, name: string, storeName: string) {
    const sref = doc(collection(db, 'stores'))
    const now = Date.now()
    const b = writeBatch(db)
    b.set(sref, { name: storeName, ownerId: uid, planId: 'free', status: 'active', currency: 'MRU', counters: { sale: 0, purchase: 0, payment: 0 }, createdAt: now })
    b.set(doc(db, 'stores', sref.id, 'members', uid), { name, email, role: 'owner', active: true, createdAt: now })
    b.set(doc(db, 'users', uid), { name, email, storeId: sref.id, createdAt: now })
    try {
      await b.commit()
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `stores/${sref.id}`)
    }
  }

  const value: AuthCtx = {
    user, loading,
    profile: profile ?? null, store: store ?? null, member: member ?? null,
    isAdmin, role, plan, plans, siteConfig, currency: store?.currency ?? 'MRU', blocked, can, firstPage,
    // الموظفون يدخلون بمعرف الموظف (username@رمز_المتجر أو الاسم السابق)، والمالك بالبريد
    login: async (email, password) => { await signInWithEmailAndPassword(auth, resolveLoginEmail(email), password) },
    loginWithGoogle: async () => {
      const provider = new GoogleAuthProvider()
      await signInWithPopup(auth, provider)
    },
    createStore: async (name, storeName) => {
      const cur = auth.currentUser
      if (!cur) throw new Error('يجب تسجيل الدخول أولاً')
      busyRef.current = true; setBusy(true)
      try {
        await initStoreForUid(cur.uid, cur.email ?? `${cur.uid}@${FALLBACK_VIRTUAL_DOMAIN}`, name, storeName)
      } finally {
        busyRef.current = false; setBusy(false)
      }
    },
    reset: async (email) => {
      const clean = email.trim()
      if (isVirtualEmployeeEmail(clean)) {
        throw new Error('حسابات الموظفين لا تملك بريداً إلكترونياً حقيقياً؛ تواصل مع مدير المحل لتعطيل الحساب أو إعادة إنشائه.')
      }
      await sendPasswordResetEmail(auth, clean)
    },
    logout: async () => {
      flushSync(() => {
        setUser(null)
        setProfile(null)
        setStore(null)
        setMember(null)
      })
      await signOut(auth)
    },
    changePassword: async (current, next) => {
      if (!auth.currentUser?.email) return
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current))
      await updatePassword(auth.currentUser, next)
    },
    register: async (name, storeName, email, password) => {
      busyRef.current = true; setBusy(true)
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password)
        await initStoreForUid(cred.user.uid, email, name, storeName)
      } finally {
        busyRef.current = false; setBusy(false)
      }
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function authError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'auth/invalid-credential': 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
    'auth/wrong-password': 'كلمة المرور غير صحيحة',
    'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
    'auth/email-already-in-use': 'هذا البريد مستخدم بالفعل',
    'auth/weak-password': 'كلمة المرور ضعيفة (6 أحرف على الأقل)',
    'auth/invalid-email': 'البريد الإلكتروني غير صالح',
    'auth/too-many-requests': 'محاولات كثيرة، حاول لاحقاً',
    'auth/network-request-failed': 'تعذر الاتصال بالإنترنت',
    'auth/operation-not-allowed': 'تسجيل الدخول بالبريد غير مفعّل في Firebase Console؛ استخدم الدخول عبر Google أو فعّل Email/Password من لوحة Firebase.',
    'auth/popup-closed-by-user': 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية',
    'permission-denied': 'ليست لديك صلاحية لهذه العملية',
  }
  return map[code] ?? (e as Error)?.message ?? 'حدث خطأ غير متوقع'
}
