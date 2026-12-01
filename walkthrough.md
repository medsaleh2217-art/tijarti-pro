# Security Summary

Comprehensive end-to-end security review and hardening completed across the server handlers (`server.ts`, `server/aiHandlers.ts`), deployment headers (`vercel.json`), Firebase configuration and error handling (`src/lib/firebase.ts`, `src/lib/firestoreError.ts`), tenant employee identity (`src/lib/employeeId.ts`, `src/lib/auth.tsx`, `src/pages/Employees.tsx`, `src/pages/Auth.tsx`), backup/export pipelines (`src/lib/backup.ts`, `src/lib/export.ts`, `src/pages/Settings.tsx`), AI client requests (`src/pages/AiSales.tsx`), admin approval checks (`src/pages/Admin.tsx`), and Firestore security rules (`firestore.rules`).

### Key Risks Identified & Remediated

1. **AI Endpoint Paid-Plan & Store Entitlement Bypass (`server/aiHandlers.ts`, `src/pages/AiSales.tsx`)**
   - `/api/ai/parse-sale` and `/api/ai/transcribe` previously checked Firebase Bearer JWT validity and per-UID rate limits, but did not verify active store membership, paid subscription status (`pro` / `business`), or allowed roles (`owner` / `manager` / `sales`). Any signed-in Free-tier or disabled user could still invoke server-side Gemini endpoints.
   - Added `verifyUserAiEntitlement` and `evaluateAiEntitlementDocs` via the Firestore REST API using the caller's verified JWT token, enforcing active account, valid store binding, cross-store rejection, active `pro`/`business` subscription, and authorized store roles (`403 Forbidden`), with 5-second request timeouts and safe `503` handling on transient upstream errors.
   - Minimized PII in AI requests by removing customer phone numbers from `/api/ai/parse-sale` prompts (`AiSales.tsx` and `server/aiHandlers.ts`) and passing `storeId` for cross-store validation.
   - Fixed a client bug in `src/pages/AiSales.tsx` (`toggleRuleActive`) that spread `id` into `updateDoc`.

2. **HTTP Security Headers, Cache Control & Host/XML Hardening (`server.ts`, `server/aiHandlers.ts`, `vercel.json`)**
   - Added `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restricted `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, `Cache-Control: no-store` on `/api/*`, and disabled `X-Powered-By`.
   - Hardened `resolveOriginFromHeaders` with strict RFC hostname/port and `http`/`https` protocol checks to block Host-header poisoning on `/robots.txt` and `/sitemap.xml`, plus XML entity escaping in `buildSitemapXml` and control-character stripping in `buildRobotsTxt`.

3. **Employee Virtual Domain & Cross-Tenant Collisions (`src/lib/employeeId.ts`, `src/lib/auth.tsx`, `src/pages/Employees.tsx`, `src/pages/Auth.tsx`, `src/pages/Profile.tsx`, `src/pages/Admin.tsx`)**
   - Migrated new employee accounts from a shared global domain (`@tijarti.app`) to store-scoped non-routable RFC 2606 virtual addresses (`username@storeTag.tijarti.invalid`) while keeping bare-username login backward-compatible for legacy accounts.
   - Prevented password-reset flows against virtual employee addresses (`reset()` in `src/lib/auth.tsx`) and made employee deletion (`members` + `users.disabled`) atomic using `writeBatch`.

4. **Client Error & Config Isolation (`src/lib/firestoreError.ts`, `src/lib/firebase.ts`, `.env.example`, `src/pages/Products.tsx`, `src/pages/Parties.tsx`)**
   - Removed raw user ID, email, provider info, and document path JSON dumps from `handleFirestoreError` thrown errors while preserving error codes cleanly for `authError()`.
   - Fixed `src/lib/firebase.ts` so overriding `VITE_FIREBASE_PROJECT_ID` does not inherit an unrelated `firestoreDatabaseId`, and documented optional `VITE_FIREBASE_DATABASE_ID` / `FIREBASE_DATABASE_ID` variables in `.env.example`.

