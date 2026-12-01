# Security Specification — Tijarti PRO

## 1. Data Invariants
1. Tenant Isolation: Every store subcollection document under `/stores/{sid}/...` is accessible only if the authenticated user is an active member of `/stores/{sid}/members/{uid}`, the user's `/users/{uid}.disabled` is not `true`, and `/stores/{sid}.status == 'active'`.
2. Privilege Separation: Platform `/admin` and admin-only Firestore writes require `request.auth.token.email == 'medsaleh2217@gmail.com' && request.auth.token.email_verified == true`. Users cannot set `disabled: true` on self-registration, cannot create or escalate a member to `owner`, and cannot change their own `role` or `active` flag.
3. Plan Integrity: A store can only be created with `planId == 'free'`, `status == 'active'`, and no `planExpires` / `planExpiresAt`. Upgrading or extending `planId` / `planExpiresAt` or changing `status` requires platform `isAdmin()`. Store managers may only revert an already-expired paid store back to `planId == 'free'` with `planExpiresAt: null` and `planExpires: null`.
4. Immutable Ledgers: `purchases`, `payments`, `returns`, and `audit` records are append-only (`update` and `delete` are denied).
5. PII Protection: `/users/{uid}` and `/stores/{sid}/members/{uid}` never allow blanket `isSignedIn()` reads.
6. Size & Type Safety: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces `.size()` bounds, and arrays (`items`) enforce `.size() > 0 && .size() <= 200`.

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
10. **Ledger Rewrite**: Accountant updates `/stores/{sid}/payments/{id}` -> DENIED.
11. **Unverified Admin Email Spoof**: User with `email_verified: false` (even with `medsaleh2217@gmail.com`) attempts admin write -> DENIED.
12. **SubRequest Auto-Approve / AdminNote Spoof**: Store owner creates `/subRequests/{id}` with `{ status: 'approved' }` or `adminNote` / `decidedAt` -> DENIED.
