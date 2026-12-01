# Security Specification — Tijarti PRO

## 1. Data Invariants
1. Tenant Isolation: Every store subcollection document under `/stores/{sid}/...` is accessible only if the authenticated user is an active member of `/stores/{sid}/members/{uid}`, the user's `/users/{uid}.disabled` is not `true`, and `/stores/{sid}.status == 'active'`.
2. Privilege Separation: Platform `/admin` and admin-only Firestore writes require `request.auth.token.email == 'medsaleh2217@gmail.com' && request.auth.token.email_verified == true`. Users cannot set `disabled: true` on self-registration, cannot create or escalate a member to `owner`, and cannot change their own `role` or `active` flag.
3. Plan Integrity: A store can only be created with `planId == 'free'`, `status == 'active'`, and no `planExpires` / `planExpiresAt`. Upgrading or extending `planId` / `planExpiresAt` or changing `status` requires platform `isAdmin()`. Store managers may only revert an already-expired paid store back to `planId == 'free'` with `planExpiresAt: null` and `planExpires: null`.
4. Immutable Ledgers: `purchases`, `payments`, `returns`, and `audit` records are append-only (`update` and `delete` are denied).
5. PII Protection: `/users/{uid}` and `/stores/{sid}/members/{uid}` never allow blanket `isSignedIn()` reads.
6. Size, Image & Type Safety: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()` bounds, arrays (`items`) enforce `.size() > 0 && .size() <= 200`, and `logo`/`image`/`receipt` accept only empty values or bounded base64 image data URIs (`jpeg`/`jpg`/`png`/`webp`).
7. Financial, Ledger & Counter Integrity: Sales (`total == subtotal - discount`, `paid + remaining == total`, all amounts >= 0), Purchases (`paid + remaining == total`, >= 0), and Returns (`debtReduction + cashRefund == total`, >= 0) validate non-negative arithmetic balances. Sales updates by cashiers are restricted to return-only fields; sales deletion requires `demo == true` by a manager; customer/supplier debt updates require atomic transaction counter increments or sales return reduction and reject deletion when `debt > 0`; `cashMoves.kind` enforces allowed kinds per role.
8. Plan Enforcement Boundaries: Paid features (`employees` member creation, `suppliers` write, `purchases` create, `aiSales`) enforce `hasPaidPlan(sid)` in Firestore Rules, and subscription upgrade requests require `planId in ['pro', 'business']` and `amount > 0`. Strict tamper-proof `maxProducts` subcollection count enforcement requires a Cloud Function (`onDocumentWritten` maintaining server-only `counters.products`) or a backend creation endpoint, because Firestore Rules cannot natively count subcollection documents.
9. AI Server Authorization, Privacy & Employee Handles: `/api/ai/*` requires verified Firebase Bearer ID tokens (`401`), verifies active store membership and paid plan (`pro`/`business`) via Firestore (`403`), enforces 20 req/min/user rate limiting (`429`) and 4MB body cap (`413`), strips customer phone numbers from AI prompts, and sanitizes 500 errors. Employee virtual accounts are store-scoped under non-routable RFC 2606 `.tijarti.invalid` handles with password-reset blocking and legacy `@tijarti.app` login compatibility.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User from Store A reads `/stores/storeB/products/p1` -> DENIED.
2. **Self-Admin Spoofing**: User writes `/admins/{uid}` -> DENIED.
3. **Self-Role Escalation**: Sales employee updates `/stores/{sid}/members/{uid}` with `{ role: 'owner' }` -> DENIED.
4. **Plan Bypass on Store Create**: User creates `/stores/{sid}` with `{ planId: 'business', status: 'active' }` or preset `planExpiresAt` -> DENIED.
5. **Plan Self-Upgrade**: Store owner/manager updates `/stores/{sid}` with `{ planId: 'business', planExpiresAt: 9999999999999 }` -> DENIED.
6. **User Profile PII Scrape**: User A lists `/users` -> DENIED.
7. **Shadow Field Injection**: User creates `/stores/{sid}/products/{id}` with unknown field `{ hack: true }` -> DENIED.
8. **ID Poisoning**: User creates document with 500-char ID or invalid characters -> DENIED.
9. **Audit Log Tampering**: Manager updates or deletes `/stores/{sid}/audit/{id}` -> DENIED.
10. **Ledger & Financial Math Tampering**: Accountant mutates `products.qty`/`buy`, sales submits `discount > subtotal` or `total != subtotal - discount`, or member overwrites `stores/{sid}.counters.sale = 999999` -> DENIED.
11. **Unverified Admin Email Spoof**: User with `email_verified: false` (even with `medsaleh2217@gmail.com`) attempts admin write -> DENIED.
12. **Free Plan Paid Feature Bypass**: Free-plan manager creates `/stores/{sid}/members/{newUid}` or `/stores/{sid}/suppliers/{id}` -> DENIED.