5. **Admin Subscription Tampering Guard (`src/pages/Admin.tsx`)**
   - Added canonical plan verification comparing `subRequests.planId` against official `plans` definitions and pricing (`expectedAmount = officialPlan.price * months`), highlighting tampered `planName` or underpaid `amount` entries and blocking activation of `free` or invalid plan IDs.

6. **Backup Restore Validation & Spreadsheet Formula Neutralization (`src/lib/backup.ts`, `src/pages/Settings.tsx`, `src/lib/export.ts`)**
   - Added `parseAndValidateBackup` validating backup structure, payload size (10MB cap), record count cap, safe document IDs (`^[a-zA-Z0-9_-]{1,128}$`), recursive removal of `__proto__` / `constructor` / `prototype` keys, and plan `maxProducts` checks before writing to Firestore.
   - Added `sanitizeSpreadsheetCell` and `sanitizeExportFilename` to neutralize formula prefixes (`=`, `@`, `\t`, `\r`, unsafe `+`/`-`) in `.xlsx` exports and strip unsafe path characters from downloaded `.xlsx`, `.pdf`, and `.json` filenames.

7. **Firestore Security Rules Hardening (`firestore.rules`, `firebase-blueprint.json`, `security_spec.md`)**
   - Restricted image fields (`store.logo`, `product.image`, `expense.receipt`) to empty strings/`null` or bounded base64 `data:image/(jpeg|jpg|png|webp);base64,...` data URIs.
   - Bound self-registered `/users/{uid}` creation to stores whose `ownerId == uid` (or manager-created members in the same batch), required `planId in ['pro', 'business']` and `amount > 0` on `subRequests`, and forbade forged `reply` fields on `complaints` creation.
   - Restricted `sales` updates by `sales` staff to return-only fields (`items` length preserved, returned totals non-decreasing), fixed `sales` deletion (`existing().get('demo', false) == true`), restricted `demo: true` creation/toggling to store managers, gated `products.qty` decreases by `sales` staff to atomic `counters.sale` transactions, constrained `customers`/`suppliers` debt edits to transaction counters or sales returns and blocked deleting parties with non-zero balances, and restricted `cashMoves.kind` by role.
   - Enabled `active`-only toggling on `aiSalesRules` and kept `firebase-blueprint.json` and `security_spec.md` in sync. Rules linted cleanly (`npx eslint firestore.rules`) and deployed via `DeployRules`.

## PoC Verification

- **Server Auth, Entitlement, Host Injection & XML Escaping**: `npm test` executed `src/test/seoAndServer.test.ts` (7/7 tests passing), verifying `401` on unauthenticated `/api/ai/*` requests, `403` in `evaluateAiEntitlementDocs` for Free/expired plans, disabled accounts, unauthorized roles, and mismatched `requestedStoreId`, `413` on >4MB / >4M-char audio payloads, `429` rate-limit enforcement, sanitized `500` errors without raw secret leakage, Host header validation fallback, and XML entity escaping in `sitemap.xml`.
- **Employee Identity, Backup Sanitization & Export Neutralization**: `npm test` executed `src/test/security.test.ts` (3/3 tests passing) plus the full suite (9 test files, 60/60 tests passing), verifying cross-store isolation and legacy compatibility in `employeeId.ts`, `__proto__` stripping and ID/product-limit rejection in `parseAndValidateBackup`, and formula/filename neutralization in `export.ts`.
- **Firestore Rules Static Check & Deployment**: `npx eslint firestore.rules` passed with 0 errors/warnings and rules deployed cleanly to Firebase (`DeployRules`).
- **Build & Type Check**: `npm run build`, `compile_applet`, and `lint_applet` all passed cleanly.
- **Live Server & Browser Verification**:
  - `curl` against `http://localhost:3000`: verified `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, `401` on unauthenticated `POST /api/ai/parse-sale`, and poisoned `X-Forwarded-Host` ignored in `/robots.txt`.
  - Headless Chromium (`playwright-cli`) on `/login` and `/forgot`: verified clean rendering with 0 console errors/warnings and verified that entering an employee handle (`ahmed@k4m9x2`) on `/forgot` blocks password reset with `"حسابات الموظفين لا تملك بريداً إلكترونياً حقيقياً؛ تواصل مع مدير المحل لتعطيل الحساب أو إعادة إنشائه."`.
