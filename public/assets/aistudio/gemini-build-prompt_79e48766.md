# المهمة: نسخ مشروع "تجارتي برو (Tijarti PRO)" حرفياً

أنت منفِّذ نسخ فقط، ولست مصمماً ولا مبرمجاً في هذه المهمة. المشروع مكتمل ومُختبَر، وكل ما عليك هو إنشاء الملفات الواردة أدناه بمحتواها **حرفاً بحرف**.

## قواعد صارمة (ممنوع مخالفتها)
1. أنشئ كل ملف بنفس المسار واسم الملف ومحتواه الكامل كما هو داخل الصندوق البرمجي، دون حذف سطر أو اختصار أو كتابة "..." أو "بقية الكود كما هو".
2. لا تغيّر أي شيء: لا الألوان ولا الأسماء ولا النصوص العربية ولا الأقواس ولا ترتيب الاستيراد ولا إصدارات الحزم.
3. لا تضف ملفات أو مكتبات أو ميزات أو تحسينات من عندك، ولا تحذف ملفاً، ولا "تُصلح" ما تظنه خطأً، ولا تُحدِّث إصدارات الحزم.
4. لا تستخدم أي أداة توليد قوالب (مثل create-vite) فوق هذه الملفات. أنشئ مجلداً فارغاً وضع فيه الملفات كما هي فقط.
5. لا تنسخ ما بداخل علامات ```` نفسها (هي فواصل للعرض فقط)؛ انسخ ما بينها فقط.
6. لا تُنشئ ملف `.env` ولا تضع فيه مفاتيح. يكتبه المستخدم بنفسه من `.env.example`.
7. إن ظهر أي خطأ أثناء التثبيت أو البناء فتوقف واعرض نص الخطأ كاملاً على المستخدم، ولا تعدّل أي ملف لإصلاحه.
8. بعد إنشاء الملفات: أخبر المستخدم أنك أنهيت، ولا تكتب أي شرح إضافي أو اقتراحات.

## وصف المشروع (للعلم فقط، لا تبنِ منه شيئاً)
- منصة ويب عربية RTL لإدارة المحلات التجارية: React 19 + TypeScript + Tailwind CSS 4 + Vite، والخلفية Firebase (Authentication + Firestore).
- الهوية: أزرق داكن `#0b2447`، أخضر `#16a34a`، خلفية `#f4f7fb`، خط Cairo، وكل ذلك مكتوب داخل `src/index.css`.
- الصفحات: دخول/تسجيل/استعادة كلمة المرور، لوحة التحكم، المنتجات، المبيعات (نقطة البيع)، المشتريات، الزبائن، الموردون، المصاريف، الفواتير، الصندوق، التقارير، الموظفون، الاشتراك، الإعدادات، الملف الشخصي، ولوحة مدير المنصة `/admin`.

## ترتيب العمل
1. أنشئ مجلداً باسم `tijarti-pro` وضع فيه كل الملفات بمساراتها بالضبط (المجلدات الفرعية: `public`, `src`, `src/lib`, `src/components`, `src/pages`, `src/test`).
2. شغّل داخل المجلد: `npm install`
3. شغّل: `npm run build` وتأكد أنه ينجح (إن فشل فطبّق القاعدة 7).
4. أخبر المستخدم أن يتبع ملف `README.md` لإعداد Firebase ونشر الموقع.

## الملفات (عددها 48) — أنشئها كلها بلا استثناء

### الملف 1 من 48: `package.json`

````json
{
  "name": "tijarti-pro",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "lint": "oxlint",
    "preview": "vite preview"
  },
  "dependencies": {
    "firebase": "^13.3.0",
    "html2canvas": "^1.4.1",
    "jspdf": "^4.2.1",
    "lucide-react": "^1.73.0",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router-dom": "^7.18.5",
    "recharts": "^3.10.1",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.5",
    "@types/node": "^24.19.2",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.1.2",
    "oxlint": "^1.90.0",
    "tailwindcss": "^4.3.5",
    "typescript": "~7.0.2",
    "vite": "^8.3.6",
    "vitest": "^5.1.0"
  }
}
````

### الملف 2 من 48: `vite.config.ts`

````ts
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
````

### الملف 3 من 48: `tsconfig.json`

````json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
````

### الملف 4 من 48: `tsconfig.app.json`

````json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023", "DOM"],
    "module": "esnext",
    "types": ["vite/client"],
    "allowArbitraryExtensions": true,
    "skipLibCheck": true,

    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",

    /* Linting */
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
````

### الملف 5 من 48: `tsconfig.node.json`

````json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023"],
    "types": ["node"],
    "skipLibCheck": true,

    /* Bundler mode */
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,

    /* Linting */
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["vite.config.ts"]
}
````

### الملف 6 من 48: `index.html`

````html
<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0b2447" />
    <meta name="description" content="تجارتي برو — نظام ذكي ومتكامل لإدارة المحلات التجارية" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />
    <title>تجارتي برو | Tijarti PRO</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
````

### الملف 7 من 48: `.gitignore`

````
.env
.env.local
node_modules
dist
````

### الملف 8 من 48: `.env.example`

````
# من Firebase Console > Project settings > Your apps > Web app
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MESSAGING_SENDER_ID=
````

### الملف 9 من 48: `firebase.json`

````json
{
  "firestore": { "rules": "firestore.rules", "indexes": "firestore.indexes.json" },
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [{ "source": "**", "destination": "/index.html" }],
    "headers": [{ "source": "/assets/**", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] }]
  }
}
````

### الملف 10 من 48: `firestore.indexes.json`

````json
{ "indexes": [], "fieldOverrides": [] }
````

### الملف 11 من 48: `firestore.rules`

````
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() { return request.auth != null; }
    function isAdmin() { return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)); }

    // ---------- عضوية المتجر ----------
    function memberDoc(sid) {
      return get(/databases/$(database)/documents/stores/$(sid)/members/$(request.auth.uid)).data;
    }
    function storeActive(sid) {
      return get(/databases/$(database)/documents/stores/$(sid)).data.status == 'active';
    }
    function isMember(sid) {
      return signedIn()
        && exists(/databases/$(database)/documents/stores/$(sid)/members/$(request.auth.uid))
        && memberDoc(sid).active == true
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.get('disabled', false) == false
        && storeActive(sid);
    }
    function hasRole(sid, roles) { return isMember(sid) && memberDoc(sid).role in roles; }
    function isManager(sid) { return hasRole(sid, ['owner', 'manager']); }

    // ---------- المنصة ----------
    match /admins/{uid} {
      allow read: if signedIn() && request.auth.uid == uid;
    }

    match /plans/{id} {
      allow read: if signedIn();
      allow write: if isAdmin();
    }

    match /settings/{id} {
      allow read: if signedIn();
      allow write: if isAdmin();
    }

    match /users/{uid} {
      allow read: if signedIn() && (request.auth.uid == uid || isAdmin());
      // تسجيل ذاتي، أو مدير المتجر ينشئ حساب موظف
      allow create: if signedIn() && (request.auth.uid == uid || isManager(request.resource.data.storeId))
                    && !('disabled' in request.resource.data && request.auth.uid == uid);
      allow update: if isAdmin()
                    || (request.auth.uid == uid && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name']))
                    || isManager(resource.data.storeId) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name', 'disabled']);
      allow delete: if false;
    }

    match /subRequests/{id} {
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid
                    && request.resource.data.status == 'pending'
                    && hasRole(request.resource.data.storeId, ['owner']);
      allow read: if isAdmin() || (signedIn() && resource.data.uid == request.auth.uid);
      allow update, delete: if isAdmin();
    }

    match /complaints/{id} {
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid && request.resource.data.status == 'open';
      allow read: if isAdmin() || (signedIn() && resource.data.uid == request.auth.uid);
      allow update, delete: if isAdmin();
    }

    // ---------- المتجر ----------
    match /stores/{sid} {
      allow create: if signedIn() && request.resource.data.ownerId == request.auth.uid
                    && request.resource.data.planId == 'free' && request.resource.data.status == 'active';
      allow read: if isAdmin() || isMember(sid)
                  || (signedIn() && resource.data.ownerId == request.auth.uid);
      allow update: if isAdmin()
                    || (isManager(sid) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name', 'phone', 'address', 'logo', 'currency', 'counters']))
                    || (isMember(sid) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['counters']));
      allow delete: if isAdmin();

      match /members/{uid} {
        allow read: if isAdmin() || (signedIn() && request.auth.uid == uid) || isManager(sid);
        // المالك عند إنشاء المتجر
        allow create: if signedIn() && request.auth.uid == uid && request.resource.data.role == 'owner'
                      && getAfter(/databases/$(database)/documents/stores/$(sid)).data.ownerId == uid;
        // مدير المتجر ينشئ موظفاً (لا ينشئ مالكاً)
        allow create: if isManager(sid) && request.resource.data.role in ['manager', 'sales', 'inventory', 'accountant'];
        allow update: if isManager(sid) && resource.data.role != 'owner' && request.resource.data.role != 'owner'
                      && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['role', 'active', 'name']);
        allow update: if signedIn() && request.auth.uid == uid && isMember(sid)
                      && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name']);
        allow delete: if isManager(sid) && resource.data.role != 'owner';
      }

      match /products/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'inventory', 'sales', 'accountant']);
        allow create, delete: if hasRole(sid, ['owner', 'manager', 'inventory']);
        allow update: if hasRole(sid, ['owner', 'manager', 'inventory'])
                      || (hasRole(sid, ['sales', 'accountant']) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['qty', 'buy']));
      }

      match /sales/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'sales', 'accountant']);
        allow create, update: if hasRole(sid, ['owner', 'manager', 'sales']);
        allow delete: if isManager(sid) && resource.data.keys().hasAny(['demo']);
      }

      match /purchases/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'inventory', 'accountant']);
        allow create: if hasRole(sid, ['owner', 'manager', 'inventory', 'accountant']);
        allow update, delete: if false;
      }

      match /customers/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'sales', 'accountant']);
        allow create, update, delete: if hasRole(sid, ['owner', 'manager', 'sales', 'accountant']);
      }

      match /suppliers/{id} {
        allow read, create, update, delete: if hasRole(sid, ['owner', 'manager', 'inventory', 'accountant']);
      }

      match /payments/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'sales', 'inventory', 'accountant']);
        allow create: if hasRole(sid, ['owner', 'manager', 'sales', 'inventory', 'accountant']);
        allow update, delete: if false;
      }

      match /returns/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'sales', 'accountant']);
        allow create: if hasRole(sid, ['owner', 'manager', 'sales']);
        allow update, delete: if false;
      }

      match /expenses/{id} {
        allow read, create, update, delete: if hasRole(sid, ['owner', 'manager', 'accountant']);
      }

      match /cashMoves/{id} {
        allow read: if hasRole(sid, ['owner', 'manager', 'accountant']);
        allow create: if isMember(sid);
        allow update, delete: if hasRole(sid, ['owner', 'manager', 'accountant']);
      }

      // سجل العمليات: يُكتب فقط ولا يُعدَّل أو يُحذف
      match /audit/{id} {
        allow create: if isMember(sid);
        allow read: if isAdmin() || isManager(sid);
        allow update, delete: if false;
      }
    }
  }
}
````

### الملف 12 من 48: `README.md`

````md
# تجارتي برو — Tijarti PRO

نظام إدارة المحلات التجارية: React + TypeScript + Tailwind، وFirebase (Authentication + Firestore + Hosting).

## 1) إنشاء مشروع Firebase (مجاني، حوالي 5 دقائق)
1. ادخل إلى https://console.firebase.google.com ← **Add project**.
2. **Build ← Authentication ← Get started ← Email/Password ← Enable**.
3. **Build ← Firestore Database ← Create database** (اختر Production mode، وأقرب منطقة).
4. **Project settings ← Your apps ← Web (</>)** ← سجّل تطبيقاً وانسخ قيم الإعداد.

## 2) ضبط المشروع محلياً
```bash
cp .env.example .env     # ثم الصق قيم Firebase داخل .env
npm install
npm run dev              # للتجربة على http://localhost:5173
```

## 3) نشر القواعد والموقع
```bash
npm i -g firebase-tools
firebase login
firebase use --add                     # اختر مشروعك
firebase deploy --only firestore:rules # قواعد الأمان (عزل المتاجر والصلاحيات) — إلزامي
npm run build
firebase deploy --only hosting         # يعطيك رابط الموقع
```
> لا تُشغّل الموقع للعملاء قبل نشر `firestore.rules`.

## 4) إنشاء حساب مدير المنصة (Super Admin)
1. سجّل حساباً عادياً من صفحة «حساب جديد» في الموقع.
2. من Firebase Console ← Firestore ← أنشئ مجموعة `admins` ← مستنداً **معرّفه = UID حسابك** (تجده في Authentication ← Users) وبحقل أي قيمة مثل `role: "super"`.
3. أعد تحميل الموقع: يظهر «إدارة المنصة» في القائمة (المسار `/admin`).
4. من تبويب «الباقات» اضغط **حفظ الباقات** مرة واحدة لتخزينها في قاعدة البيانات، ثم عدّل الأسعار والحدود متى شئت، واكتب تعليمات الدفع اليدوي في «الإعدادات».

## ملاحظات تشغيلية
- **الموظفون** يدخلون باسم المستخدم (يُحوَّل داخلياً إلى `username@tijarti.app`)، والمالك بالبريد.
- **الصور** (المنتجات، الإيصالات، الشعار) تُضغط وتُخزَّن داخل Firestore، فلا حاجة لـ Firebase Storage (الذي يتطلب خطة مدفوعة).
- **الاشتراكات**: لا يوجد دفع إلكتروني. التاجر يطلب الترقية ويدخل مرجع الدفع، والمدير يتحقق يدوياً ثم يضغط «تحقق وفعّل».
- **البيانات التجريبية** اختيارية من الإعدادات، مُعلَّمة «تجريبي» وتُحذف بضغطة واحدة.
- **الفرنسية**: النصوص مركّزة في الصفحات؛ إضافة ترجمة مستقبلاً تتطلب استخراجها إلى ملف ترجمة (i18n).
- الاختبارات: `npx vitest run` (منطق المخزون والصندوق والديون والمرتجعات والأرباح).
````

### الملف 13 من 48: `public/favicon.svg`

````xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0b2447"/><path d="M16 22h32v6H35v18h-6V28H16z" fill="#fff"/><circle cx="48" cy="46" r="6" fill="#16a34a"/></svg>
````

### الملف 14 من 48: `src/index.css`

````css
@import "tailwindcss";

@theme {
  --font-sans: "Cairo", system-ui, sans-serif;
  --color-navy-50: #eef3fb;
  --color-navy-100: #d9e4f5;
  --color-navy-500: #1d4380;
  --color-navy-700: #12315f;
  --color-navy-800: #0f2a52;
  --color-navy-900: #0b2447;
  --color-brand-50: #ecfdf3;
  --color-brand-100: #d1fadf;
  --color-brand-500: #16a34a;
  --color-brand-600: #15803d;
}

html, body, #root { height: 100%; }
body {
  margin: 0;
  font-family: var(--font-sans);
  background: #f4f7fb;
  color: #0f172a;
  -webkit-font-smoothing: antialiased;
}

.card { @apply rounded-2xl border border-slate-200 bg-white shadow-sm; }
.btn, .btn-primary, .btn-brand, .btn-ghost { @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition active:scale-[.98] disabled:opacity-50; }
.btn-primary { @apply bg-navy-900 text-white hover:bg-navy-700; }
.btn-brand { @apply bg-brand-500 text-white hover:bg-brand-600; }
.btn-ghost { @apply border border-slate-200 bg-white text-slate-700 hover:bg-slate-50; }
.input { @apply w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-navy-500 focus:ring-2 focus:ring-navy-100; }
.label { @apply mb-1.5 block text-sm font-semibold text-slate-700; }

@keyframes fadeUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.page-enter { animation: fadeUp .25s ease-out; }
````

### الملف 15 من 48: `src/main.tsx`

````tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './lib/auth'
import { ToastProvider } from './components/ui'
import { configured } from './lib/firebase'

function Setup() {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <div className="card max-w-xl space-y-3 p-8">
        <h1 className="text-xl font-extrabold text-navy-900">إعداد Firebase مطلوب</h1>
        <p className="text-slate-600">أنشئ ملف <code dir="ltr">.env</code> في جذر المشروع (انسخ <code dir="ltr">.env.example</code>) وضع فيه مفاتيح مشروع Firebase، ثم أعد تشغيل المشروع. التفاصيل في ملف README.</p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {configured ? (
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    ) : (
      <Setup />
    )}
  </StrictMode>,
)
````

### الملف 16 من 48: `src/App.tsx`

````tsx
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import { Guard, PlanGate } from './components/Guard'
import { useAuth } from './lib/auth'
import Auth from './pages/Auth'
import { Spinner } from './components/ui'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Products = lazy(() => import('./pages/Products'))
const Sales = lazy(() => import('./pages/Sales'))
const Purchases = lazy(() => import('./pages/Purchases'))
const Parties = lazy(() => import('./pages/Parties'))
const Expenses = lazy(() => import('./pages/Expenses'))
const Invoices = lazy(() => import('./pages/Invoices'))
const Cash = lazy(() => import('./pages/Cash'))
const Reports = lazy(() => import('./pages/Reports'))
const Employees = lazy(() => import('./pages/Employees'))
const Subscription = lazy(() => import('./pages/Subscription'))
const Settings = lazy(() => import('./pages/Settings'))
const Profile = lazy(() => import('./pages/Profile'))
const Admin = lazy(() => import('./pages/Admin'))

function Suppliers() {
  const { plan } = useAuth()
  return <PlanGate ok={plan.features.suppliers} text="إدارة الموردين متاحة في الباقة الاحترافية وما فوق"><Parties kind="supplier" /></PlanGate>
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/forgot" element={<Auth mode="forgot" />} />
        <Route path="/admin" element={<Admin />} />
        <Route element={<Layout />}>
          <Route index element={<Guard page="dashboard"><Dashboard /></Guard>} />
          <Route path="sales" element={<Guard page="sales"><Sales /></Guard>} />
          <Route path="products" element={<Guard page="products"><Products /></Guard>} />
          <Route path="purchases" element={<Guard page="purchases"><Purchases /></Guard>} />
          <Route path="customers" element={<Guard page="customers"><Parties kind="customer" /></Guard>} />
          <Route path="suppliers" element={<Guard page="suppliers"><Suppliers /></Guard>} />
          <Route path="expenses" element={<Guard page="expenses"><Expenses /></Guard>} />
          <Route path="invoices" element={<Guard page="invoices"><Invoices /></Guard>} />
          <Route path="cash" element={<Guard page="cash"><Cash /></Guard>} />
          <Route path="reports" element={<Guard page="reports"><Reports /></Guard>} />
          <Route path="employees" element={<Guard page="employees"><Employees /></Guard>} />
          <Route path="subscription" element={<Guard page="subscription"><Subscription /></Guard>} />
          <Route path="settings" element={<Guard page="settings"><Settings /></Guard>} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
````

### الملف 17 من 48: `src/lib/types.ts`

````ts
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
  customerId?: string; customerName?: string; createdAt: number; by: string
  returnedTotal?: number; returnedCost?: number; debtCredited?: number
}
export interface PurchaseItem { productId: string; name: string; qty: number; price: number }
export interface Purchase {
  number: number; items: PurchaseItem[]; total: number; paid: number; remaining: number
  supplierId: string; supplierName: string; createdAt: number; by: string
}
export interface Party { name: string; phone?: string; address?: string; notes?: string; products?: string; debt: number; demo?: boolean; createdAt: number }
export interface Payment {
  number: number; type: 'payment' | 'debt'; kind: 'customer' | 'supplier'
  partyId: string; partyName: string; amount: number; balanceAfter: number
  note?: string; createdAt: number; by: string
}
export interface Expense { category: string; amount: number; description?: string; date: string; receipt?: string; createdAt: number; demo?: boolean }
export interface CashMove { demo?: boolean; type: 'in' | 'out'; amount: number; reason: string; kind: string; createdAt: number; by: string }
export interface ReturnDoc {
  saleId: string; saleNumber: number; items: SaleItem[]; total: number; cost: number
  debtReduction: number; cashRefund: number; customerId?: string; createdAt: number; by: string
}
export interface StoreDoc {
  name: string; ownerId: string; planId: string; planExpires?: number; status: 'active' | 'disabled'
  currency: string; phone?: string; address?: string; logo?: string
  counters?: { sale?: number; purchase?: number; payment?: number }; createdAt: number
}
export interface Member { name: string; email: string; role: Role; active: boolean; createdAt?: number }
export interface UserProfile { name: string; email: string; storeId: string; disabled?: boolean; createdAt: number }
export interface PlanFeatures { suppliers: boolean; employees: boolean; fullReports: boolean; backup: boolean; advancedInvoices: boolean }
export interface Plan { id: string; name: string; price: number; maxProducts: number; features: PlanFeatures; description: string }
export interface SubRequest {
  uid: string; storeId: string; storeName: string; ownerName: string; planId: string; planName: string
  months: number; amount: number; reference: string; note?: string
  status: 'pending' | 'approved' | 'rejected'; adminNote?: string; createdAt: number; decidedAt?: number
}
export interface Complaint { uid: string; storeId: string; storeName: string; subject: string; message: string; status: 'open' | 'closed'; reply?: string; createdAt: number }
export interface PlatformSettings { paymentInfo?: string; supportPhone?: string; supportEmail?: string }
````

### الملف 18 من 48: `src/lib/firebase.ts`

````ts
import { initializeApp, getApps } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
}

export const configured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId)

const app = configured ? initializeApp(cfg) : null
export const auth = (app ? getAuth(app) : null) as Auth
export const db = (app
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null) as Firestore

// تطبيق ثانوي لإنشاء حسابات الموظفين دون تسجيل خروج المالك
export function secondaryAuth(): Auth {
  const existing = getApps().find((a) => a.name === 'secondary')
  return getAuth(existing ?? initializeApp(cfg, 'secondary'))
}
````

### الملف 19 من 48: `src/lib/perms.ts`

````ts
import type { Plan, Role } from './types'

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'المالك', manager: 'مدير المحل', sales: 'موظف مبيعات', inventory: 'مسؤول مخزون', accountant: 'محاسب',
}

export type PageKey =
  | 'dashboard' | 'products' | 'sales' | 'purchases' | 'customers' | 'suppliers'
  | 'expenses' | 'invoices' | 'cash' | 'reports' | 'employees' | 'subscription' | 'settings'

export const PAGE_ROLES: Record<PageKey, Role[]> = {
  dashboard: ['owner', 'manager', 'accountant'],
  products: ['owner', 'manager', 'inventory', 'sales', 'accountant'],
  sales: ['owner', 'manager', 'sales'],
  purchases: ['owner', 'manager', 'inventory', 'accountant'],
  customers: ['owner', 'manager', 'sales', 'accountant'],
  suppliers: ['owner', 'manager', 'inventory', 'accountant'],
  expenses: ['owner', 'manager', 'accountant'],
  invoices: ['owner', 'manager', 'sales', 'accountant'],
  cash: ['owner', 'manager', 'accountant'],
  reports: ['owner', 'manager', 'accountant'],
  employees: ['owner', 'manager'],
  subscription: ['owner'],
  settings: ['owner', 'manager'],
}

export const WRITE_PRODUCTS: Role[] = ['owner', 'manager', 'inventory']
export const WRITE_PURCHASES: Role[] = ['owner', 'manager', 'inventory']

export const DEFAULT_PLANS: Plan[] = [
  {
    id: 'free', name: 'المجانية', price: 0, maxProducts: 50,
    description: 'متجر واحد، مبيعات وزبائن وديون وتقارير أساسية',
    features: { suppliers: false, employees: false, fullReports: false, backup: false, advancedInvoices: false },
  },
  {
    id: 'pro', name: 'الاحترافية', price: 500, maxProducts: 2000,
    description: 'جميع التقارير، الموردون، الموظفون، فواتير متقدمة ونسخ احتياطي',
    features: { suppliers: true, employees: true, fullReports: true, backup: true, advancedInvoices: true },
  },
  {
    id: 'business', name: 'الأعمال', price: 1500, maxProducts: -1,
    description: 'منتجات غير محدودة وجميع المميزات',
    features: { suppliers: true, employees: true, fullReports: true, backup: true, advancedInvoices: true },
  },
]

export const EXPENSE_CATEGORIES = ['الإيجار', 'الكهرباء', 'الماء', 'الرواتب', 'النقل', 'الصيانة', 'المشتريات التشغيلية', 'مصاريف أخرى']
export const CURRENCIES = ['MRU', 'XOF', 'MAD', 'EUR', 'USD']
````

### الملف 20 من 48: `src/lib/modules.ts`

````ts
import {
  LayoutDashboard, Package, ShoppingCart, Truck, Users, Building2, Receipt,
  Wallet, BarChart3, UserCog, Landmark, Settings, Crown,
  type LucideIcon,
} from 'lucide-react'
import type { PageKey } from './perms'

export interface AppModule { path: string; key: PageKey; title: string; icon: LucideIcon }

export const modules: AppModule[] = [
  { path: '/', key: 'dashboard', title: 'لوحة التحكم', icon: LayoutDashboard },
  { path: '/sales', key: 'sales', title: 'المبيعات ونقطة البيع', icon: ShoppingCart },
  { path: '/products', key: 'products', title: 'المنتجات والمخزون', icon: Package },
  { path: '/purchases', key: 'purchases', title: 'المشتريات', icon: Truck },
  { path: '/customers', key: 'customers', title: 'الزبائن والديون', icon: Users },
  { path: '/suppliers', key: 'suppliers', title: 'الموردون', icon: Building2 },
  { path: '/expenses', key: 'expenses', title: 'المصاريف', icon: Wallet },
  { path: '/invoices', key: 'invoices', title: 'الفواتير', icon: Receipt },
  { path: '/cash', key: 'cash', title: 'الصندوق', icon: Landmark },
  { path: '/reports', key: 'reports', title: 'التقارير والأرباح', icon: BarChart3 },
  { path: '/employees', key: 'employees', title: 'الموظفون والصلاحيات', icon: UserCog },
  { path: '/subscription', key: 'subscription', title: 'الاشتراك والباقات', icon: Crown },
  { path: '/settings', key: 'settings', title: 'الإعدادات', icon: Settings },
]
````

### الملف 21 من 48: `src/lib/format.ts`

````ts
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
````

### الملف 22 من 48: `src/lib/calc.ts`

````ts
import type { Expense, Product, Sale, WithId } from './types'

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const DAY = 86400000

export const ymd = (ts: number | Date) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const startOfDay = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
export const startOfMonth = (ts: number) => { const d = new Date(ts); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime() }

export const netSales = (s: Sale) => s.total - (s.returnedTotal ?? 0)
export const saleCost = (s: Sale) => s.items.reduce((a, i) => a + i.qty * i.cost, 0) - (s.returnedCost ?? 0)

// الربح = صافي المبيعات − تكلفة البضاعة المباعة فعلياً − المصاريف التشغيلية
// (المبيعات الآجلة تُحتسب إيراداً، لكنها لا تدخل الصندوق إلا عند السداد)
export function calcProfit(sales: Sale[], expenses: Expense[]) {
  const revenue = r2(sales.reduce((a, s) => a + netSales(s), 0))
  const cost = r2(sales.reduce((a, s) => a + saleCost(s), 0))
  const exp = r2(expenses.reduce((a, e) => a + e.amount, 0))
  const gross = r2(revenue - cost)
  return { revenue, cost, gross, exp, net: r2(gross - exp) }
}

export function stockAlerts(products: WithId<Product>[]) {
  const now = Date.now()
  const out = products.filter((p) => p.qty <= 0)
  const low = products.filter((p) => p.qty > 0 && p.qty <= p.min)
  const expiring = products.filter((p) => p.expiry && new Date(p.expiry).getTime() - now <= 30 * DAY)
  return { out, low, expiring }
}
````

### الملف 23 من 48: `src/lib/export.ts`

````ts
export async function exportXlsx(filename: string, rows: (string | number)[][]) {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = rows[0]?.map(() => ({ wch: 20 }))
  const wb = XLSX.utils.book_new()
  wb.Workbook = { Views: [{ RTL: true }] }
  XLSX.utils.book_append_sheet(wb, ws, 'تقرير')
  XLSX.writeFile(wb, `${filename}.xlsx`)
}

export async function downloadPdf(elementId: string, filename: string) {
  const el = document.getElementById(elementId)
  if (!el) return
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true })
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const w = 210, h = 297
  const imgH = (canvas.height * w) / canvas.width
  const img = canvas.toDataURL('image/jpeg', 0.92)
  let left = imgH, pos = 0
  pdf.addImage(img, 'JPEG', 0, pos, w, imgH)
  left -= h
  while (left > 0) {
    pos -= h
    pdf.addPage()
    pdf.addImage(img, 'JPEG', 0, pos, w, imgH)
    left -= h
  }
  pdf.save(`${filename}.pdf`)
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
````

### الملف 24 من 48: `src/lib/db.ts`

````ts
import { addDoc, collection, doc, onSnapshot } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from './firebase'
import { useAuth } from './auth'
import type { WithId } from './types'

export const sdoc = (sid: string, col: string, id: string) => doc(db, 'stores', sid, col, id)
export const scol = (sid: string, col: string) => collection(db, 'stores', sid, col)

// اشتراك لحظي في مجموعة تخص المتجر الحالي (الأحدث أولاً)
export function useCol<T>(name: string, enabled = true) {
  const { store } = useAuth()
  const sid = store?.id
  const [data, setData] = useState<WithId<T>[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!sid || !enabled) { setData([]); setLoading(false); return }
    setLoading(true)
    return onSnapshot(
      scol(sid, name),
      (s) => {
        const rows = s.docs.map((d) => ({ ...(d.data() as T), id: d.id }))
        rows.sort((a, b) => ((b as { createdAt?: number }).createdAt ?? 0) - ((a as { createdAt?: number }).createdAt ?? 0))
        setData(rows); setLoading(false)
      },
      () => { setData([]); setLoading(false) },
    )
  }, [sid, name, enabled])
  return { data, loading }
}

export async function audit(sid: string, who: string, action: string, entity: string, detail: string) {
  try { await addDoc(scol(sid, 'audit'), { who, action, entity, detail, createdAt: Date.now() }) } catch { /* السجل لا يعطل العملية */ }
}

// ضغط صورة إلى Data URL صغير (بدون الحاجة إلى Firebase Storage)
export function imageToDataUrl(file: File, maxDim = 320, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, maxDim / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => reject(new Error('تعذر قراءة الصورة'))
    img.src = url
  })
}
````

### الملف 25 من 48: `src/lib/auth.tsx`

````tsx
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  EmailAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, reauthenticateWithCredential,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, updatePassword, type User,
} from 'firebase/auth'
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { auth, configured, db } from './firebase'
import { DEFAULT_PLANS, PAGE_ROLES, type PageKey } from './perms'
import type { Member, Plan, Role, StoreDoc, UserProfile, WithId } from './types'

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
  currency: string
  blocked: string | null
  can: (p: PageKey) => boolean
  firstPage: () => string
  login: (email: string, password: string) => Promise<void>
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
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined)
  const [plans, setPlans] = useState<Plan[]>(DEFAULT_PLANS)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  useEffect(() => {
    if (!configured) return
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setProfile(undefined); setStore(undefined); setMember(undefined); setIsAdmin(undefined)
      setReady(true)
    })
  }, [])

  // الملف الشخصي + صلاحية المدير العام + الباقات
  useEffect(() => {
    if (!user) return
    const off = [
      onSnapshot(doc(db, 'users', user.uid), (s) => setProfile(s.exists() ? (s.data() as UserProfile) : null), () => setProfile(null)),
      onSnapshot(doc(db, 'admins', user.uid), (s) => setIsAdmin(s.exists()), () => setIsAdmin(false)),
      onSnapshot(collection(db, 'plans'), (s) => {
        if (!s.empty) setPlans(s.docs.map((d) => ({ ...(d.data() as Plan), id: d.id })).sort((a, b) => a.price - b.price))
      }, () => undefined),
    ]
    return () => off.forEach((f) => f())
  }, [user])

  const storeId = profile?.storeId
  useEffect(() => {
    if (!user || !storeId) { if (profile === null) { setStore(null); setMember(null) } return }
    const off = [
      onSnapshot(doc(db, 'stores', storeId), (s) => setStore(s.exists() ? { ...(s.data() as StoreDoc), id: s.id } : null), () => setStore(null)),
      onSnapshot(doc(db, 'stores', storeId, 'members', user.uid), (s) => setMember(s.exists() ? (s.data() as Member) : null), () => setMember(null)),
    ]
    return () => off.forEach((f) => f())
  }, [user, storeId, profile])

  const role = member?.role ?? null
  const can = useCallback((p: PageKey) => (role ? PAGE_ROLES[p].includes(role) : false), [role])

  const plan = useMemo(() => {
    const free = plans.find((p) => p.id === 'free') ?? DEFAULT_PLANS[0]
    if (!store) return free
    const expired = store.planId !== 'free' && store.planExpires != null && store.planExpires < Date.now()
    return expired ? free : plans.find((p) => p.id === store.planId) ?? free
  }, [plans, store])

  const loading = !ready || busy || (!!user && (profile === undefined || isAdmin === undefined || (!!profile && (store === undefined || member === undefined))))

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

  const value: AuthCtx = {
    user, loading,
    profile: profile ?? null, store: store ?? null, member: member ?? null,
    isAdmin: !!isAdmin, role, plan, plans, currency: store?.currency ?? 'MRU', blocked, can, firstPage,
    // الموظفون يدخلون باسم المستخدم (يُحوَّل داخلياً إلى بريد)، والمالك بالبريد
    login: async (email, password) => { await signInWithEmailAndPassword(auth, email.includes('@') ? email : `${email.toLowerCase()}@tijarti.app`, password) },
    reset: async (email) => { await sendPasswordResetEmail(auth, email) },
    logout: async () => { await signOut(auth) },
    changePassword: async (current, next) => {
      if (!auth.currentUser?.email) return
      await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current))
      await updatePassword(auth.currentUser, next)
    },
    register: async (name, storeName, email, password) => {
      busyRef.current = true; setBusy(true)
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password)
        const uid = cred.user.uid
        const sref = doc(collection(db, 'stores'))
        const now = Date.now()
        const b = writeBatch(db)
        b.set(sref, { name: storeName, ownerId: uid, planId: 'free', status: 'active', currency: 'MRU', counters: { sale: 0, purchase: 0, payment: 0 }, createdAt: now })
        b.set(doc(db, 'stores', sref.id, 'members', uid), { name, email, role: 'owner', active: true, createdAt: now })
        b.set(doc(db, 'users', uid), { name, email, storeId: sref.id, createdAt: now })
        await b.commit()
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
    'permission-denied': 'ليست لديك صلاحية لهذه العملية',
  }
  return map[code] ?? (e as Error)?.message ?? 'حدث خطأ غير متوقع'
}
````

### الملف 26 من 48: `src/lib/ops.ts`

````ts
import { addDoc, collection, deleteDoc, doc, increment, runTransaction, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { scol, sdoc } from './db'
import { r2 } from './calc'
import type { CashMove, Expense, Payment, Product, Purchase, PurchaseItem, ReturnDoc, Sale, SaleItem, StoreDoc } from './types'

const fail = (m: string): never => { throw new Error(m) }

// ───────────── البيع ─────────────
export interface SaleInput {
  items: { productId: string; qty: number; price: number }[]
  discount: number
  method: 'cash' | 'credit' | 'partial'
  paid: number
  customer?: { id: string; name: string }
}

export async function createSale(sid: string, by: string, p: SaleInput) {
  if (!p.items.length) fail('السلة فارغة')
  if (p.method !== 'cash' && !p.customer) fail('اختر الزبون للبيع بالدين أو الدفع الجزئي')
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    const prods = await Promise.all(p.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const items: SaleItem[] = p.items.map((i, k) => {
      const snap = prods[k]
      if (!snap.exists()) return fail('منتج غير موجود')
      const pr = snap.data() as Product
      if (!(i.qty > 0)) fail(`كمية غير صالحة: ${pr.name}`)
      if (pr.qty < i.qty) fail(`الكمية غير كافية: ${pr.name} (المتوفر ${pr.qty})`)
      return { productId: i.productId, name: pr.name, qty: i.qty, price: i.price, cost: pr.buy }
    })
    const subtotal = r2(items.reduce((a, i) => a + i.qty * i.price, 0))
    const discount = Math.min(Math.max(0, p.discount), subtotal)
    const total = r2(subtotal - discount)
    let paid = p.method === 'cash' ? total : p.method === 'credit' ? 0 : r2(p.paid)
    if (p.method === 'partial' && !(paid > 0 && paid < total)) fail('الدفعة الجزئية يجب أن تكون أكبر من 0 وأقل من الإجمالي')
    paid = Math.min(paid, total)
    const remaining = r2(total - paid)
    const number = ((st.data() as StoreDoc).counters?.sale ?? 0) + 1

    const ref = doc(scol(sid, 'sales'))
    const sale: Sale = {
      number, items, subtotal, discount, total, paid, remaining, method: p.method, createdAt: Date.now(), by,
      ...(p.customer ? { customerId: p.customer.id, customerName: p.customer.name } : {}),
    }
    tx.update(storeRef, { 'counters.sale': number })
    items.forEach((i, k) => tx.update(prods[k].ref, { qty: increment(-i.qty) }))
    tx.set(ref, sale)
    if (p.customer && remaining > 0) tx.update(sdoc(sid, 'customers', p.customer.id), { debt: increment(remaining) })
    if (paid > 0) {
      const cm: CashMove = { type: 'in', amount: paid, reason: `بيع فاتورة S-${String(number).padStart(4, '0')}`, kind: 'sale', createdAt: sale.createdAt, by }
      tx.set(sdoc(sid, 'cashMoves', `sale_${ref.id}`), cm)
    }
    return { ...sale, id: ref.id }
  })
}

// ───────────── المشتريات ─────────────
export interface PurchaseInput {
  supplier: { id: string; name: string }
  items: { productId: string; qty: number; price: number }[]
  paid: number
}

export async function createPurchase(sid: string, by: string, p: PurchaseInput) {
  if (!p.items.length) fail('أضف منتجاً واحداً على الأقل')
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    const prods = await Promise.all(p.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const items: PurchaseItem[] = p.items.map((i, k) => {
      const snap = prods[k]
      if (!snap.exists()) return fail('منتج غير موجود')
      if (!(i.qty > 0) || i.price < 0) fail('كمية أو سعر غير صالح')
      return { productId: i.productId, name: (snap.data() as Product).name, qty: i.qty, price: i.price }
    })
    const total = r2(items.reduce((a, i) => a + i.qty * i.price, 0))
    const paid = Math.min(Math.max(0, r2(p.paid)), total)
    const remaining = r2(total - paid)
    const number = ((st.data() as StoreDoc).counters?.purchase ?? 0) + 1
    const ref = doc(scol(sid, 'purchases'))
    const purchase: Purchase = {
      number, items, total, paid, remaining, supplierId: p.supplier.id, supplierName: p.supplier.name, createdAt: Date.now(), by,
    }
    tx.update(storeRef, { 'counters.purchase': number })
    items.forEach((i, k) => {
      const pr = prods[k].data() as Product
      const q0 = Math.max(0, pr.qty)
      const avg = q0 + i.qty > 0 ? r2((q0 * pr.buy + i.qty * i.price) / (q0 + i.qty)) : i.price // متوسط التكلفة المرجّح
      tx.update(prods[k].ref, { qty: increment(i.qty), buy: avg })
    })
    tx.set(ref, purchase)
    if (remaining > 0) tx.update(sdoc(sid, 'suppliers', p.supplier.id), { debt: increment(remaining) })
    if (paid > 0) {
      const cm: CashMove = { type: 'out', amount: paid, reason: `شراء فاتورة P-${String(number).padStart(4, '0')}`, kind: 'purchase', createdAt: purchase.createdAt, by }
      tx.set(sdoc(sid, 'cashMoves', `purchase_${ref.id}`), cm)
    }
    return { ...purchase, id: ref.id }
  })
}

// ───────────── الدفعات والديون ─────────────
export interface PaymentInput {
  kind: 'customer' | 'supplier'
  partyId: string
  type: 'payment' | 'debt'
  amount: number
  note?: string
}

export async function recordPayment(sid: string, by: string, p: PaymentInput) {
  const amount = r2(p.amount)
  if (!(amount > 0)) fail('المبلغ غير صالح')
  const col = p.kind === 'customer' ? 'customers' : 'suppliers'
  return runTransaction(db, async (tx) => {
    const storeRef = doc(db, 'stores', sid)
    const st = await tx.get(storeRef)
    const partySnap = await tx.get(sdoc(sid, col, p.partyId))
    if (!partySnap.exists()) return fail('الجهة غير موجودة')
    const party = partySnap.data() as { name: string; debt: number }
    if (p.type === 'payment' && amount > r2(party.debt)) fail(`المبلغ أكبر من الدين المتبقي (${party.debt})`)
    const balanceAfter = r2(p.type === 'payment' ? party.debt - amount : party.debt + amount)
    const number = ((st.data() as StoreDoc).counters?.payment ?? 0) + 1
    const ref = doc(scol(sid, 'payments'))
    const pay: Payment = {
      number, type: p.type, kind: p.kind, partyId: p.partyId, partyName: party.name, amount, balanceAfter,
      createdAt: Date.now(), by, ...(p.note ? { note: p.note } : {}),
    }
    tx.update(storeRef, { 'counters.payment': number })
    tx.update(partySnap.ref, { debt: balanceAfter })
    tx.set(ref, pay)
    if (p.type === 'payment') {
      const cm: CashMove = {
        type: p.kind === 'customer' ? 'in' : 'out', amount,
        reason: p.kind === 'customer' ? `تسديد من الزبون ${party.name}` : `تسديد للمورد ${party.name}`,
        kind: 'payment', createdAt: pay.createdAt, by,
      }
      tx.set(sdoc(sid, 'cashMoves', `pay_${ref.id}`), cm)
    }
    return { ...pay, id: ref.id }
  })
}

// ───────────── المرتجعات ─────────────
export async function createReturn(sid: string, by: string, saleId: string, qtys: number[]) {
  return runTransaction(db, async (tx) => {
    const saleRef = sdoc(sid, 'sales', saleId)
    const saleSnap = await tx.get(saleRef)
    if (!saleSnap.exists()) return fail('الفاتورة غير موجودة')
    const sale = saleSnap.data() as Sale
    const prods = await Promise.all(sale.items.map((i) => tx.get(sdoc(sid, 'products', i.productId))))
    const ratio = sale.subtotal > 0 ? sale.total / sale.subtotal : 1
    const returned: SaleItem[] = []
    let refund = 0, cost = 0
    const newItems = sale.items.map((i, k) => {
      const q = qtys[k] || 0
      if (q < 0 || q > i.qty - (i.returned ?? 0)) fail(`كمية المرتجع غير صالحة: ${i.name}`)
      if (q > 0) {
        returned.push({ ...i, qty: q })
        refund += i.price * q * ratio
        cost += i.cost * q
      }
      return { ...i, returned: (i.returned ?? 0) + q }
    })
    if (!returned.length) fail('حدد كمية مرتجع واحدة على الأقل')
    refund = r2(refund); cost = r2(cost)
    const debtLeft = r2(sale.remaining - (sale.debtCredited ?? 0))
    const debtReduction = sale.customerId && debtLeft > 0 ? Math.min(refund, debtLeft) : 0
    const cashRefund = r2(refund - debtReduction)
    const ref = doc(scol(sid, 'returns'))
    const ret: ReturnDoc = {
      saleId, saleNumber: sale.number, items: returned, total: refund, cost, debtReduction, cashRefund,
      createdAt: Date.now(), by, ...(sale.customerId ? { customerId: sale.customerId } : {}),
    }
    tx.update(saleRef, {
      items: newItems, returnedTotal: r2((sale.returnedTotal ?? 0) + refund),
      returnedCost: r2((sale.returnedCost ?? 0) + cost), debtCredited: r2((sale.debtCredited ?? 0) + debtReduction),
    })
    newItems.forEach((_, k) => { if ((qtys[k] || 0) > 0) tx.update(prods[k].ref, { qty: increment(qtys[k]) }) })
    if (debtReduction > 0 && sale.customerId) tx.update(sdoc(sid, 'customers', sale.customerId), { debt: increment(-debtReduction) })
    tx.set(ref, ret)
    if (cashRefund > 0) {
      const cm: CashMove = { type: 'out', amount: cashRefund, reason: `مرتجع فاتورة S-${String(sale.number).padStart(4, '0')}`, kind: 'return', createdAt: ret.createdAt, by }
      tx.set(sdoc(sid, 'cashMoves', `ret_${ref.id}`), cm)
    }
    return { ...ret, id: ref.id }
  })
}

// ───────────── المصاريف ─────────────
const expenseMove = (e: Expense, by: string): CashMove => ({
  type: 'out', amount: e.amount, reason: `مصروف: ${e.category}${e.description ? ' - ' + e.description : ''}`,
  kind: 'expense', createdAt: e.createdAt, by,
})

export async function saveExpense(sid: string, by: string, e: Expense, id?: string) {
  const ref = id ? sdoc(sid, 'expenses', id) : doc(scol(sid, 'expenses'))
  const b = writeBatch(db)
  b.set(ref, e)
  b.set(sdoc(sid, 'cashMoves', `exp_${ref.id}`), expenseMove(e, by))
  await b.commit()
}

export async function removeExpense(sid: string, id: string) {
  const b = writeBatch(db)
  b.delete(sdoc(sid, 'expenses', id))
  b.delete(sdoc(sid, 'cashMoves', `exp_${id}`))
  await b.commit()
}

export async function addCashMove(sid: string, by: string, m: Pick<CashMove, 'type' | 'amount' | 'reason'> & { kind?: string }) {
  await addDoc(collection(db, 'stores', sid, 'cashMoves'), { kind: 'manual', ...m, createdAt: Date.now(), by } satisfies CashMove)
}

export const deleteDocById = (sid: string, col: string, id: string) => deleteDoc(sdoc(sid, col, id))
````

### الملف 27 من 48: `src/lib/demo.ts`

````ts
import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { scol, sdoc } from './db'
import { DAY, r2, ymd } from './calc'
import type { CashMove, Expense, Party, Product, Sale } from './types'

const DEMO_COLS = ['sales', 'cashMoves', 'expenses', 'customers', 'suppliers', 'products']

// بيانات تجريبية مُعلَّمة demo:true — تُحذف بضغطة واحدة دون المساس بالبيانات الحقيقية
export async function loadDemo(sid: string, by: string) {
  const now = Date.now()
  const prods: [string, string, number, number, number, number, string][] = [
    ['أرز (كيس 25 كغ)', 'مواد غذائية', 900, 1050, 40, 10, 'كيس'], ['سكر (كغ)', 'مواد غذائية', 45, 55, 120, 30, 'كغ'],
    ['زيت (لتر)', 'مواد غذائية', 70, 85, 60, 15, 'لتر'], ['شاي أخضر (علبة)', 'مشروبات', 30, 40, 80, 20, 'علبة'],
    ['صابون', 'منظفات', 15, 25, 100, 25, 'قطعة'], ['حليب مسحوق', 'مواد غذائية', 120, 150, 8, 10, 'علبة'],
    ['معجون أسنان', 'عناية', 35, 50, 45, 10, 'قطعة'], ['مياه معدنية (حزمة)', 'مشروبات', 90, 120, 30, 10, 'حزمة'],
  ]
  const b = writeBatch(db)
  const ids = prods.map(() => doc(scol(sid, 'products')).id)
  const qty = prods.map((p) => p[4])
  const custIds = [doc(scol(sid, 'customers')).id, doc(scol(sid, 'customers')).id, doc(scol(sid, 'customers')).id]
  const custDebt = [0, 0, 0]
  const sales: { id: string; s: Sale }[] = []
  const cash: { id: string; m: CashMove }[] = []
  const names = ['أحمد (تجريبي)', 'فاطمة (تجريبي)', 'سيدي (تجريبي)']

  for (let i = 0; i < 14; i++) {
    const at = now - (13 - i) * DAY * 0.7 - (i % 5) * 3600000
    const lines = [(i * 3) % 8, (i * 5 + 1) % 8].filter((v, k, a) => a.indexOf(v) === k)
    const items = lines.map((pi) => {
      const q = 1 + (i % 3)
      qty[pi] = Math.max(0, qty[pi] - q)
      return { productId: ids[pi], name: prods[pi][0], qty: q, price: prods[pi][3], cost: prods[pi][2] }
    })
    const subtotal = r2(items.reduce((a, x) => a + x.qty * x.price, 0))
    const discount = i % 4 === 0 ? 10 : 0
    const total = subtotal - discount
    const onCredit = i % 5 === 2
    const c = i % 3
    const paid = onCredit ? r2(total / 2) : total
    const remaining = r2(total - paid)
    if (onCredit) custDebt[c] += remaining
    const id = doc(scol(sid, 'sales')).id
    sales.push({ id, s: { demo: true, number: 900000 + i, items, subtotal, discount, total, paid, remaining, method: onCredit ? 'partial' : 'cash', createdAt: at, by, ...(onCredit ? { customerId: custIds[c], customerName: names[c] } : {}) } })
    cash.push({ id: `sale_${id}`, m: { demo: true, type: 'in', amount: paid, reason: 'بيع تجريبي', kind: 'sale', createdAt: at, by } })
  }

  prods.forEach((p, i) => b.set(doc(scol(sid, 'products'), ids[i]), { name: p[0], category: p[1], buy: p[2], sell: p[3], qty: qty[i], min: p[5], unit: p[6], demo: true, createdAt: now - i } satisfies Product))
  names.forEach((n, i) => b.set(doc(scol(sid, 'customers'), custIds[i]), { name: n, phone: `2222000${i}0`, debt: r2(custDebt[i]), demo: true, createdAt: now - i } satisfies Party))
  ;['مورد الجملة (تجريبي)', 'شركة التوزيع (تجريبي)'].forEach((n, i) => b.set(doc(scol(sid, 'suppliers')), { name: n, debt: 0, demo: true, createdAt: now - i } satisfies Party))
  sales.forEach(({ id, s }) => b.set(doc(scol(sid, 'sales'), id), s))
  cash.forEach(({ id, m }) => b.set(doc(scol(sid, 'cashMoves'), id), m))
  const exps: [string, number][] = [['الإيجار', 3000], ['الكهرباء', 450], ['النقل', 200]]
  exps.forEach(([category, amount], i) => {
    const eid = doc(scol(sid, 'expenses')).id
    const at = now - i * 4 * DAY
    b.set(doc(scol(sid, 'expenses'), eid), { category, amount, description: 'مصروف تجريبي', date: ymd(at), createdAt: at, demo: true } satisfies Expense)
    b.set(doc(scol(sid, 'cashMoves'), `exp_${eid}`), { demo: true, type: 'out', amount, reason: `مصروف: ${category}`, kind: 'expense', createdAt: at, by } satisfies CashMove)
  })
  await b.commit()
}

export async function clearDemo(sid: string) {
  for (const c of DEMO_COLS) {
    const snap = await getDocs(query(collection(db, 'stores', sid, c), where('demo', '==', true)))
    for (let i = 0; i < snap.docs.length; i += 400) {
      const b = writeBatch(db)
      snap.docs.slice(i, i + 400).forEach((d) => b.delete(sdoc(sid, c, d.id)))
      await b.commit()
    }
  }
}

export async function hasDemo(sid: string) {
  const s = await getDocs(query(collection(db, 'stores', sid, 'products'), where('demo', '==', true)))
  return !s.empty
}
````

### الملف 28 من 48: `src/components/ui.tsx`

````tsx
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { X, CheckCircle2, AlertCircle, Search, Inbox } from 'lucide-react'

// ───────── Toast ─────────
interface Toast { id: number; text: string; ok: boolean }
const ToastCtx = createContext<(text: string, ok?: boolean) => void>(() => undefined)
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const push = useCallback((text: string, ok = true) => {
    const id = Date.now() + Math.random()
    setList((l) => [...l, { id, text, ok }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4000)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 print:hidden">
        {list.map((t) => (
          <div key={t.id} className={`page-enter flex max-w-md items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${t.ok ? 'bg-brand-600' : 'bg-rose-600'}`}>
            {t.ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />} {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

// ───────── Modal ─────────
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className={`page-enter relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-extrabold text-navy-900">{title}</h3>
          <button aria-label="إغلاق" onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ text, onYes, onNo, danger = true }: { text: string; onYes: () => void; onNo: () => void; danger?: boolean }) {
  return (
    <Modal title="تأكيد العملية" onClose={onNo}>
      <p className="mb-5 text-slate-700">{text}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onNo}>إلغاء</button>
        <button className={danger ? 'btn bg-rose-600 text-white hover:bg-rose-700' : 'btn-brand'} onClick={onYes}>تأكيد</button>
      </div>
    </Modal>
  )
}

// ───────── Fields ─────────
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export function NumInput({ value, onChange, min = 0, step = 'any', ...rest }: {
  value: number | ''; onChange: (v: number) => void; min?: number; step?: string; placeholder?: string; disabled?: boolean
}) {
  return (
    <input
      type="number" inputMode="decimal" dir="ltr" min={min} step={step} className="input text-start"
      value={value === 0 ? '' : value} {...rest}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
    />
  )
}

export function SearchBox({ value, onChange, placeholder = 'بحث…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className="input ps-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

// ───────── Misc ─────────
export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <div>
        <h2 className="text-xl font-extrabold text-navy-900">{title}</h2>
        {sub && <p className="text-sm text-slate-500">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export function Empty({ text = 'لا توجد بيانات بعد' }: { text?: string }) {
  return (
    <div className="grid place-items-center py-12 text-center text-sm text-slate-500">
      <div><Inbox className="mx-auto mb-2 text-slate-300" size={32} />{text}</div>
    </div>
  )
}

export function Spinner() {
  return <div className="grid h-full min-h-[40vh] place-items-center"><div className="h-9 w-9 animate-spin rounded-full border-4 border-navy-100 border-t-navy-900" /></div>
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'red' | 'amber' | 'blue' }) {
  const t = { slate: 'bg-slate-100 text-slate-700', green: 'bg-brand-50 text-brand-600', red: 'bg-rose-50 text-rose-600', amber: 'bg-amber-50 text-amber-700', blue: 'bg-navy-50 text-navy-700' }[tone]
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${t}`}>{children}</span>
}

export function Stat({ label, value, tone = 'navy', sub }: { label: string; value: string; tone?: 'navy' | 'green' | 'red' | 'amber'; sub?: string }) {
  const c = { navy: 'text-navy-900', green: 'text-brand-600', red: 'text-rose-600', amber: 'text-amber-600' }[tone]
  return (
    <div className="card p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-extrabold ${c}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  )
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>{head.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 text-start font-bold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div className="flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
      {items.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${value === k ? 'bg-navy-900 text-white' : 'text-slate-600'}`}>{l}</button>
      ))}
    </div>
  )
}

export function Locked({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-lg">
      <div className="card p-8 text-center">
        <div className="mb-2 text-4xl">🔒</div>
        <p className="font-bold text-navy-900">{text}</p>
      </div>
    </div>
  )
}
````

### الملف 29 من 48: `src/components/Guard.tsx`

````tsx
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import type { PageKey } from '../lib/perms'
import { Locked } from './ui'

export function Guard({ page, children }: { page: PageKey; children: ReactNode }) {
  const { can, firstPage } = useAuth()
  if (!can(page)) {
    const to = firstPage()
    return to === '/profile' ? <Locked text="ليست لديك صلاحية لعرض هذه الصفحة" /> : <Navigate to={to} replace />
  }
  return <>{children}</>
}

export function PlanGate({ ok, children, text }: { ok: boolean; children: ReactNode; text: string }) {
  if (ok) return <>{children}</>
  return <Locked text={text} />
}
````

### الملف 30 من 48: `src/components/Layout.tsx`

````tsx
import { useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Menu, X, Bell, LogOut, ShieldCheck, UserCircle } from 'lucide-react'
import { modules } from '../lib/modules'
import { useAuth } from '../lib/auth'
import { useCol } from '../lib/db'
import { stockAlerts } from '../lib/calc'
import { ROLE_LABELS } from '../lib/perms'
import type { Product } from '../lib/types'
import { Spinner } from './ui'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">ت</div>
      <div className="leading-tight">
        <div className={`text-lg font-extrabold ${light ? 'text-white' : 'text-navy-900'}`}>تجارتي برو</div>
        <div className={`text-[11px] ${light ? 'text-navy-100' : 'text-slate-500'}`}>Tijarti PRO</div>
      </div>
    </div>
  )
}

function Alerts() {
  const { can } = useAuth()
  const { data } = useCol<Product>('products', can('products'))
  const a = stockAlerts(data)
  const n = a.out.length + a.low.length + a.expiring.length
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button aria-label="التنبيهات" onClick={() => setOpen(!open)} className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
        <Bell size={18} />
        {n > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white">{n}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute end-0 z-40 mt-2 max-h-96 w-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
            {n === 0 && <p className="p-3 text-center text-sm text-slate-500">لا توجد تنبيهات 👌</p>}
            {a.out.map((p) => <Link key={p.id} to="/products" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-rose-600">نفد:</b> {p.name}</Link>)}
            {a.low.map((p) => <Link key={p.id} to="/products" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-amber-600">قارب على النفاد:</b> {p.name} ({p.qty})</Link>)}
            {a.expiring.map((p) => <Link key={p.id} to="/products" onClick={() => setOpen(false)} className="block rounded-lg p-2 text-sm hover:bg-slate-50"><b className="text-amber-600">صلاحية قريبة:</b> {p.name} ({p.expiry})</Link>)}
          </div>
        </>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, loading, can, logout, store, member, isAdmin, plan, blocked } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (blocked) {
    return (
      <div className="grid min-h-full place-items-center p-6">
        <div className="card max-w-md p-8 text-center">
          <p className="font-bold text-rose-600">{blocked}</p>
          <button className="btn-ghost mt-4" onClick={logout}>تسجيل الخروج</button>
        </div>
      </div>
    )
  }
  if (!store || !member) {
    if (isAdmin) return <Navigate to="/admin" replace />
    return (
      <div className="grid min-h-full place-items-center p-6">
        <div className="card max-w-md p-8 text-center">
          <p className="font-bold text-navy-900">لا يوجد متجر مرتبط بهذا الحساب.</p>
          <button className="btn-ghost mt-4" onClick={logout}>تسجيل الخروج</button>
        </div>
      </div>
    )
  }

  const items = modules.filter((m) => m.key && can(m.key))
  const current = modules.find((m) => (m.path === '/' ? pathname === '/' : pathname.startsWith(m.path)))

  const nav = (
    <nav className="flex flex-col gap-1 p-3">
      {items.map(({ path, title, icon: Icon }) => (
        <NavLink
          key={path} to={path} end={path === '/'} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white text-navy-900 shadow' : 'text-navy-100 hover:bg-white/10'}`}
        >
          <Icon size={19} /> {title}
        </NavLink>
      ))}
      <NavLink to="/profile" onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white text-navy-900 shadow' : 'text-navy-100 hover:bg-white/10'}`}>
        <UserCircle size={19} /> ملفي الشخصي
      </NavLink>
      {isAdmin && (
        <NavLink to="/admin" className="flex items-center gap-3 rounded-xl bg-brand-500/20 px-3 py-2.5 text-sm font-semibold text-white hover:bg-brand-500/30">
          <ShieldCheck size={19} /> إدارة المنصة
        </NavLink>
      )}
      <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-100 hover:bg-white/10">
        <LogOut size={19} /> تسجيل الخروج
      </button>
    </nav>
  )

  return (
    <div className="flex min-h-full">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto bg-navy-900 print:hidden lg:block">
        <div className="p-5"><Logo light /></div>
        {nav}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 right-0 w-72 overflow-y-auto bg-navy-900">
            <div className="flex items-center justify-between p-5">
              <Logo light />
              <button aria-label="إغلاق القائمة" onClick={() => setOpen(false)} className="text-white"><X /></button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur print:hidden lg:px-8">
          <div className="flex items-center gap-3">
            <button aria-label="فتح القائمة" className="lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
            <div>
              <h1 className="text-lg font-extrabold leading-tight text-navy-900">{current?.title ?? 'تجارتي برو'}</h1>
              <div className="text-xs text-slate-500">{store.name} · {ROLE_LABELS[member.role]} · باقة {plan.name}</div>
            </div>
          </div>
          <Alerts />
        </header>
        <main key={pathname} className="page-enter flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
````

### الملف 31 من 48: `src/components/Invoice.tsx`

````tsx
import { Download, Printer, Share2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { downloadPdf } from '../lib/export'
import { formatDateTime, formatMoney, formatNum, pad } from '../lib/format'
import type { Payment, Purchase, Sale, WithId } from '../lib/types'
import { Modal, useToast } from './ui'

export type InvoiceDoc =
  | { type: 'sale'; doc: WithId<Sale> }
  | { type: 'purchase'; doc: WithId<Purchase> }
  | { type: 'payment'; doc: WithId<Payment> }

export const invoiceNumber = (d: InvoiceDoc) =>
  d.type === 'sale' ? `S-${pad(d.doc.number)}` : d.type === 'purchase' ? `P-${pad(d.doc.number)}` : `R-${pad(d.doc.number)}`

export default function Invoice({ inv, onClose }: { inv: InvoiceDoc; onClose: () => void }) {
  const { store, plan } = useAuth()
  const toast = useToast()
  if (!store) return null
  const cur = store.currency
  const no = invoiceNumber(inv)
  const title = inv.type === 'sale' ? 'فاتورة بيع' : inv.type === 'purchase' ? 'فاتورة شراء' : inv.doc.kind === 'customer' ? 'إيصال تسديد دين زبون' : 'إيصال تسديد دين مورد'
  const advanced = plan.features.advancedInvoices

  async function share() {
    const text = `${title} ${no} — ${store!.name}\n` + (inv.type === 'payment' ? `المبلغ: ${formatMoney(inv.doc.amount, cur)}` : `الإجمالي: ${formatMoney(inv.doc.total, cur)}\nالمدفوع: ${formatMoney(inv.doc.paid, cur)}\nالمتبقي: ${formatMoney(inv.doc.remaining, cur)}`)
    try {
      if (navigator.share) await navigator.share({ title: `${title} ${no}`, text })
      else { await navigator.clipboard.writeText(text); toast('تم نسخ ملخص الفاتورة') }
    } catch { /* ألغى المستخدم */ }
  }

  return (
    <Modal title={`${title} ${no}`} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <button className="btn-primary" onClick={() => window.print()}><Printer size={17} /> طباعة</button>
        <button className="btn-brand" onClick={() => downloadPdf('invoice-print', `${no}`)}><Download size={17} /> تنزيل PDF</button>
        <button className="btn-ghost" onClick={share}><Share2 size={17} /> مشاركة</button>
      </div>

      <div id="invoice-print" className="rounded-xl border border-slate-200 bg-white p-6 text-slate-800">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            {store.logo ? <img src={store.logo} alt="" className="h-14 w-14 rounded-lg object-contain" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-navy-900 text-xl font-extrabold text-white">{store.name.slice(0, 1)}</div>}
            <div>
              <div className="text-lg font-extrabold text-navy-900">{store.name}</div>
              <div className="text-xs text-slate-500">{[store.phone, store.address].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
          <div className="text-end">
            <div className="font-extrabold text-brand-600">{title}</div>
            <div className="text-sm" dir="ltr">{no}</div>
            <div className="text-xs text-slate-500">{formatDateTime(inv.doc.createdAt)}</div>
          </div>
        </div>

        <div className="py-3 text-sm">
          {inv.type === 'sale' && <>الزبون: <b>{inv.doc.customerName ?? 'زبون نقدي'}</b></>}
          {inv.type === 'purchase' && <>المورد: <b>{inv.doc.supplierName}</b></>}
          {inv.type === 'payment' && <>{inv.doc.kind === 'customer' ? 'الزبون' : 'المورد'}: <b>{inv.doc.partyName}</b></>}
        </div>

        {inv.type !== 'payment' ? (
          <table className="w-full text-sm">
            <thead><tr className="bg-slate-50 text-slate-600"><th className="p-2 text-start">المنتج</th><th className="p-2 text-start">الكمية</th><th className="p-2 text-start">السعر</th><th className="p-2 text-start">المجموع</th></tr></thead>
            <tbody>
              {inv.doc.items.map((i, k) => (
                <tr key={k} className="border-b border-slate-100">
                  <td className="p-2">{i.name}</td><td className="p-2">{formatNum(i.qty)}</td><td className="p-2">{formatNum(i.price)}</td><td className="p-2">{formatNum(i.qty * i.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="rounded-xl bg-slate-50 p-4 text-sm">{inv.doc.type === 'debt' ? 'دين مسجَّل' : 'مبلغ مسدَّد'}: <b>{formatMoney(inv.doc.amount, cur)}</b>{inv.doc.note && <div className="mt-1 text-slate-500">{inv.doc.note}</div>}</div>
        )}

        <div className="mt-4 ms-auto w-full max-w-xs space-y-1 text-sm">
          {inv.type === 'sale' && (
            <>
              <Row l="المجموع" v={formatMoney(inv.doc.subtotal, cur)} />
              {inv.doc.discount > 0 && <Row l="الخصم" v={`- ${formatMoney(inv.doc.discount, cur)}`} />}
              {(inv.doc.returnedTotal ?? 0) > 0 && <Row l="مرتجعات" v={`- ${formatMoney(inv.doc.returnedTotal!, cur)}`} />}
            </>
          )}
          {inv.type === 'payment' ? (
            <>
              <Row l="المبلغ" v={formatMoney(inv.doc.amount, cur)} bold />
              <Row l="الرصيد المتبقي بعد العملية" v={formatMoney(inv.doc.balanceAfter, cur)} />
            </>
          ) : (
            <>
              <Row l="الإجمالي النهائي" v={formatMoney(inv.doc.total, cur)} bold />
              <Row l="المدفوع" v={formatMoney(inv.doc.paid, cur)} />
              <Row l="المتبقي" v={formatMoney(inv.doc.remaining, cur)} />
            </>
          )}
        </div>
        {advanced && <div className="mt-6 border-t border-dashed border-slate-300 pt-3 text-center text-xs text-slate-500">شكراً لتعاملكم معنا — {store.name}</div>}
        {!advanced && <div className="mt-6 text-center text-[10px] text-slate-400">أُنشئت بواسطة تجارتي برو</div>}
      </div>
    </Modal>
  )
}

function Row({ l, v, bold }: { l: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? 'border-t border-slate-200 pt-1 text-base font-extrabold text-navy-900' : ''}`}><span>{l}</span><span>{v}</span></div>
}
````

### الملف 32 من 48: `src/pages/Auth.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Layout'
import { authError, useAuth } from '../lib/auth'
import { useToast } from '../components/ui'

type Mode = 'login' | 'register' | 'forgot'

const copy: Record<Mode, { title: string; cta: string }> = {
  login: { title: 'تسجيل الدخول', cta: 'دخول' },
  register: { title: 'إنشاء حساب لمحلك', cta: 'إنشاء الحساب' },
  forgot: { title: 'استعادة كلمة المرور', cta: 'إرسال رابط الاستعادة' },
}

export default function Auth({ mode }: { mode: Mode }) {
  const { title, cta } = copy[mode]
  const { user, login, register, reset } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', store: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  if (user) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      if (mode === 'login') { await login(f.email.trim(), f.password); nav('/') }
      else if (mode === 'register') {
        if (!f.name.trim() || !f.store.trim()) throw new Error('أدخل اسمك واسم المحل')
        await register(f.name.trim(), f.store.trim(), f.email.trim(), f.password)
        nav('/')
      } else { await reset(f.email.trim()); toast('تم إرسال رابط استعادة كلمة المرور إلى بريدك'); nav('/login') }
    } catch (e2) { setErr(authError(e2)) } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:flex">
        <Logo light />
        <div>
          <h2 className="text-4xl font-extrabold leading-snug">تجارتك بين يديك،<br />وحساباتك تحت السيطرة.</h2>
          <p className="mt-4 max-w-md text-navy-100">مبيعات ومخزون وديون وأرباح في مكان واحد، بدل الدفاتر الورقية.</p>
        </div>
        <div className="text-sm text-navy-100">© Tijarti PRO</div>
      </div>

      <div className="grid place-items-center p-6">
        <form className="w-full max-w-sm space-y-4" onSubmit={submit}>
          <div className="lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-extrabold text-navy-900">{title}</h1>

          {mode === 'register' && (
            <>
              <div><label className="label">اسمك</label><input className="input" required autoComplete="name" value={f.name} onChange={set('name')} /></div>
              <div><label className="label">اسم المحل</label><input className="input" required value={f.store} onChange={set('store')} /></div>
            </>
          )}
          <div><label className="label">{mode === 'login' ? 'البريد الإلكتروني أو اسم المستخدم' : 'البريد الإلكتروني'}</label><input type={mode === 'login' ? 'text' : 'email'} required dir="ltr" className="input text-start" autoComplete="username" value={f.email} onChange={set('email')} /></div>
          {mode !== 'forgot' && (
            <div><label className="label">كلمة المرور</label><input type="password" required minLength={6} dir="ltr" className="input text-start" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} /></div>
          )}

          {err && <div className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{err}</div>}
          <button type="submit" disabled={busy} className="btn-brand w-full">{busy ? 'جارٍ التنفيذ…' : cta}</button>

          <div className="flex justify-between text-sm">
            {mode === 'login' ? (
              <>
                <Link to="/register" className="font-bold text-navy-700">حساب جديد</Link>
                <Link to="/forgot" className="text-slate-500">نسيت كلمة المرور؟</Link>
              </>
            ) : (
              <Link to="/login" className="font-bold text-navy-700">لدي حساب بالفعل</Link>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
````

### الملف 33 من 48: `src/pages/Dashboard.tsx`

````tsx
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAuth } from '../lib/auth'
import { useCol } from '../lib/db'
import { DAY, calcProfit, netSales, r2, saleCost, startOfDay, startOfMonth, ymd } from '../lib/calc'
import { formatMoney } from '../lib/format'
import type { Expense, Party, Product, Sale } from '../lib/types'
import { Spinner, Stat, Tabs } from '../components/ui'

type Range = 'week' | 'month' | 'year' | 'custom'
const COLORS = ['#0b2447', '#16a34a', '#1d4380', '#f59e0b', '#e11d48', '#64748b', '#0891b2', '#7c3aed']

export default function Dashboard() {
  const { store, member } = useAuth()
  const { data: sales, loading } = useCol<Sale>('sales')
  const { data: expenses } = useCol<Expense>('expenses')
  const { data: products } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const { data: suppliers } = useCol<Party>('suppliers')
  const [range, setRange] = useState<Range>('month')
  const [from, setFrom] = useState(ymd(Date.now() - 30 * DAY))
  const [to, setTo] = useState(ymd(Date.now()))

  const now = Date.now()
  const [start, end] = useMemo(() => {
    if (range === 'week') return [startOfDay(now - 6 * DAY), now]
    if (range === 'month') return [startOfMonth(now), now]
    if (range === 'year') return [new Date(new Date().getFullYear(), 0, 1).getTime(), now]
    return [new Date(from).getTime(), new Date(to).getTime() + DAY - 1]
  }, [range, from, to, now])

  const inRange = useMemo(() => sales.filter((s) => s.createdAt >= start && s.createdAt <= end), [sales, start, end])
  const expRange = useMemo(() => expenses.filter((e) => { const t = new Date(e.date).getTime(); return t >= startOfDay(start) && t <= end }), [expenses, start, end])

  const series = useMemo(() => {
    const days = Math.min(400, Math.max(1, Math.round((end - startOfDay(start)) / DAY) + 1))
    const byMonth = days > 62
    const map = new Map<string, { label: string; sales: number; profit: number; expenses: number }>()
    for (let i = 0; i < days; i++) {
      const d = startOfDay(start) + i * DAY
      const key = byMonth ? ymd(d).slice(0, 7) : ymd(d)
      if (!map.has(key)) map.set(key, { label: byMonth ? key : key.slice(5), sales: 0, profit: 0, expenses: 0 })
    }
    inRange.forEach((s) => { const k = byMonth ? ymd(s.createdAt).slice(0, 7) : ymd(s.createdAt); const r = map.get(k); if (r) { r.sales += netSales(s); r.profit += netSales(s) - saleCost(s) } })
    expRange.forEach((e) => { const k = byMonth ? e.date.slice(0, 7) : e.date; const r = map.get(k); if (r) { r.expenses += e.amount; r.profit -= e.amount } })
    return [...map.values()].map((r) => ({ ...r, sales: r2(r.sales), profit: r2(r.profit), expenses: r2(r.expenses) }))
  }, [inRange, expRange, start, end])

  const top = useMemo(() => {
    const m = new Map<string, number>()
    inRange.forEach((s) => s.items.forEach((i) => m.set(i.name, (m.get(i.name) ?? 0) + i.qty - (i.returned ?? 0))))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, qty]) => ({ name, qty }))
  }, [inRange])

  const expByCat = useMemo(() => {
    const m = new Map<string, number>()
    expRange.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount))
    return [...m.entries()].map(([name, value]) => ({ name, value }))
  }, [expRange])

  const monthly = useMemo(() => {
    const out: { label: string; sales: number; profit: number }[] = []
    const d = new Date()
    for (let i = 5; i >= 0; i--) {
      const m = new Date(d.getFullYear(), d.getMonth() - i, 1)
      const key = ymd(m).slice(0, 7)
      const ss = sales.filter((s) => ymd(s.createdAt).slice(0, 7) === key)
      const ee = expenses.filter((e) => e.date.startsWith(key))
      out.push({ label: key, sales: r2(ss.reduce((a, s) => a + netSales(s), 0)), profit: calcProfit(ss, ee).net })
    }
    return out
  }, [sales, expenses])

  if (!store) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const today = sales.filter((s) => s.createdAt >= startOfDay(now))
  const monthSales = sales.filter((s) => s.createdAt >= startOfMonth(now))
  const p = calcProfit(inRange, expRange)
  const stockValue = r2(products.reduce((a, x) => a + Math.max(0, x.qty) * x.buy, 0))
  const sum = (l: Sale[]) => r2(l.reduce((a, s) => a + netSales(s), 0))
  const tip = (v: unknown) => formatMoney(Number(v), cur)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">مرحباً {member?.name} 👋</h2>
          <p className="text-sm text-slate-500">تجارتك بين يديك، وحساباتك تحت السيطرة.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={range} onChange={setRange} items={[['week', 'الأسبوع'], ['month', 'الشهر'], ['year', 'السنة'], ['custom', 'فترة محددة']]} />
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <input type="date" dir="ltr" className="input !w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
              <span>—</span>
              <input type="date" dir="ltr" className="input !w-40" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="مبيعات اليوم" value={formatMoney(sum(today), cur)} tone="green" />
        <Stat label="مبيعات الشهر" value={formatMoney(sum(monthSales), cur)} />
        <Stat label="صافي الربح (الفترة)" value={formatMoney(p.net, cur)} tone={p.net >= 0 ? 'green' : 'red'} sub={`الربح الإجمالي ${formatMoney(p.gross, cur)}`} />
        <Stat label="المصاريف (الفترة)" value={formatMoney(p.exp, cur)} tone="amber" />
        <Stat label="قيمة المخزون الحالي" value={formatMoney(stockValue, cur)} />
        <Stat label="ديون الزبائن" value={formatMoney(customers.reduce((a, c) => a + c.debt, 0), cur)} tone="red" />
        <Stat label="مستحقات الموردين" value={formatMoney(suppliers.reduce((a, c) => a + c.debt, 0), cur)} tone="red" />
        <div className="grid grid-cols-3 gap-2">
          <Stat label="المنتجات" value={String(products.length)} />
          <Stat label="الزبائن" value={String(customers.length)} />
          <Stat label="الفواتير" value={String(sales.length)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Chart title="تطور المبيعات" empty={!inRange.length}>
          <LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Line type="monotone" dataKey="sales" name="المبيعات" stroke="#0b2447" strokeWidth={2.5} dot={false} /></LineChart>
        </Chart>
        <Chart title="تطور الأرباح" empty={!inRange.length && !expRange.length}>
          <LineChart data={series}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Line type="monotone" dataKey="profit" name="صافي الربح" stroke="#16a34a" strokeWidth={2.5} dot={false} /></LineChart>
        </Chart>
        <Chart title="المصاريف حسب التصنيف" empty={!expByCat.length}>
          <PieChart><Pie data={expByCat} dataKey="value" nameKey="name" outerRadius={85} label>{expByCat.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip formatter={tip} /><Legend /></PieChart>
        </Chart>
        <Chart title="المنتجات الأكثر مبيعاً (الكمية)" empty={!top.length}>
          <BarChart data={top} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis type="number" fontSize={11} /><YAxis type="category" dataKey="name" fontSize={11} width={90} orientation="right" /><Tooltip /><Bar dataKey="qty" name="الكمية" fill="#16a34a" radius={4} /></BarChart>
        </Chart>
        <div className="lg:col-span-2">
          <Chart title="مقارنة آخر 6 أشهر: المبيعات والأرباح" empty={monthly.every((m) => !m.sales && !m.profit)}>
            <BarChart data={monthly}><CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="label" fontSize={11} /><YAxis fontSize={11} width={50} orientation="right" /><Tooltip formatter={tip} /><Legend /><Bar dataKey="sales" name="المبيعات" fill="#0b2447" radius={4} /><Bar dataKey="profit" name="صافي الربح" fill="#16a34a" radius={4} /></BarChart>
          </Chart>
        </div>
      </div>
    </div>
  )
}

function Chart({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) {
  return (
    <div className="card p-5">
      <h3 className="mb-4 font-bold text-navy-900">{title}</h3>
      {empty ? <div className="grid h-56 place-items-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">لا توجد بيانات في هذه الفترة</div>
        : <div dir="ltr" className="h-56"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>}
    </div>
  )
}
````

### الملف 34 من 48: `src/pages/Products.tsx`

````tsx
import { useMemo, useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, setDoc } from 'firebase/firestore'
import { Plus, Pencil, Trash2, ImageIcon, AlertTriangle } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, imageToDataUrl, scol, sdoc, useCol } from '../lib/db'
import { WRITE_PRODUCTS } from '../lib/perms'
import { stockAlerts } from '../lib/calc'
import { formatMoney, formatNum } from '../lib/format'
import type { Product, WithId } from '../lib/types'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Table, useToast } from '../components/ui'

const UNITS = ['قطعة', 'كغ', 'غ', 'لتر', 'علبة', 'كرتون', 'كيس', 'متر']
const blank = (): Omit<Product, 'createdAt'> => ({ name: '', sku: '', barcode: '', category: '', unit: 'قطعة', buy: 0, sell: 0, qty: 0, min: 0, expiry: '', image: '' })

export default function Products() {
  const { store, role, plan, user, member } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Product>('products')
  const canWrite = !!role && WRITE_PRODUCTS.includes(role)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [stock, setStock] = useState<'' | 'low' | 'out' | 'ok'>('')
  const [minP, setMinP] = useState(0)
  const [maxP, setMaxP] = useState(0)
  const [edit, setEdit] = useState<{ id?: string; f: ReturnType<typeof blank> } | null>(null)
  const [del, setDel] = useState<WithId<Product> | null>(null)
  const [busy, setBusy] = useState(false)

  const cats = useMemo(() => [...new Set(data.map((p) => p.category).filter(Boolean))] as string[], [data])
  const alerts = stockAlerts(data)
  const rows = data.filter((p) => {
    const t = q.trim().toLowerCase()
    if (t && ![p.name, p.sku, p.barcode].some((x) => x?.toLowerCase().includes(t))) return false
    if (cat && p.category !== cat) return false
    if (stock === 'out' && p.qty > 0) return false
    if (stock === 'low' && !(p.qty > 0 && p.qty <= p.min)) return false
    if (stock === 'ok' && p.qty <= p.min) return false
    if (minP && p.sell < minP) return false
    if (maxP && p.sell > maxP) return false
    return true
  })

  if (!store) return null
  if (loading) return <Spinner />
  const limit = plan.maxProducts
  const reached = limit >= 0 && data.length >= limit

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!edit || !store || !user) return
    const f = edit.f
    if (!f.name.trim()) return toast('اسم المنتج مطلوب', false)
    if (f.buy < 0 || f.sell < 0 || f.qty < 0 || f.min < 0) return toast('القيم لا يمكن أن تكون سالبة', false)
    if (f.sku && data.some((p) => p.sku === f.sku && p.id !== edit.id)) return toast('رمز SKU مستخدم لمنتج آخر', false)
    if (!edit.id && reached) return toast(`وصلت للحد الأقصى لباقتك (${limit} منتج). رقِّ الباقة للمزيد.`, false)
    setBusy(true)
    try {
      const clean = Object.fromEntries(Object.entries({ ...f, name: f.name.trim() }).filter(([, v]) => v !== '' && v !== undefined))
      if (edit.id) {
        const old = data.find((p) => p.id === edit.id)!
        await setDoc(sdoc(store.id, 'products', edit.id), { ...clean, createdAt: old.createdAt, ...(old.demo ? { demo: true } : {}) })
        audit(store.id, member?.name ?? user.uid, 'تعديل', 'منتج', f.name)
      } else {
        await addDoc(scol(store.id, 'products'), { ...clean, createdAt: Date.now() })
        audit(store.id, member?.name ?? user.uid, 'إضافة', 'منتج', f.name)
      }
      toast('تم حفظ المنتج'); setEdit(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store || !user) return
    try {
      await deleteDoc(sdoc(store.id, 'products', del.id))
      audit(store.id, member?.name ?? user.uid, 'حذف', 'منتج', del.name)
      toast('تم حذف المنتج')
    } catch (err) { toast((err as Error).message, false) }
    setDel(null)
  }

  async function pickImage(file?: File) {
    if (!file || !edit) return
    try { setEdit({ ...edit, f: { ...edit.f, image: await imageToDataUrl(file) } }) } catch { toast('تعذر قراءة الصورة', false) }
  }

  const set = <K extends keyof ReturnType<typeof blank>>(k: K, v: ReturnType<typeof blank>[K]) => edit && setEdit({ ...edit, f: { ...edit.f, [k]: v } })
  const stockValue = data.reduce((a, p) => a + Math.max(0, p.qty) * p.buy, 0)

  return (
    <div>
      <PageHead title="المنتجات والمخزون" sub={`${data.length} منتج · قيمة المخزون ${formatMoney(stockValue, store.currency)}${limit >= 0 ? ` · الحد ${limit}` : ''}`}>
        {canWrite && <button className="btn-brand" onClick={() => setEdit({ f: blank() })}><Plus size={18} /> منتج جديد</button>}
      </PageHead>

      {(alerts.out.length > 0 || alerts.low.length > 0 || alerts.expiring.length > 0) && (
        <div className="mb-4 flex flex-wrap gap-2">
          {alerts.out.length > 0 && <button onClick={() => setStock('out')}><Badge tone="red"><AlertTriangle className="me-1 inline" size={12} />نفد: {alerts.out.length}</Badge></button>}
          {alerts.low.length > 0 && <button onClick={() => setStock('low')}><Badge tone="amber">قارب على النفاد: {alerts.low.length}</Badge></button>}
          {alerts.expiring.length > 0 && <Badge tone="amber">صلاحية قريبة/منتهية: {alerts.expiring.length}</Badge>}
        </div>
      )}

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><SearchBox value={q} onChange={setQ} placeholder="بحث بالاسم أو SKU أو الباركود" /></div>
        <select className="input" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">كل التصنيفات</option>{cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={stock} onChange={(e) => setStock(e.target.value as typeof stock)}>
          <option value="">كل الكميات</option><option value="ok">متوفر</option><option value="low">قارب على النفاد</option><option value="out">نفد</option>
        </select>
        <div className="flex gap-2">
          <NumInput value={minP} onChange={setMinP} placeholder="سعر من" /><NumInput value={maxP} onChange={setMaxP} placeholder="إلى" />
        </div>
      </div>

      {rows.length === 0 ? <div className="card"><Empty text={data.length ? 'لا نتائج مطابقة' : 'لم تضف أي منتج بعد'} /></div> : (
        <Table head={['المنتج', 'التصنيف', 'سعر الشراء', 'سعر البيع', 'الكمية', 'الحالة', '']}>
          {rows.map((p) => {
            const st = p.qty <= 0 ? <Badge tone="red">نفد</Badge> : p.qty <= p.min ? <Badge tone="amber">منخفض</Badge> : <Badge tone="green">متوفر</Badge>
            const exp = p.expiry && new Date(p.expiry).getTime() < Date.now()
            return (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {p.image ? <img src={p.image} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-400"><ImageIcon size={18} /></div>}
                    <div>
                      <div className="font-bold text-navy-900">{p.name} {p.demo && <Badge>تجريبي</Badge>}</div>
                      <div className="text-xs text-slate-500" dir="ltr">{[p.sku, p.barcode].filter(Boolean).join(' · ')}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{p.category || '—'}</td>
                <td className="px-4 py-3">{formatNum(p.buy)}</td>
                <td className="px-4 py-3 font-bold">{formatNum(p.sell)}</td>
                <td className="px-4 py-3">{formatNum(p.qty)} {p.unit}</td>
                <td className="px-4 py-3">{st} {exp && <Badge tone="red">منتهي</Badge>}</td>
                <td className="whitespace-nowrap px-4 py-3 text-end">
                  {canWrite && (
                    <>
                      <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: p.id, f: { ...blank(), ...p } })}><Pencil size={17} /></button>
                      <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(p)}><Trash2 size={17} /></button>
                    </>
                  )}
                </td>
              </tr>
            )
          })}
        </Table>
      )}

      {edit && (
        <Modal title={edit.id ? 'تعديل منتج' : 'منتج جديد'} onClose={() => setEdit(null)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="اسم المنتج *"><input className="input" required value={edit.f.name} onChange={(e) => set('name', e.target.value)} /></Field></div>
            <Field label="رمز المنتج SKU"><input dir="ltr" className="input text-start" value={edit.f.sku} onChange={(e) => set('sku', e.target.value)} /></Field>
            <Field label="الباركود"><input dir="ltr" className="input text-start" value={edit.f.barcode} onChange={(e) => set('barcode', e.target.value)} /></Field>
            <Field label="التصنيف"><input className="input" list="cats" value={edit.f.category} onChange={(e) => set('category', e.target.value)} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="وحدة القياس"><select className="input" value={edit.f.unit} onChange={(e) => set('unit', e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
            <Field label="سعر الشراء"><NumInput value={edit.f.buy} onChange={(v) => set('buy', v)} /></Field>
            <Field label="سعر البيع"><NumInput value={edit.f.sell} onChange={(v) => set('sell', v)} /></Field>
            <Field label="الكمية المتوفرة"><NumInput value={edit.f.qty} onChange={(v) => set('qty', v)} /></Field>
            <Field label="الحد الأدنى للمخزون"><NumInput value={edit.f.min} onChange={(v) => set('min', v)} /></Field>
            <Field label="تاريخ انتهاء الصلاحية (اختياري)"><input type="date" dir="ltr" className="input text-start" value={edit.f.expiry} onChange={(e) => set('expiry', e.target.value)} /></Field>
            <Field label="صورة المنتج">
              <div className="flex items-center gap-3">
                {edit.f.image && <img src={edit.f.image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                <input type="file" accept="image/*" className="text-sm" onChange={(e) => pickImage(e.target.files?.[0])} />
              </div>
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button>
              <button className="btn-brand" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>
            </div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف المنتج «${del.name}» نهائياً؟`} onYes={remove} onNo={() => setDel(null)} />}
    </div>
  )
}
````

### الملف 35 من 48: `src/pages/Sales.tsx`

````tsx
import { useMemo, useState } from 'react'
import { Minus, Plus, ShoppingCart, Trash2, Zap, List } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { createSale } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatMoney, formatNum } from '../lib/format'
import type { Party, Product, Sale, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Badge, Empty, Field, NumInput, PageHead, SearchBox, Spinner, Tabs, useToast } from '../components/ui'

interface Line { productId: string; qty: number; price: number }

export default function Sales() {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const { data: products, loading } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<Line[]>([])
  const [discount, setDiscount] = useState(0)
  const [method, setMethod] = useState<'cash' | 'credit' | 'partial'>('cash')
  const [paid, setPaid] = useState(0)
  const [customerId, setCustomerId] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)
  const [mode, setMode] = useState<'pos' | 'list'>('pos')
  const [tab, setTab] = useState(false)

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const subtotal = r2(cart.reduce((a, l) => a + l.qty * l.price, 0))
  const disc = Math.min(Math.max(0, discount), subtotal)
  const total = r2(subtotal - disc)
  const payNow = method === 'cash' ? total : method === 'credit' ? 0 : paid
  const remaining = r2(total - payNow)

  if (!store || !user) return null
  if (loading) return <Spinner />

  const shown = products.filter((p) => {
    const t = q.trim().toLowerCase()
    return !t || [p.name, p.sku, p.barcode].some((x) => x?.toLowerCase() === t || x?.toLowerCase().includes(t))
  })

  function add(p: WithId<Product>) {
    if (p.qty <= 0) return toast('هذا المنتج نفد من المخزون', false)
    setCart((c) => {
      const ex = c.find((l) => l.productId === p.id)
      if (ex) {
        if (ex.qty + 1 > p.qty) { toast(`المتوفر ${p.qty} فقط`, false); return c }
        return c.map((l) => (l.productId === p.id ? { ...l, qty: l.qty + 1 } : l))
      }
      return [...c, { productId: p.id, qty: 1, price: p.sell }]
    })
  }
  const upd = (id: string, patch: Partial<Line>) => setCart((c) => c.map((l) => (l.productId === id ? { ...l, ...patch } : l)))

  // قارئ الباركود: Enter على حقل البحث يضيف المنتج المطابق تماماً
  function onEnter() {
    const t = q.trim().toLowerCase()
    const hit = products.find((p) => p.barcode?.toLowerCase() === t || p.sku?.toLowerCase() === t)
    if (hit) { add(hit); setQ('') }
  }

  async function checkout() {
    if (!store || !user) return
    setBusy(true)
    try {
      const cust = customers.find((c) => c.id === customerId)
      const sale = await createSale(store.id, member?.name ?? user.uid, {
        items: cart, discount: disc, method, paid: payNow,
        customer: cust ? { id: cust.id, name: cust.name } : undefined,
      })
      audit(store.id, member?.name ?? user.uid, 'بيع', 'فاتورة', `S-${sale.number} • ${sale.total}`)
      setInvoice({ type: 'sale', doc: sale as WithId<Sale> })
      setCart([]); setDiscount(0); setPaid(0); setMethod('cash'); setCustomerId('')
      toast('تمت عملية البيع وتحديث المخزون')
    } catch (e) { toast((e as Error).message, false) } finally { setBusy(false) }
  }

  const cartPanel = (
    <div className="card flex flex-col p-4 lg:sticky lg:top-24">
      <h3 className="mb-3 flex items-center gap-2 font-extrabold text-navy-900"><ShoppingCart size={18} /> السلة</h3>
      {cart.length === 0 ? <Empty text="اختر منتجات لإضافتها" /> : (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {cart.map((l) => {
            const p = byId.get(l.productId)
            return (
              <div key={l.productId} className="rounded-xl border border-slate-100 p-2.5">
                <div className="flex items-center justify-between text-sm font-bold"><span>{p?.name}</span>
                  <button aria-label="حذف" onClick={() => setCart((c) => c.filter((x) => x.productId !== l.productId))} className="text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button></div>
                <div className="mt-2 flex items-center gap-2">
                  <button className="rounded-lg border p-1" onClick={() => upd(l.productId, { qty: Math.max(1, l.qty - 1) })}><Minus size={14} /></button>
                  <input dir="ltr" type="number" min={0} step="any" className="input !w-16 !px-2 !py-1 text-center" value={l.qty} onChange={(e) => upd(l.productId, { qty: Number(e.target.value) })} />
                  <button className="rounded-lg border p-1" onClick={() => upd(l.productId, { qty: Math.min(p?.qty ?? 0, l.qty + 1) })}><Plus size={14} /></button>
                  <span className="text-xs text-slate-400">×</span>
                  <input dir="ltr" type="number" min={0} step="any" className="input !w-20 !px-2 !py-1 text-center" value={l.price} onChange={(e) => upd(l.productId, { price: Number(e.target.value) })} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
        <Field label="الخصم"><NumInput value={discount} onChange={setDiscount} /></Field>
        <Field label="طريقة الدفع">
          <Tabs value={method} onChange={setMethod} items={[['cash', 'نقداً'], ['credit', 'بالدين'], ['partial', 'جزئي']]} />
        </Field>
        {method === 'partial' && <Field label="المبلغ المدفوع الآن"><NumInput value={paid} onChange={setPaid} /></Field>}
        {method !== 'cash' && (
          <Field label="الزبون *">
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">— اختر الزبون —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        {method === 'cash' && customers.length > 0 && (
          <Field label="الزبون (اختياري)">
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">زبون نقدي</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <div className="flex justify-between"><span>المجموع</span><b>{formatMoney(subtotal, store.currency)}</b></div>
          {disc > 0 && <div className="flex justify-between text-slate-500"><span>الخصم</span><span>- {formatMoney(disc, store.currency)}</span></div>}
          <div className="flex justify-between text-lg font-extrabold text-navy-900"><span>الإجمالي</span><span>{formatMoney(total, store.currency)}</span></div>
          {remaining > 0 && <div className="flex justify-between text-rose-600"><span>المتبقي دين</span><b>{formatMoney(remaining, store.currency)}</b></div>}
        </div>
        <button className="btn-brand w-full !py-3 text-base" disabled={busy || cart.length === 0} onClick={checkout}>{busy ? 'جارٍ التنفيذ…' : 'إتمام البيع'}</button>
      </div>
    </div>
  )

  return (
    <div>
      <PageHead title="المبيعات ونقطة البيع" sub="بيع عدة منتجات في عملية واحدة — يُحدَّث المخزون والصندوق تلقائياً">
        <Tabs value={mode} onChange={setMode} items={[['pos', 'نقطة البيع'], ['list', 'سجل المبيعات']]} />
      </PageHead>

      {mode === 'list' ? <SalesList onOpen={(s) => setInvoice({ type: 'sale', doc: s })} /> : (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div>
            <div className="mb-3 flex gap-2">
              <div className="flex-1" onKeyDown={(e) => e.key === 'Enter' && onEnter()}><SearchBox value={q} onChange={setQ} placeholder="ابحث أو امسح الباركود ثم Enter" /></div>
              <button className="btn-ghost lg:hidden" onClick={() => setTab(!tab)}>{tab ? <List size={17} /> : <Zap size={17} />}السلة ({cart.length})</button>
            </div>
            <div className={`${tab ? 'hidden' : 'grid'} grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 lg:!grid`}>
              {shown.length === 0 && <div className="card col-span-full"><Empty text={products.length ? 'لا نتائج' : 'أضف منتجات أولاً من صفحة المنتجات'} /></div>}
              {shown.map((p) => (
                <button key={p.id} onClick={() => add(p)} disabled={p.qty <= 0}
                  className="card flex flex-col items-start gap-1 p-3 text-start transition hover:border-brand-500 hover:shadow disabled:opacity-50">
                  {p.image && <img src={p.image} alt="" className="mb-1 h-16 w-full rounded-lg object-cover" />}
                  <span className="line-clamp-2 text-sm font-bold text-navy-900">{p.name}</span>
                  <span className="font-extrabold text-brand-600">{formatMoney(p.sell, store.currency)}</span>
                  <span className="text-xs text-slate-500">{p.qty <= 0 ? <Badge tone="red">نفد</Badge> : `المتوفر ${formatNum(p.qty)} ${p.unit}`}</span>
                </button>
              ))}
            </div>
            {tab && <div className="lg:hidden">{cartPanel}</div>}
          </div>
          <div className="hidden lg:block">{cartPanel}</div>
        </div>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}

function SalesList({ onOpen }: { onOpen: (s: WithId<Sale>) => void }) {
  const { store } = useAuth()
  const { data } = useCol<Sale>('sales')
  if (!store) return null
  return data.length === 0 ? <div className="card"><Empty text="لا توجد مبيعات بعد" /></div> : (
    <div className="card divide-y divide-slate-100">
      {data.slice(0, 50).map((s) => (
        <button key={s.id} onClick={() => onOpen(s)} className="flex w-full items-center justify-between p-3 text-start hover:bg-slate-50">
          <div><div className="font-bold" dir="ltr">S-{String(s.number).padStart(4, '0')}</div><div className="text-xs text-slate-500">{s.customerName ?? 'زبون نقدي'} · {new Date(s.createdAt).toLocaleString('ar-MR-u-nu-latn')}</div></div>
          <div className="text-end font-extrabold text-navy-900">{formatMoney(s.total, store.currency)}{s.remaining > 0 && <div className="text-xs font-bold text-rose-600">دين {formatMoney(s.remaining, store.currency)}</div>}</div>
        </button>
      ))}
    </div>
  )
}
````

### الملف 36 من 48: `src/pages/Purchases.tsx`

````tsx
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { createPurchase } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Party, Product, Purchase, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Empty, Field, Modal, NumInput, PageHead, Spinner, Table, useToast } from '../components/ui'

interface Line { productId: string; qty: number; price: number }

export default function Purchases() {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Purchase>('purchases')
  const { data: products } = useCol<Product>('products')
  const { data: suppliers } = useCol<Party>('suppliers')
  const [open, setOpen] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [lines, setLines] = useState<Line[]>([{ productId: '', qty: 1, price: 0 }])
  const [paid, setPaid] = useState(0)
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const total = r2(lines.reduce((a, l) => a + l.qty * l.price, 0))
  const upd = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...p } : l)))

  async function submit() {
    if (!store || !user) return
    const sup = suppliers.find((s) => s.id === supplierId)
    if (!sup) return toast('اختر المورد', false)
    const valid = lines.filter((l) => l.productId)
    if (!valid.length) return toast('أضف منتجاً واحداً على الأقل', false)
    setBusy(true)
    try {
      const p = await createPurchase(store.id, member?.name ?? user.uid, { supplier: { id: sup.id, name: sup.name }, items: valid, paid })
      audit(store.id, member?.name ?? user.uid, 'شراء', 'فاتورة', `P-${p.number} • ${p.total}`)
      toast('تم تسجيل الشراء وتحديث المخزون')
      setOpen(false); setLines([{ productId: '', qty: 1, price: 0 }]); setPaid(0); setSupplierId('')
      setInvoice({ type: 'purchase', doc: p as WithId<Purchase> })
    } catch (e) { toast((e as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="المشتريات" sub="تسجيل مشتريات الموردين — يُحدَّث المخزون وتكلفة المنتج تلقائياً">
        <button className="btn-brand" onClick={() => setOpen(true)}><Plus size={18} /> عملية شراء جديدة</button>
      </PageHead>

      {data.length === 0 ? <div className="card"><Empty text="لا توجد مشتريات بعد" /></div> : (
        <Table head={['الفاتورة', 'المورد', 'التاريخ', 'الإجمالي', 'المدفوع', 'المتبقي']}>
          {data.map((p) => (
            <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setInvoice({ type: 'purchase', doc: p })}>
              <td className="px-4 py-3 font-bold" dir="ltr">P-{String(p.number).padStart(4, '0')}</td>
              <td className="px-4 py-3">{p.supplierName}</td>
              <td className="px-4 py-3">{formatDateTime(p.createdAt)}</td>
              <td className="px-4 py-3 font-bold">{formatMoney(p.total, cur)}</td>
              <td className="px-4 py-3">{formatMoney(p.paid, cur)}</td>
              <td className={`px-4 py-3 ${p.remaining > 0 ? 'font-bold text-rose-600' : ''}`}>{formatMoney(p.remaining, cur)}</td>
            </tr>
          ))}
        </Table>
      )}

      {open && (
        <Modal title="عملية شراء جديدة" onClose={() => setOpen(false)} wide>
          <div className="space-y-4">
            <Field label="المورد *">
              <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">— اختر المورد —</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {suppliers.length === 0 && <p className="mt-1 text-xs text-amber-700">أضف مورداً أولاً من صفحة الموردين.</p>}
            </Field>
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_80px_100px_auto] items-end gap-2">
                  <Field label={i === 0 ? 'المنتج' : ''}>
                    <select className="input" value={l.productId} onChange={(e) => { const p = products.find((x) => x.id === e.target.value); upd(i, { productId: e.target.value, price: p?.buy ?? 0 }) }}>
                      <option value="">— اختر —</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </Field>
                  <Field label={i === 0 ? 'الكمية' : ''}><NumInput value={l.qty} onChange={(v) => upd(i, { qty: v })} /></Field>
                  <Field label={i === 0 ? 'سعر الشراء' : ''}><NumInput value={l.price} onChange={(v) => upd(i, { price: v })} /></Field>
                  <button aria-label="حذف" className="mb-2 p-2 text-slate-400 hover:text-rose-600" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, k) => k !== i) : ls))}><Trash2 size={17} /></button>
                </div>
              ))}
              <button className="btn-ghost" onClick={() => setLines([...lines, { productId: '', qty: 1, price: 0 }])}><Plus size={16} /> إضافة منتج</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 text-sm">الإجمالي<div className="text-lg font-extrabold text-navy-900">{formatMoney(total, cur)}</div></div>
              <Field label="المبلغ المدفوع"><NumInput value={paid} onChange={setPaid} /></Field>
              <div className="rounded-xl bg-slate-50 p-3 text-sm">المتبقي (دين للمورد)<div className="text-lg font-extrabold text-rose-600">{formatMoney(Math.max(0, r2(total - paid)), cur)}</div></div>
            </div>
            <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setOpen(false)}>إلغاء</button><button className="btn-brand" disabled={busy} onClick={submit}>{busy ? 'جارٍ الحفظ…' : 'حفظ الشراء'}</button></div>
          </div>
        </Modal>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}
````

### الملف 37 من 48: `src/pages/Parties.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { addDoc, deleteDoc, updateDoc } from 'firebase/firestore'
import { Plus, Pencil, Trash2, FileText, HandCoins, PlusCircle, Printer } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, scol, sdoc, useCol } from '../lib/db'
import { recordPayment } from '../lib/ops'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Party, Payment, Purchase, ReturnDoc, Sale, WithId } from '../lib/types'
import Invoice, { type InvoiceDoc } from '../components/Invoice'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Stat, Table, useToast } from '../components/ui'

type Kind = 'customer' | 'supplier'
const T = {
  customer: { title: 'الزبائن والديون', one: 'زبون', col: 'customers', debtLabel: 'دين الزبون', totalLabel: 'إجمالي مشترياته' },
  supplier: { title: 'الموردون', one: 'مورد', col: 'suppliers', debtLabel: 'مستحق للمورد', totalLabel: 'إجمالي المشتريات منه' },
} as const

interface Row { at: number; label: string; debit: number; credit: number; open?: () => void }

export default function Parties({ kind }: { kind: Kind }) {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const t = T[kind]
  const { data, loading } = useCol<Party>(t.col)
  const { data: sales } = useCol<Sale>('sales', kind === 'customer')
  const { data: purchases } = useCol<Purchase>('purchases', kind === 'supplier')
  const { data: payments } = useCol<Payment>('payments')
  const { data: returns } = useCol<ReturnDoc>('returns', kind === 'customer')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<{ id?: string; f: { name: string; phone: string; address: string; notes: string; products: string } } | null>(null)
  const [del, setDel] = useState<WithId<Party> | null>(null)
  const [view, setView] = useState<string | null>(null)
  const [pay, setPay] = useState<{ party: WithId<Party>; type: 'payment' | 'debt' } | null>(null)
  const [amount, setAmount] = useState(0)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const rows = data.filter((p) => !q.trim() || [p.name, p.phone].some((x) => x?.includes(q.trim())))
  const totalDebt = data.reduce((a, p) => a + p.debt, 0)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!edit || !store) return
    if (!edit.f.name.trim()) return toast('الاسم مطلوب', false)
    setBusy(true)
    try {
      const f = Object.fromEntries(Object.entries(edit.f).filter(([, v]) => v !== ''))
      if (edit.id) await updateDoc(sdoc(store.id, t.col, edit.id), { ...f, name: edit.f.name.trim(), ...(edit.f.phone ? {} : { phone: '' }) })
      else await addDoc(scol(store.id, t.col), { ...f, name: edit.f.name.trim(), debt: 0, createdAt: Date.now() })
      audit(store.id, who, edit.id ? 'تعديل' : 'إضافة', t.one, edit.f.name)
      toast('تم الحفظ'); setEdit(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store) return
    if (Math.abs(del.debt) > 0.001) { toast('لا يمكن الحذف: يوجد رصيد غير مسدَّد', false); return setDel(null) }
    try { await deleteDoc(sdoc(store.id, t.col, del.id)); audit(store.id, who, 'حذف', t.one, del.name); toast('تم الحذف') } catch (err) { toast((err as Error).message, false) }
    setDel(null)
  }

  async function submitPay(e: FormEvent) {
    e.preventDefault()
    if (!pay || !store) return
    setBusy(true)
    try {
      const p = await recordPayment(store.id, who, { kind, partyId: pay.party.id, type: pay.type, amount, note: note || undefined })
      audit(store.id, who, pay.type === 'payment' ? 'تسديد' : 'تسجيل دين', t.one, `${pay.party.name} • ${amount}`)
      toast('تم تسجيل العملية'); setPay(null); setAmount(0); setNote('')
      setInvoice({ type: 'payment', doc: p as WithId<Payment> })
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  const statement = (id: string): Row[] => {
    const r: Row[] = []
    if (kind === 'customer') {
      sales.filter((s) => s.customerId === id).forEach((s) => r.push({
        at: s.createdAt, label: `فاتورة بيع S-${String(s.number).padStart(4, '0')} (إجمالي ${formatMoney(s.total, cur)}، مدفوع ${formatMoney(s.paid, cur)})`,
        debit: s.remaining, credit: 0, open: () => setInvoice({ type: 'sale', doc: s }),
      }))
      returns.filter((x) => x.customerId === id && x.debtReduction > 0).forEach((x) => r.push({ at: x.createdAt, label: `مرتجع فاتورة S-${String(x.saleNumber).padStart(4, '0')}`, debit: 0, credit: x.debtReduction }))
    } else {
      purchases.filter((p) => p.supplierId === id).forEach((p) => r.push({
        at: p.createdAt, label: `فاتورة شراء P-${String(p.number).padStart(4, '0')} (إجمالي ${formatMoney(p.total, cur)}، مدفوع ${formatMoney(p.paid, cur)})`,
        debit: p.remaining, credit: 0, open: () => setInvoice({ type: 'purchase', doc: p }),
      }))
    }
    payments.filter((p) => p.partyId === id && p.kind === kind).forEach((p) => r.push({
      at: p.createdAt, label: `${p.type === 'payment' ? 'تسديد' : 'دين جديد'}${p.note ? ' — ' + p.note : ''}`,
      debit: p.type === 'debt' ? p.amount : 0, credit: p.type === 'payment' ? p.amount : 0, open: () => setInvoice({ type: 'payment', doc: p }),
    }))
    return r.sort((a, b) => a.at - b.at)
  }

  const viewing = data.find((p) => p.id === view)
  const vRows = viewing ? statement(viewing.id) : []
  const purchasedTotal = viewing
    ? kind === 'customer' ? sales.filter((s) => s.customerId === viewing.id).reduce((a, s) => a + s.total - (s.returnedTotal ?? 0), 0)
      : purchases.filter((p) => p.supplierId === viewing.id).reduce((a, p) => a + p.total, 0)
    : 0
  const paidTotal = viewing ? payments.filter((p) => p.partyId === viewing.id && p.type === 'payment').reduce((a, p) => a + p.amount, 0) : 0

  return (
    <div>
      <PageHead title={t.title} sub={`${data.length} ${t.one} · إجمالي الأرصدة ${formatMoney(totalDebt, cur)}`}>
        <button className="btn-brand" onClick={() => setEdit({ f: { name: '', phone: '', address: '', notes: '', products: '' } })}><Plus size={18} /> {t.one} جديد</button>
      </PageHead>
      <div className="mb-4 max-w-sm"><SearchBox value={q} onChange={setQ} placeholder="بحث بالاسم أو الهاتف" /></div>

      {rows.length === 0 ? <div className="card"><Empty text={data.length ? 'لا نتائج' : `لم تضف أي ${t.one} بعد`} /></div> : (
        <Table head={['الاسم', 'الهاتف', t.debtLabel, '']}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-bold text-navy-900">{p.name} {p.demo && <Badge>تجريبي</Badge>}</td>
              <td className="px-4 py-3" dir="ltr">{p.phone || '—'}</td>
              <td className="px-4 py-3">{p.debt > 0 ? <Badge tone="red">{formatMoney(p.debt, cur)}</Badge> : <Badge tone="green">لا دين</Badge>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                <button className="btn-ghost !px-3 !py-1.5" onClick={() => setView(p.id)}><FileText size={15} /> كشف الحساب</button>
                <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: p.id, f: { name: p.name, phone: p.phone ?? '', address: p.address ?? '', notes: p.notes ?? '', products: p.products ?? '' } })}><Pencil size={17} /></button>
                <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(p)}><Trash2 size={17} /></button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      {edit && (
        <Modal title={edit.id ? `تعديل ${t.one}` : `${t.one} جديد`} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="الاسم *"><input className="input" required value={edit.f.name} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, name: e.target.value } })} /></Field>
            <Field label="رقم الهاتف"><input dir="ltr" className="input text-start" value={edit.f.phone} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, phone: e.target.value } })} /></Field>
            <Field label="العنوان"><input className="input" value={edit.f.address} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, address: e.target.value } })} /></Field>
            {kind === 'supplier' && <Field label="المنتجات التي يوفرها"><input className="input" value={edit.f.products} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, products: e.target.value } })} /></Field>}
            <Field label="ملاحظات"><textarea className="input" rows={2} value={edit.f.notes} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, notes: e.target.value } })} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف ${t.one} «${del.name}»؟`} onYes={remove} onNo={() => setDel(null)} />}

      {viewing && (
        <Modal title={`كشف حساب: ${viewing.name}`} onClose={() => setView(null)} wide>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <Stat label={t.totalLabel} value={formatMoney(purchasedTotal, cur)} />
            <Stat label="إجمالي المسدَّد" value={formatMoney(paidTotal, cur)} tone="green" />
            <Stat label="الرصيد المتبقي" value={formatMoney(viewing.debt, cur)} tone={viewing.debt > 0 ? 'red' : 'green'} />
          </div>
          <div className="mb-4 flex flex-wrap gap-2 print:hidden">
            <button className="btn-brand" onClick={() => setPay({ party: viewing, type: 'payment' })} disabled={viewing.debt <= 0}><HandCoins size={17} /> تسجيل تسديد</button>
            <button className="btn-ghost" onClick={() => setPay({ party: viewing, type: 'debt' })}><PlusCircle size={17} /> تسجيل دين جديد</button>
            <button className="btn-ghost" onClick={() => window.print()}><Printer size={17} /> طباعة</button>
          </div>
          {vRows.length === 0 ? <Empty text="لا معاملات بعد" /> : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-slate-50 text-slate-600"><tr><th className="p-2 text-start">التاريخ</th><th className="p-2 text-start">البيان</th><th className="p-2 text-start">عليه</th><th className="p-2 text-start">له/مسدَّد</th><th className="p-2 text-start">الرصيد</th></tr></thead>
                <tbody>
                  {(() => {
                    let bal = 0
                    return vRows.map((r, i) => {
                      bal = Math.round((bal + r.debit - r.credit) * 100) / 100
                      return (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="whitespace-nowrap p-2">{formatDateTime(r.at)}</td>
                          <td className="p-2">{r.open ? <button className="text-start text-navy-700 underline-offset-2 hover:underline" onClick={r.open}>{r.label}</button> : r.label}</td>
                          <td className="p-2 text-rose-600">{r.debit ? formatMoney(r.debit, cur) : ''}</td>
                          <td className="p-2 text-brand-600">{r.credit ? formatMoney(r.credit, cur) : ''}</td>
                          <td className="p-2 font-bold">{formatMoney(bal, cur)}</td>
                        </tr>
                      )
                    })
                  })()}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      {pay && (
        <Modal title={pay.type === 'payment' ? `تسجيل تسديد — ${pay.party.name}` : `تسجيل دين جديد — ${pay.party.name}`} onClose={() => setPay(null)}>
          <form onSubmit={submitPay} className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">الرصيد الحالي: <b>{formatMoney(pay.party.debt, cur)}</b></div>
            <Field label="المبلغ" hint={pay.type === 'payment' ? 'اكتب كامل الرصيد للتسديد الكامل' : undefined}><NumInput value={amount} onChange={setAmount} /></Field>
            {pay.type === 'payment' && <button type="button" className="text-sm font-bold text-navy-700" onClick={() => setAmount(pay.party.debt)}>تسديد كامل ({formatMoney(pay.party.debt, cur)})</button>}
            <Field label="ملاحظة"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setPay(null)}>إلغاء</button><button className="btn-brand" disabled={busy || amount <= 0}>تأكيد</button></div>
          </form>
        </Modal>
      )}
      {invoice && <Invoice inv={invoice} onClose={() => setInvoice(null)} />}
    </div>
  )
}
````

### الملف 38 من 48: `src/pages/Expenses.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { Plus, Pencil, Trash2, Paperclip } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, imageToDataUrl, useCol } from '../lib/db'
import { removeExpense, saveExpense } from '../lib/ops'
import { EXPENSE_CATEGORIES } from '../lib/perms'
import { ymd } from '../lib/calc'
import { formatDate, formatMoney } from '../lib/format'
import type { Expense, WithId } from '../lib/types'
import { Badge, Confirm, Empty, Field, Modal, NumInput, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

const blank = () => ({ category: EXPENSE_CATEGORIES[0], amount: 0, description: '', date: ymd(Date.now()), receipt: '' })

export default function Expenses() {
  const { store, user, member } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Expense>('expenses')
  const [edit, setEdit] = useState<{ id?: string; createdAt?: number; f: ReturnType<typeof blank> } | null>(null)
  const [del, setDel] = useState<WithId<Expense> | null>(null)
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [img, setImg] = useState<string | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const rows = data.filter((e) => !filter || e.category === filter).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  const month = ymd(Date.now()).slice(0, 7)
  const monthTotal = data.filter((e) => e.date.startsWith(month)).reduce((a, e) => a + e.amount, 0)
  const total = rows.reduce((a, e) => a + e.amount, 0)

  async function save(ev: FormEvent) {
    ev.preventDefault()
    if (!edit || !store) return
    if (!(edit.f.amount > 0)) return toast('أدخل مبلغاً صحيحاً', false)
    setBusy(true)
    try {
      const f = edit.f
      const e: Expense = { category: f.category, amount: f.amount, date: f.date, createdAt: edit.createdAt ?? Date.now(), ...(f.description ? { description: f.description } : {}), ...(f.receipt ? { receipt: f.receipt } : {}) }
      await saveExpense(store.id, who, e, edit.id)
      audit(store.id, who, edit.id ? 'تعديل' : 'إضافة', 'مصروف', `${f.category} • ${f.amount}`)
      toast('تم حفظ المصروف'); setEdit(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  async function remove() {
    if (!del || !store) return
    try { await removeExpense(store.id, del.id); audit(store.id, who, 'حذف', 'مصروف', `${del.category} • ${del.amount}`); toast('تم الحذف') } catch (err) { toast((err as Error).message, false) }
    setDel(null)
  }

  return (
    <div>
      <PageHead title="المصاريف" sub="تُخصم المصاريف من الصندوق تلقائياً وتدخل في حساب صافي الربح">
        <button className="btn-brand" onClick={() => setEdit({ f: blank() })}><Plus size={18} /> مصروف جديد</button>
      </PageHead>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="مصاريف هذا الشهر" value={formatMoney(monthTotal, cur)} tone="amber" />
        <Stat label={filter ? `إجمالي «${filter}»` : 'إجمالي كل المصاريف'} value={formatMoney(total, cur)} />
        <div className="card p-4"><label className="label">تصفية بالتصنيف</label>
          <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">كل التصنيفات</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
      </div>

      {rows.length === 0 ? <div className="card"><Empty text="لا توجد مصاريف" /></div> : (
        <Table head={['التاريخ', 'التصنيف', 'الوصف', 'المبلغ', '']}>
          {rows.map((e) => (
            <tr key={e.id}>
              <td className="px-4 py-3">{formatDate(e.date)}</td>
              <td className="px-4 py-3"><Badge tone="blue">{e.category}</Badge> {e.demo && <Badge>تجريبي</Badge>}</td>
              <td className="px-4 py-3">{e.description || '—'} {e.receipt && <button aria-label="الإيصال" className="text-navy-700" onClick={() => setImg(e.receipt!)}><Paperclip size={14} className="inline" /></button>}</td>
              <td className="px-4 py-3 font-bold text-rose-600">{formatMoney(e.amount, cur)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                <button aria-label="تعديل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => setEdit({ id: e.id, createdAt: e.createdAt, f: { category: e.category, amount: e.amount, description: e.description ?? '', date: e.date, receipt: e.receipt ?? '' } })}><Pencil size={17} /></button>
                <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(e)}><Trash2 size={17} /></button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      {edit && (
        <Modal title={edit.id ? 'تعديل مصروف' : 'مصروف جديد'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="التصنيف"><select className="input" value={edit.f.category} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, category: e.target.value } })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="القيمة"><NumInput value={edit.f.amount} onChange={(v) => setEdit({ ...edit, f: { ...edit.f, amount: v } })} /></Field>
            <Field label="التاريخ"><input type="date" dir="ltr" className="input text-start" required value={edit.f.date} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, date: e.target.value } })} /></Field>
            <Field label="الوصف"><input className="input" value={edit.f.description} onChange={(e) => setEdit({ ...edit, f: { ...edit.f, description: e.target.value } })} /></Field>
            <Field label="صورة الإيصال (اختياري)">
              <input type="file" accept="image/*" className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEdit({ ...edit, f: { ...edit.f, receipt: await imageToDataUrl(f, 900, 0.6) } }) }} />
              {edit.f.receipt && <img src={edit.f.receipt} alt="" className="mt-2 h-20 rounded-lg" />}
            </Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text="حذف هذا المصروف؟ سيُحذف قيده من الصندوق أيضاً." onYes={remove} onNo={() => setDel(null)} />}
      {img && <Modal title="صورة الإيصال" onClose={() => setImg(null)}><img src={img} alt="" className="mx-auto max-h-[70vh] rounded-lg" /></Modal>}
    </div>
  )
}
````

### الملف 39 من 48: `src/pages/Cash.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { ArrowDownCircle, ArrowUpCircle, Plus } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { addCashMove } from '../lib/ops'
import { r2 } from '../lib/calc'
import { formatDateTime, formatMoney } from '../lib/format'
import type { CashMove } from '../lib/types'
import { Badge, Empty, Field, Modal, NumInput, PageHead, Spinner, Stat, Table, useToast } from '../components/ui'

const KINDS: Record<string, string> = { sale: 'مبيعات نقدية', purchase: 'مشتريات', payment: 'تسديد دين', expense: 'مصروف', return: 'مرتجع', manual: 'يدوي', opening: 'رصيد افتتاحي' }

export default function Cash() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<CashMove>('cashMoves')
  const [open, setOpen] = useState<null | 'in' | 'out' | 'opening'>(null)
  const [amount, setAmount] = useState(0)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const who = member?.name ?? user.uid
  const sum = (f: (m: CashMove) => boolean) => r2(data.filter(f).reduce((a, m) => a + m.amount, 0))
  const opening = sum((m) => m.kind === 'opening')
  const inTotal = sum((m) => m.type === 'in' && m.kind !== 'opening')
  const outTotal = sum((m) => m.type === 'out')
  const balance = r2(opening + inTotal - outTotal)
  const manage = role === 'owner' || role === 'manager'

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!open || !store) return
    if (!(amount > 0)) return toast('أدخل مبلغاً صحيحاً', false)
    if (open !== 'opening' && !reason.trim()) return toast('اذكر السبب', false)
    setBusy(true)
    try {
      await addCashMove(store.id, who, { type: open === 'out' ? 'out' : 'in', amount, reason: open === 'opening' ? 'رصيد افتتاحي' : reason.trim(), kind: open === 'opening' ? 'opening' : 'manual' })
      audit(store.id, who, 'حركة صندوق', open, `${amount} • ${reason}`)
      toast('تم تسجيل الحركة'); setOpen(null); setAmount(0); setReason('')
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="الصندوق" sub="كل حركة نقدية مسجّلة بتاريخها وسببها. المبيعات الآجلة لا تدخل الصندوق إلا عند السداد.">
        {manage && opening === 0 && <button className="btn-ghost" onClick={() => setOpen('opening')}>رصيد افتتاحي</button>}
        <button className="btn-ghost" onClick={() => setOpen('in')}><Plus size={16} /> إدخال مبلغ</button>
        <button className="btn-primary" onClick={() => setOpen('out')}><Plus size={16} /> إخراج مبلغ</button>
      </PageHead>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="الرصيد الافتتاحي" value={formatMoney(opening, cur)} />
        <Stat label="إجمالي الداخل" value={formatMoney(inTotal, cur)} tone="green" />
        <Stat label="إجمالي الخارج" value={formatMoney(outTotal, cur)} tone="red" />
        <Stat label="رصيد الصندوق الحالي" value={formatMoney(balance, cur)} tone={balance >= 0 ? 'navy' : 'red'} />
      </div>

      {data.length === 0 ? <div className="card"><Empty text="لا توجد حركات بعد" /></div> : (
        <Table head={['التاريخ', 'النوع', 'السبب', 'المبلغ', 'بواسطة']}>
          {data.map((m) => (
            <tr key={m.id}>
              <td className="whitespace-nowrap px-4 py-3">{formatDateTime(m.createdAt)}</td>
              <td className="px-4 py-3"><Badge tone="blue">{KINDS[m.kind] ?? m.kind}</Badge></td>
              <td className="px-4 py-3">{m.reason}</td>
              <td className={`whitespace-nowrap px-4 py-3 font-bold ${m.type === 'in' ? 'text-brand-600' : 'text-rose-600'}`}>
                {m.type === 'in' ? <ArrowDownCircle size={14} className="me-1 inline" /> : <ArrowUpCircle size={14} className="me-1 inline" />}
                {formatMoney(m.amount, cur)}
              </td>
              <td className="px-4 py-3 text-slate-500">{m.by}</td>
            </tr>
          ))}
        </Table>
      )}

      {open && (
        <Modal title={open === 'opening' ? 'رصيد افتتاحي' : open === 'in' ? 'إدخال مبلغ إلى الصندوق' : 'إخراج مبلغ من الصندوق'} onClose={() => setOpen(null)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="المبلغ"><NumInput value={amount} onChange={setAmount} /></Field>
            {open !== 'opening' && <Field label="السبب *"><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>حفظ</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
````

### الملف 40 من 48: `src/pages/Invoices.tsx`

````tsx
import { useMemo, useState } from 'react'
import { Undo2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { audit, useCol } from '../lib/db'
import { createReturn } from '../lib/ops'
import { formatDateTime, formatMoney } from '../lib/format'
import type { Payment, Purchase, Sale, WithId } from '../lib/types'
import Invoice, { invoiceNumber, type InvoiceDoc } from '../components/Invoice'
import { Badge, Empty, Field, Modal, NumInput, PageHead, SearchBox, Spinner, Table, Tabs, useToast } from '../components/ui'

type Filter = 'all' | 'sale' | 'purchase' | 'payment'

export default function Invoices() {
  const { store, user, member, role } = useAuth()
  const toast = useToast()
  const { data: sales, loading } = useCol<Sale>('sales')
  const { data: purchases } = useCol<Purchase>('purchases', role !== 'sales')
  const { data: payments } = useCol<Payment>('payments')
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filter>('all')
  const [view, setView] = useState<InvoiceDoc | null>(null)
  const [ret, setRet] = useState<WithId<Sale> | null>(null)
  const [qtys, setQtys] = useState<number[]>([])
  const [busy, setBusy] = useState(false)

  const all = useMemo<InvoiceDoc[]>(() => [
    ...sales.map((d) => ({ type: 'sale', doc: d }) as InvoiceDoc),
    ...purchases.map((d) => ({ type: 'purchase', doc: d }) as InvoiceDoc),
    ...payments.map((d) => ({ type: 'payment', doc: d }) as InvoiceDoc),
  ].sort((a, b) => b.doc.createdAt - a.doc.createdAt), [sales, purchases, payments])

  if (!store || !user) return null
  if (loading) return <Spinner />
  const cur = store.currency
  const canReturn = role === 'owner' || role === 'manager' || role === 'sales'

  const name = (d: InvoiceDoc) => (d.type === 'sale' ? d.doc.customerName ?? 'زبون نقدي' : d.type === 'purchase' ? d.doc.supplierName : d.doc.partyName)
  const amt = (d: InvoiceDoc) => (d.type === 'payment' ? d.doc.amount : d.doc.total)
  const rows = all.filter((d) => (f === 'all' || d.type === f) && (!q.trim() || (invoiceNumber(d) + ' ' + name(d)).toLowerCase().includes(q.trim().toLowerCase())))

  async function submitReturn() {
    if (!ret || !store || !user) return
    setBusy(true)
    try {
      const r = await createReturn(store.id, member?.name ?? user.uid, ret.id, qtys)
      audit(store.id, member?.name ?? user.uid, 'مرتجع', 'فاتورة', `S-${ret.number} • ${r.total}`)
      toast('تم تسجيل المرتجع وإعادته للمخزون'); setRet(null)
    } catch (e) { toast((e as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="الفواتير" sub="فواتير البيع والشراء وإيصالات التسديد">
        <Tabs value={f} onChange={setF} items={[['all', 'الكل'], ['sale', 'بيع'], ['purchase', 'شراء'], ['payment', 'تسديد']]} />
      </PageHead>
      <div className="mb-4 max-w-sm"><SearchBox value={q} onChange={setQ} placeholder="بحث برقم الفاتورة أو الاسم" /></div>

      {rows.length === 0 ? <div className="card"><Empty text="لا توجد فواتير" /></div> : (
        <Table head={['الرقم', 'النوع', 'الاسم', 'التاريخ', 'المبلغ', '']}>
          {rows.slice(0, 200).map((d) => (
            <tr key={d.type + d.doc.id} className="hover:bg-slate-50">
              <td className="cursor-pointer px-4 py-3 font-bold" dir="ltr" onClick={() => setView(d)}>{invoiceNumber(d)}</td>
              <td className="px-4 py-3"><Badge tone={d.type === 'sale' ? 'green' : d.type === 'purchase' ? 'blue' : 'amber'}>{d.type === 'sale' ? 'بيع' : d.type === 'purchase' ? 'شراء' : 'تسديد'}</Badge>{d.type === 'sale' && (d.doc.returnedTotal ?? 0) > 0 && <Badge tone="red">مرتجع</Badge>}</td>
              <td className="px-4 py-3">{name(d)}</td>
              <td className="px-4 py-3">{formatDateTime(d.doc.createdAt)}</td>
              <td className="px-4 py-3 font-bold">{formatMoney(amt(d), cur)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                <button className="btn-ghost !px-3 !py-1.5" onClick={() => setView(d)}>عرض</button>
                {d.type === 'sale' && canReturn && d.doc.items.some((i) => i.qty > (i.returned ?? 0)) && (
                  <button className="btn-ghost ms-1 !px-3 !py-1.5" onClick={() => { setRet(d.doc); setQtys(d.doc.items.map(() => 0)) }}><Undo2 size={14} /> مرتجع</button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      {view && <Invoice inv={view} onClose={() => setView(null)} />}
      {ret && (
        <Modal title={`مرتجع فاتورة S-${String(ret.number).padStart(4, '0')}`} onClose={() => setRet(null)}>
          <div className="space-y-3">
            {ret.items.map((i, k) => {
              const max = i.qty - (i.returned ?? 0)
              return (
                <div key={k} className="grid grid-cols-[1fr_100px] items-center gap-2">
                  <div className="text-sm"><b>{i.name}</b><div className="text-xs text-slate-500">أقصى كمية للإرجاع: {max}</div></div>
                  <NumInput value={qtys[k] ?? 0} onChange={(v) => setQtys(qtys.map((x, j) => (j === k ? Math.min(v, max) : x)))} disabled={max === 0} />
                </div>
              )
            })}
            <Field label="ملاحظة"><p className="text-xs text-slate-500">يعود المخزون تلقائياً. يُخصم قيمة المرتجع من دين الزبون أولاً، والباقي يخرج من الصندوق. الأرباح تُعدَّل تلقائياً.</p></Field>
            <div className="flex justify-end gap-2"><button className="btn-ghost" onClick={() => setRet(null)}>إلغاء</button><button className="btn-brand" disabled={busy} onClick={submitReturn}>تأكيد المرتجع</button></div>
          </div>
        </Modal>
      )}
    </div>
  )
}
````

### الملف 41 من 48: `src/pages/Reports.tsx`

````tsx
import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useCol } from '../lib/db'
import { DAY, calcProfit, netSales, r2, saleCost, startOfMonth, ymd } from '../lib/calc'
import { downloadPdf, exportXlsx } from '../lib/export'
import { formatDate, formatDateTime, formatMoney, formatNum } from '../lib/format'
import type { CashMove, Expense, Party, Product, Sale } from '../lib/types'
import { Empty, PageHead, Spinner, Stat } from '../components/ui'

type Rep = 'daily' | 'weekly' | 'monthly' | 'profit' | 'expenses' | 'stock' | 'top' | 'stale' | 'cdebt' | 'sdebt' | 'cash'
const FULL: Rep[] = ['weekly', 'monthly', 'profit', 'expenses', 'stock', 'top', 'stale', 'sdebt', 'cash']
const LABEL: Record<Rep, string> = {
  daily: 'مبيعات يومية', weekly: 'مبيعات أسبوعية', monthly: 'مبيعات شهرية', profit: 'الأرباح', expenses: 'المصاريف', stock: 'المخزون',
  top: 'الأكثر مبيعاً', stale: 'المنتجات الراكدة', cdebt: 'ديون الزبائن', sdebt: 'ديون الموردين', cash: 'حركة الصندوق',
}

export default function Reports() {
  const { store, plan } = useAuth()
  const { data: sales, loading } = useCol<Sale>('sales')
  const { data: expenses } = useCol<Expense>('expenses')
  const { data: products } = useCol<Product>('products')
  const { data: customers } = useCol<Party>('customers')
  const { data: suppliers } = useCol<Party>('suppliers')
  const { data: cash } = useCol<CashMove>('cashMoves')
  const [rep, setRep] = useState<Rep>('daily')
  const [from, setFrom] = useState(ymd(startOfMonth(Date.now())))
  const [to, setTo] = useState(ymd(Date.now()))

  const s0 = new Date(from).getTime(), s1 = new Date(to).getTime() + DAY - 1
  const S = useMemo(() => sales.filter((s) => s.createdAt >= s0 && s.createdAt <= s1), [sales, s0, s1])
  const E = useMemo(() => expenses.filter((e) => { const t = new Date(e.date).getTime(); return t >= s0 && t <= s1 }), [expenses, s0, s1])

  const table = useMemo(() => {
    const cur = store?.currency ?? 'MRU'
    const M = (n: number) => formatMoney(n, cur)
    const group = (keyOf: (t: number) => string) => {
      const m = new Map<string, { n: number; total: number; profit: number }>()
      S.forEach((s) => { const k = keyOf(s.createdAt); const r = m.get(k) ?? { n: 0, total: 0, profit: 0 }; r.n++; r.total += netSales(s); r.profit += netSales(s) - saleCost(s); m.set(k, r) })
      return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, r]) => [k, String(r.n), M(r2(r.total)), M(r2(r.profit))])
    }
    switch (rep) {
      case 'daily': return { head: ['اليوم', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'], rows: group((t) => ymd(t)) }
      case 'weekly': return { head: ['بداية الأسبوع', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'], rows: group((t) => { const d = new Date(t); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return ymd(d) }) }
      case 'monthly': return { head: ['الشهر', 'عدد الفواتير', 'صافي المبيعات', 'الربح الإجمالي'], rows: group((t) => ymd(t).slice(0, 7)) }
      case 'profit': {
        const p = calcProfit(S, E)
        const credit = r2(S.reduce((a, s) => a + s.remaining, 0))
        return { head: ['البند', 'القيمة'], rows: [
          ['إجمالي المبيعات (قبل الخصم)', M(r2(S.reduce((a, s) => a + s.subtotal, 0)))],
          ['الخصومات', M(r2(S.reduce((a, s) => a + s.discount, 0)))],
          ['المرتجعات', M(r2(S.reduce((a, s) => a + (s.returnedTotal ?? 0), 0)))],
          ['صافي المبيعات', M(p.revenue)], ['تكلفة البضائع المباعة', M(p.cost)], ['الربح الإجمالي', M(p.gross)],
          ['المصاريف التشغيلية', M(p.exp)], ['صافي الربح', M(p.net)],
          ['منها مبيعات آجلة غير محصَّلة بعد (ليست نقداً)', M(credit)],
        ] }
      }
      case 'expenses': {
        const m = new Map<string, number>(); E.forEach((e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount))
        return { head: ['التصنيف', 'الإجمالي'], rows: [...m.entries()].map(([k, v]) => [k, M(v)]).concat([['المجموع', M(r2(E.reduce((a, e) => a + e.amount, 0)))]]) }
      }
      case 'stock': return { head: ['المنتج', 'الكمية', 'سعر الشراء', 'قيمة المخزون'], rows: products.map((p) => [p.name, `${formatNum(p.qty)} ${p.unit}`, M(p.buy), M(r2(Math.max(0, p.qty) * p.buy))]) }
      case 'top': {
        const m = new Map<string, { q: number; t: number }>()
        S.forEach((s) => s.items.forEach((i) => { const q = i.qty - (i.returned ?? 0); const r = m.get(i.name) ?? { q: 0, t: 0 }; r.q += q; r.t += q * i.price; m.set(i.name, r) }))
        return { head: ['المنتج', 'الكمية المباعة', 'قيمة المبيعات'], rows: [...m.entries()].sort((a, b) => b[1].q - a[1].q).map(([k, r]) => [k, formatNum(r.q), M(r2(r.t))]) }
      }
      case 'stale': {
        const last = new Map<string, number>(); sales.forEach((s) => s.items.forEach((i) => last.set(i.productId, Math.max(last.get(i.productId) ?? 0, s.createdAt))))
        const cutoff = Date.now() - 30 * DAY
        return { head: ['المنتج', 'الكمية', 'آخر بيع', 'قيمة راكدة'], rows: products.filter((p) => p.qty > 0 && (last.get(p.id) ?? p.createdAt) < cutoff).map((p) => [p.name, formatNum(p.qty), last.get(p.id) ? formatDate(last.get(p.id)!) : 'لم يُبَع قط', M(r2(p.qty * p.buy))]) }
      }
      case 'cdebt': return { head: ['الزبون', 'الهاتف', 'الدين'], rows: customers.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt).map((c) => [c.name, c.phone ?? '—', M(c.debt)]) }
      case 'sdebt': return { head: ['المورد', 'الهاتف', 'المستحق'], rows: suppliers.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt).map((c) => [c.name, c.phone ?? '—', M(c.debt)]) }
      case 'cash': return { head: ['التاريخ', 'السبب', 'داخل', 'خارج'], rows: cash.filter((m) => m.createdAt >= s0 && m.createdAt <= s1).map((m) => [formatDateTime(m.createdAt), m.reason, m.type === 'in' ? M(m.amount) : '', m.type === 'out' ? M(m.amount) : '']) }
    }
  }, [rep, S, E, products, customers, suppliers, cash, sales, s0, s1, store?.currency])

  if (!store) return null
  if (loading) return <Spinner />
  const p = calcProfit(S, E)
  const cur = store.currency
  const locked = !plan.features.fullReports && FULL.includes(rep)
  const needsRange = !['stock', 'stale', 'cdebt', 'sdebt'].includes(rep)

  return (
    <div>
      <PageHead title="التقارير والأرباح" sub="الربح يُحسب من تكلفة البضاعة المباعة فعلياً، والمبيعات الآجلة ليست نقداً مستلماً">
        <button className="btn-ghost" disabled={locked} onClick={() => exportXlsx(`${LABEL[rep]}-${ymd(Date.now())}`, [table.head, ...table.rows])}><FileSpreadsheet size={17} /> Excel</button>
        <button className="btn-brand" disabled={locked} onClick={() => downloadPdf('report-print', `${LABEL[rep]}-${ymd(Date.now())}`)}><Download size={17} /> PDF</button>
      </PageHead>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="صافي المبيعات" value={formatMoney(p.revenue, cur)} />
        <Stat label="تكلفة البضاعة المباعة" value={formatMoney(p.cost, cur)} tone="amber" />
        <Stat label="الربح الإجمالي" value={formatMoney(p.gross, cur)} tone="green" />
        <Stat label="صافي الربح" value={formatMoney(p.net, cur)} tone={p.net >= 0 ? 'green' : 'red'} sub={`بعد مصاريف ${formatMoney(p.exp, cur)}`} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select className="input !w-auto" value={rep} onChange={(e) => setRep(e.target.value as Rep)}>
          {(Object.keys(LABEL) as Rep[]).map((k) => <option key={k} value={k}>{LABEL[k]}{!plan.features.fullReports && FULL.includes(k) ? ' 🔒' : ''}</option>)}
        </select>
        {needsRange && (
          <div className="flex items-center gap-2">
            <input type="date" dir="ltr" className="input !w-40" value={from} onChange={(e) => setFrom(e.target.value)} />—
            <input type="date" dir="ltr" className="input !w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </div>

      {locked ? (
        <div className="card p-8 text-center"><div className="mb-2 text-4xl">🔒</div><p className="font-bold text-navy-900">هذا التقرير متاح في الباقة الاحترافية وما فوق</p><p className="text-sm text-slate-500">من صفحة «الاشتراك والباقات» يمكنك طلب الترقية.</p></div>
      ) : (
        <div id="report-print" className="card overflow-x-auto bg-white p-4">
          <div className="mb-3 flex justify-between text-sm"><b className="text-navy-900">{store.name} — {LABEL[rep]}</b>{needsRange && <span className="text-slate-500">{formatDate(from)} → {formatDate(to)}</span>}</div>
          {table.rows.length === 0 ? <Empty text="لا بيانات لهذا التقرير في الفترة المحددة" /> : (
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr>{table.head.map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-slate-100">{r.map((c, j) => <td key={j} className="p-2">{c}</td>)}</tr>)}</tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
````

### الملف 42 من 48: `src/pages/Employees.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signOut } from 'firebase/auth'
import { deleteDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db, secondaryAuth } from '../lib/firebase'
import { Plus, Trash2, Power } from 'lucide-react'
import { useAuth, authError } from '../lib/auth'
import { audit, sdoc, useCol } from '../lib/db'
import { ROLE_LABELS } from '../lib/perms'
import type { Member, Role, WithId } from '../lib/types'
import { PlanGate } from '../components/Guard'
import { Badge, Confirm, Empty, Field, Modal, PageHead, Spinner, Table, useToast } from '../components/ui'
import { doc } from 'firebase/firestore'

const ASSIGNABLE: Role[] = ['manager', 'sales', 'inventory', 'accountant']
const DESC: Record<Role, string> = {
  owner: 'كل الصلاحيات', manager: 'كل شيء عدا الاشتراك', sales: 'المبيعات والزبائن والفواتير وعرض المنتجات',
  inventory: 'المنتجات والمشتريات والموردين', accountant: 'المصاريف والتقارير والصندوق والفواتير والمشتريات',
}

export default function Employees() {
  const { store, user, member, plan, role } = useAuth()
  const toast = useToast()
  const { data, loading } = useCol<Member>('members')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'sales' as Role })
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<WithId<Member> | null>(null)

  if (!store || !user) return null
  if (loading) return <Spinner />

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!store || !user) return
    const username = f.username.trim().toLowerCase()
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return toast('اسم المستخدم: 3–30 حرفاً لاتينياً أو أرقاماً (a-z 0-9 . _ -)', false)
    if (f.password.length < 6) return toast('كلمة المرور 6 أحرف على الأقل', false)
    setBusy(true)
    const sa = secondaryAuth()
    try {
      const email = `${username}@tijarti.app`
      const cred = await createUserWithEmailAndPassword(sa, email, f.password)
      const uid = cred.user.uid
      const now = Date.now()
      const b = writeBatch(db)
      b.set(doc(db, 'users', uid), { name: f.name.trim(), email, storeId: store.id, createdAt: now })
      b.set(sdoc(store.id, 'members', uid), { name: f.name.trim(), email, role: f.role, active: true, createdAt: now })
      await b.commit()
      audit(store.id, member?.name ?? user.uid, 'إضافة', 'موظف', `${f.name} • ${ROLE_LABELS[f.role]}`)
      toast(`تم إنشاء حساب الموظف. اسم المستخدم: ${username}`)
      setOpen(false); setF({ name: '', username: '', password: '', role: 'sales' })
    } catch (err) {
      toast((err as { code?: string }).code === 'auth/email-already-in-use' ? 'اسم المستخدم مستخدم، اختر اسماً آخر' : authError(err), false)
    } finally { await signOut(sa).catch(() => undefined); setBusy(false) }
  }

  const setRole = (m: WithId<Member>, r: Role) => updateDoc(sdoc(store.id, 'members', m.id), { role: r }).then(() => audit(store.id, member?.name ?? user.uid, 'تغيير صلاحية', 'موظف', `${m.name} → ${ROLE_LABELS[r]}`)).catch((e) => toast(authError(e), false))
  const toggle = (m: WithId<Member>) => updateDoc(sdoc(store.id, 'members', m.id), { active: !m.active }).then(() => { audit(store.id, member?.name ?? user.uid, m.active ? 'تعطيل' : 'تفعيل', 'موظف', m.name); toast(m.active ? 'تم تعطيل الحساب' : 'تم تفعيل الحساب') }).catch((e) => toast(authError(e), false))
  async function remove() {
    if (!del || !store || !user) return
    try {
      await deleteDoc(sdoc(store.id, 'members', del.id))
      await updateDoc(doc(db, 'users', del.id), { disabled: true })
      audit(store.id, member?.name ?? user.uid, 'حذف', 'موظف', del.name); toast('تم حذف الموظف')
    } catch (e) { toast(authError(e), false) }
    setDel(null)
  }

  return (
    <PlanGate ok={plan.features.employees} text="إدارة الموظفين متاحة في الباقة الاحترافية وما فوق">
      <PageHead title="الموظفون والصلاحيات" sub="كل موظف يرى فقط ما تسمح له صلاحيته، وتُطبَّق القيود في قاعدة البيانات نفسها">
        <button className="btn-brand" onClick={() => setOpen(true)}><Plus size={18} /> موظف جديد</button>
      </PageHead>
      {data.length === 0 ? <div className="card"><Empty /></div> : (
        <Table head={['الاسم', 'المستخدم', 'الصلاحية', 'الحالة', '']}>
          {data.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-3 font-bold text-navy-900">{m.name}</td>
              <td className="px-4 py-3" dir="ltr">{m.email.replace('@tijarti.app', '')}</td>
              <td className="px-4 py-3">
                {m.role === 'owner' || m.id === user.uid ? <Badge tone="blue">{ROLE_LABELS[m.role]}</Badge> : (
                  <select className="input !w-auto !py-1.5" value={m.role} onChange={(e) => setRole(m, e.target.value as Role)}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
                )}
              </td>
              <td className="px-4 py-3">{m.active ? <Badge tone="green">مفعّل</Badge> : <Badge tone="red">معطّل</Badge>}</td>
              <td className="whitespace-nowrap px-4 py-3 text-end">
                {m.role !== 'owner' && m.id !== user.uid && role && (
                  <>
                    <button aria-label="تفعيل/تعطيل" className="p-1.5 text-slate-500 hover:text-navy-900" onClick={() => toggle(m)}><Power size={17} /></button>
                    <button aria-label="حذف" className="p-1.5 text-slate-500 hover:text-rose-600" onClick={() => setDel(m)}><Trash2 size={17} /></button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <div className="card mt-4 p-4 text-sm text-slate-600">
        <b className="text-navy-900">الصلاحيات:</b>
        <ul className="mt-2 space-y-1">{ASSIGNABLE.map((r) => <li key={r}>• <b>{ROLE_LABELS[r]}</b>: {DESC[r]}</li>)}</ul>
      </div>

      {open && (
        <Modal title="موظف جديد" onClose={() => setOpen(false)}>
          <form onSubmit={create} className="space-y-4">
            <Field label="اسم الموظف"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="اسم المستخدم" hint="بالأحرف اللاتينية، يستخدمه الموظف لتسجيل الدخول"><input dir="ltr" className="input text-start" required value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
            <Field label="كلمة المرور"><input type="password" dir="ltr" className="input text-start" required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
            <Field label="الصلاحية"><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]} — {DESC[r]}</option>)}</select></Field>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>إلغاء</button><button className="btn-brand" disabled={busy}>{busy ? 'جارٍ الإنشاء…' : 'إنشاء الحساب'}</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`حذف الموظف «${del.name}» وإلغاء وصوله؟`} onYes={remove} onNo={() => setDel(null)} />}
    </PlanGate>
  )
}
````

### الملف 43 من 48: `src/pages/Subscription.tsx`

````tsx
import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { Check, Crown } from 'lucide-react'
import { db } from '../lib/firebase'
import { useAuth } from '../lib/auth'
import { formatDate, formatMoney } from '../lib/format'
import type { PlatformSettings, Plan, SubRequest, WithId } from '../lib/types'
import { Badge, Field, Modal, PageHead, useToast } from '../components/ui'

export default function Subscription() {
  const { store, user, member, plan, plans } = useAuth()
  const toast = useToast()
  const [reqs, setReqs] = useState<WithId<SubRequest>[]>([])
  const [info, setInfo] = useState<PlatformSettings>({})
  const [ask, setAsk] = useState<Plan | null>(null)
  const [months, setMonths] = useState(1)
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    const a = onSnapshot(query(collection(db, 'subRequests'), where('uid', '==', user.uid)), (s) =>
      setReqs(s.docs.map((d) => ({ ...(d.data() as SubRequest), id: d.id })).sort((x, y) => y.createdAt - x.createdAt)), () => undefined)
    const b = onSnapshot(doc(db, 'settings', 'platform'), (s) => setInfo((s.data() as PlatformSettings) ?? {}), () => undefined)
    return () => { a(); b() }
  }, [user])

  if (!store || !user) return null
  const cur = store.currency
  const pending = reqs.find((r) => r.status === 'pending')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ask || !store || !user) return
    if (!reference.trim()) return toast('أدخل رقم/مرجع عملية الدفع', false)
    setBusy(true)
    try {
      await addDoc(collection(db, 'subRequests'), {
        uid: user.uid, storeId: store.id, storeName: store.name, ownerName: member?.name ?? '', planId: ask.id, planName: ask.name,
        months, amount: ask.price * months, reference: reference.trim(), ...(note ? { note } : {}), status: 'pending', createdAt: Date.now(),
      } satisfies SubRequest)
      toast('تم إرسال الطلب. سيُفعَّل بعد التحقق من الدفع.'); setAsk(null); setReference(''); setNote('')
    } catch (err) { toast((err as Error).message, false) } finally { setBusy(false) }
  }

  return (
    <div>
      <PageHead title="الاشتراك والباقات" sub={`باقتك الحالية: ${plan.name}${store.planId !== 'free' && store.planExpires ? ` — تنتهي ${formatDate(store.planExpires)}` : ''}`} />
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const current = p.id === plan.id
          const feats = [
            p.maxProducts < 0 ? 'منتجات غير محدودة' : `حتى ${p.maxProducts} منتج`,
            'المبيعات والزبائن والديون', 'تقارير أساسية',
            ...(p.features.fullReports ? ['جميع التقارير + PDF/Excel'] : []),
            ...(p.features.suppliers ? ['إدارة الموردين'] : []),
            ...(p.features.employees ? ['إدارة الموظفين والصلاحيات'] : []),
            ...(p.features.advancedInvoices ? ['فواتير متقدمة'] : []),
            ...(p.features.backup ? ['نسخ احتياطي واستعادة'] : []),
          ]
          return (
            <div key={p.id} className={`card flex flex-col p-5 ${current ? 'ring-2 ring-brand-500' : ''}`}>
              <div className="flex items-center justify-between"><h3 className="text-lg font-extrabold text-navy-900">{p.name}</h3>{current && <Badge tone="green">باقتك</Badge>}</div>
              <div className="my-2 text-2xl font-extrabold text-navy-900">{p.price === 0 ? 'مجانية' : <>{formatMoney(p.price, cur)}<span className="text-sm font-normal text-slate-500"> / شهر</span></>}</div>
              <p className="mb-3 text-sm text-slate-500">{p.description}</p>
              <ul className="mb-4 flex-1 space-y-1.5 text-sm">{feats.map((x) => <li key={x} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-brand-500" />{x}</li>)}</ul>
              {p.price > 0 && !current && <button className="btn-brand" disabled={!!pending} onClick={() => { setAsk(p); setMonths(1) }}><Crown size={16} /> طلب الاشتراك</button>}
            </div>
          )
        })}
      </div>
      {pending && <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">لديك طلب قيد المراجعة ({pending.planName}). سيتم تفعيل الباقة بعد التحقق من الدفع.</div>}

      {reqs.length > 0 && (
        <div className="card mt-6 divide-y divide-slate-100">
          <div className="p-4 font-extrabold text-navy-900">طلباتي</div>
          {reqs.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <div><b>{r.planName}</b> · {r.months} شهر · {formatMoney(r.amount, cur)}<div className="text-xs text-slate-500">مرجع الدفع: {r.reference} · {formatDate(r.createdAt)}</div>{r.adminNote && <div className="text-xs text-slate-600">ملاحظة الإدارة: {r.adminNote}</div>}</div>
              <Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</Badge>
            </div>
          ))}
        </div>
      )}

      {ask && (
        <Modal title={`طلب الاشتراك في باقة ${ask.name}`} onClose={() => setAsk(null)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="المدة"><select className="input" value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} شهر</option>)}</select></Field>
            <div className="rounded-xl bg-slate-50 p-3 text-sm">المبلغ المطلوب: <b className="text-navy-900">{formatMoney(ask.price * months, cur)}</b></div>
            <div className="whitespace-pre-line rounded-xl bg-navy-50 p-3 text-sm text-navy-800"><b>طريقة الدفع:</b>{'\n'}{info.paymentInfo || 'ادفع يدوياً (تحويل/تطبيق بنكي) ثم أدخل رقم العملية. تواصل مع الدعم للتفاصيل.'}</div>
            <Field label="رقم/مرجع عملية الدفع *"><input className="input" required value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
            <Field label="ملاحظة"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <p className="text-xs text-slate-500">لا يوجد دفع إلكتروني تلقائي: تُفعَّل الباقة بعد أن تتحقق الإدارة من الدفع يدوياً.</p>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setAsk(null)}>إلغاء</button><button className="btn-brand" disabled={busy}>إرسال الطلب</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
````

### الملف 44 من 48: `src/pages/Settings.tsx`

````tsx
import { useEffect, useState, type FormEvent } from 'react'
import { addDoc, collection, getDocs, updateDoc, writeBatch, doc as fdoc } from 'firebase/firestore'
import { Database, Download, FlaskConical, Send, Trash2, Upload } from 'lucide-react'
import { db } from '../lib/firebase'
import { useAuth } from '../lib/auth'
import { audit, imageToDataUrl, sdoc, useCol } from '../lib/db'
import { clearDemo, hasDemo, loadDemo } from '../lib/demo'
import { downloadJson } from '../lib/export'
import { CURRENCIES } from '../lib/perms'
import { formatDateTime } from '../lib/format'
import { ymd } from '../lib/calc'
import type { Complaint } from '../lib/types'
import { Confirm, Field, PageHead, useToast } from '../components/ui'

const BACKUP_COLS = ['products', 'customers', 'suppliers', 'sales', 'purchases', 'payments', 'returns', 'expenses', 'cashMoves']

interface AuditRow { who: string; action: string; entity: string; detail: string; createdAt: number }

export default function Settings() {
  const { store, user, member, role, plan } = useAuth()
  const toast = useToast()
  const [f, setF] = useState({ name: '', phone: '', address: '', currency: 'MRU', logo: '' })
  const [busy, setBusy] = useState('')
  const [demo, setDemo] = useState(false)
  const [confirm, setConfirm] = useState<'load' | 'clear' | 'restore' | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [cm, setCm] = useState({ subject: '', message: '' })
  const { data: logs } = useCol<AuditRow>('audit', role === 'owner' || role === 'manager')
  const sid = store?.id

  useEffect(() => { if (store) setF({ name: store.name, phone: store.phone ?? '', address: store.address ?? '', currency: store.currency, logo: store.logo ?? '' }) }, [store])
  useEffect(() => { if (sid) hasDemo(sid).then(setDemo).catch(() => undefined) }, [sid])

  if (!store || !user) return null
  const who = member?.name ?? user.uid

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!sid) return
    try {
      await updateDoc(fdoc(db, 'stores', sid), { name: f.name.trim(), phone: f.phone, address: f.address, currency: f.currency, logo: f.logo })
      audit(sid, who, 'تعديل', 'إعدادات المحل', f.name); toast('تم حفظ الإعدادات')
    } catch (err) { toast((err as Error).message, false) }
  }

  async function backup() {
    if (!sid) return
    setBusy('backup')
    try {
      const out: Record<string, unknown[]> = {}
      for (const c of BACKUP_COLS) out[c] = (await getDocs(collection(db, 'stores', sid, c))).docs.map((d) => ({ id: d.id, ...d.data() }))
      downloadJson(`tijarti-backup-${store!.name}-${ymd(Date.now())}.json`, { app: 'tijarti-pro', version: 1, store: { name: store!.name, counters: store!.counters }, collections: out })
      audit(sid, who, 'نسخ احتياطي', 'بيانات', 'تنزيل نسخة'); toast('تم تنزيل النسخة الاحتياطية')
    } catch (err) { toast((err as Error).message, false) } finally { setBusy('') }
  }

  async function restore() {
    if (!sid || !file) return
    setBusy('restore')
    try {
      const j = JSON.parse(await file.text())
      if (j.app !== 'tijarti-pro' || !j.collections) throw new Error('ملف النسخة الاحتياطية غير صالح')
      const ops: { col: string; id: string; data: Record<string, unknown> }[] = []
      for (const c of BACKUP_COLS) for (const row of (j.collections[c] ?? []) as { id: string }[]) { const { id, ...data } = row; ops.push({ col: c, id, data }) }
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db)
        ops.slice(i, i + 400).forEach((o) => b.set(sdoc(sid, o.col, o.id), o.data))
        await b.commit()
      }
      if (j.store?.counters) await updateDoc(fdoc(db, 'stores', sid), { counters: j.store.counters })
      audit(sid, who, 'استعادة', 'بيانات', `${ops.length} سجل`); toast(`تمت استعادة ${ops.length} سجل`)
      setFile(null)
    } catch (err) { toast((err as Error).message, false) } finally { setBusy('') }
  }

  async function sendComplaint(e: FormEvent) {
    e.preventDefault()
    if (!sid || !user) return
    try {
      await addDoc(collection(db, 'complaints'), { uid: user.uid, storeId: sid, storeName: store!.name, subject: cm.subject, message: cm.message, status: 'open', createdAt: Date.now() } satisfies Complaint)
      toast('تم إرسال رسالتك للإدارة'); setCm({ subject: '', message: '' })
    } catch (err) { toast((err as Error).message, false) }
  }

  const manage = role === 'owner' || role === 'manager'
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHead title="الإعدادات" />

      <form onSubmit={save} className="card space-y-4 p-5">
        <h3 className="font-extrabold text-navy-900">بيانات المحل</h3>
        <Field label="اسم المحل"><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الهاتف"><input dir="ltr" className="input text-start" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="العملة" hint="الافتراضية: MRU (الأوقية الجديدة)"><select className="input" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Field label="العنوان"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="شعار المحل (يظهر في الفواتير)">
          <div className="flex items-center gap-3">{f.logo && <img src={f.logo} alt="" className="h-12 w-12 rounded-lg object-contain" />}
            <input type="file" accept="image/*" className="text-sm" onChange={async (e) => { const x = e.target.files?.[0]; if (x) setF({ ...f, logo: await imageToDataUrl(x, 240, 0.8) }) }} /></div>
        </Field>
        <button className="btn-brand">حفظ</button>
      </form>

      {manage && (
        <div className="card space-y-4 p-5">
          <h3 className="flex items-center gap-2 font-extrabold text-navy-900"><Database size={18} /> النسخ الاحتياطي والاستعادة</h3>
          {plan.features.backup ? (
            <>
              <button className="btn-primary" disabled={!!busy} onClick={backup}><Download size={17} /> {busy === 'backup' ? 'جارٍ التحضير…' : 'تنزيل نسخة احتياطية'}</button>
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <input type="file" accept="application/json" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                <button className="btn-ghost" disabled={!file || !!busy} onClick={() => setConfirm('restore')}><Upload size={17} /> استعادة من ملف</button>
              </div>
              <p className="text-xs text-slate-500">الاستعادة تُعيد كتابة السجلات الموجودة في الملف (بنفس المعرّفات) ولا تحذف سجلات أخرى.</p>
            </>
          ) : <p className="text-sm text-slate-500">🔒 النسخ الاحتياطي متاح في الباقة الاحترافية وما فوق.</p>}
        </div>
      )}

      {manage && (
        <div className="card space-y-3 p-5">
          <h3 className="flex items-center gap-2 font-extrabold text-navy-900"><FlaskConical size={18} /> بيانات تجريبية (اختيارية)</h3>
          <p className="text-sm text-slate-600">لتجربة النظام. تُعلَّم كلها بـ«تجريبي» وتُحذف بضغطة واحدة دون المساس ببياناتك الحقيقية. لكنها تظهر في الأرقام والتقارير ما دامت موجودة، فاحذفها قبل بدء العمل الفعلي.</p>
          {demo ? <button className="btn bg-rose-600 text-white hover:bg-rose-700" disabled={!!busy} onClick={() => setConfirm('clear')}><Trash2 size={17} /> حذف البيانات التجريبية</button>
            : <button className="btn-ghost" disabled={!!busy} onClick={() => setConfirm('load')}>تحميل بيانات تجريبية</button>}
        </div>
      )}

      <form onSubmit={sendComplaint} className="card space-y-3 p-5">
        <h3 className="font-extrabold text-navy-900">تواصل مع إدارة المنصة / شكوى</h3>
        <Field label="الموضوع"><input className="input" required value={cm.subject} onChange={(e) => setCm({ ...cm, subject: e.target.value })} /></Field>
        <Field label="الرسالة"><textarea className="input" rows={3} required value={cm.message} onChange={(e) => setCm({ ...cm, message: e.target.value })} /></Field>
        <button className="btn-ghost"><Send size={16} /> إرسال</button>
      </form>

      {manage && (
        <div className="card p-5">
          <h3 className="mb-3 font-extrabold text-navy-900">سجل العمليات المهمة</h3>
          {logs.length === 0 ? <p className="text-sm text-slate-500">لا توجد عمليات مسجّلة بعد.</p> : (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto text-sm">
              {logs.slice(0, 100).map((l) => <div key={l.id} className="py-2"><b>{l.who}</b> — {l.action} {l.entity}: {l.detail}<div className="text-xs text-slate-400">{formatDateTime(l.createdAt)}</div></div>)}
            </div>
          )}
        </div>
      )}

      {confirm === 'load' && <Confirm danger={false} text="تحميل بيانات تجريبية إلى متجرك؟" onNo={() => setConfirm(null)} onYes={async () => { setConfirm(null); setBusy('demo'); try { await loadDemo(store.id, who); setDemo(true); toast('تم تحميل البيانات التجريبية') } catch (e) { toast((e as Error).message, false) } finally { setBusy('') } }} />}
      {confirm === 'clear' && <Confirm text="حذف كل البيانات التجريبية فقط؟" onNo={() => setConfirm(null)} onYes={async () => { setConfirm(null); setBusy('demo'); try { await clearDemo(store.id); setDemo(false); toast('تم حذف البيانات التجريبية') } catch (e) { toast((e as Error).message, false) } finally { setBusy('') } }} />}
      {confirm === 'restore' && <Confirm danger={false} text="استعادة البيانات من الملف المحدد؟" onNo={() => setConfirm(null)} onYes={() => { setConfirm(null); restore() }} />}
    </div>
  )
}
````

### الملف 45 من 48: `src/pages/Profile.tsx`

````tsx
import { useState, type FormEvent } from 'react'
import { updateDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { authError, useAuth } from '../lib/auth'
import { ROLE_LABELS } from '../lib/perms'
import { Field, PageHead, useToast } from '../components/ui'

export default function Profile() {
  const { user, profile, member, store, changePassword } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.name ?? '')
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [next2, setNext2] = useState('')

  if (!user || !profile) return null

  async function saveName(e: FormEvent) {
    e.preventDefault()
    try {
      await updateDoc(doc(db, 'users', user!.uid), { name: name.trim() })
      if (profile!.storeId) await updateDoc(doc(db, 'stores', profile!.storeId, 'members', user!.uid), { name: name.trim() })
      toast('تم تحديث الملف الشخصي')
    } catch (err) { toast(authError(err), false) }
  }
  async function savePass(e: FormEvent) {
    e.preventDefault()
    if (next !== next2) return toast('تأكيد كلمة المرور غير مطابق', false)
    if (next.length < 6) return toast('كلمة المرور 6 أحرف على الأقل', false)
    try { await changePassword(cur, next); toast('تم تغيير كلمة المرور'); setCur(''); setNext(''); setNext2('') } catch (err) { toast(authError(err), false) }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHead title="ملفي الشخصي" sub={`${store?.name ?? ''} · ${member ? ROLE_LABELS[member.role] : ''}`} />
      <form onSubmit={saveName} className="card space-y-4 p-5">
        <Field label="الاسم"><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="الحساب"><input className="input bg-slate-50" dir="ltr" readOnly value={profile.email.replace('@tijarti.app', '')} /></Field>
        <button className="btn-brand">حفظ</button>
      </form>
      <form onSubmit={savePass} className="card space-y-4 p-5">
        <h3 className="font-extrabold text-navy-900">تغيير كلمة المرور</h3>
        <Field label="كلمة المرور الحالية"><input type="password" dir="ltr" className="input text-start" required value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
        <Field label="كلمة المرور الجديدة"><input type="password" dir="ltr" className="input text-start" required minLength={6} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="تأكيد كلمة المرور"><input type="password" dir="ltr" className="input text-start" required value={next2} onChange={(e) => setNext2(e.target.value)} /></Field>
        <button className="btn-primary">تغيير</button>
      </form>
    </div>
  )
}
````

### الملف 46 من 48: `src/pages/Admin.tsx`

````tsx
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { collection, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { LogOut, Store } from 'lucide-react'
import { db } from '../lib/firebase'
import { useAuth } from '../lib/auth'
import { DEFAULT_PLANS } from '../lib/perms'
import { formatDate, formatDateTime, formatMoney } from '../lib/format'
import type { Complaint, PlatformSettings, Plan, StoreDoc, SubRequest, UserProfile, WithId } from '../lib/types'
import { Logo } from '../components/Layout'
import { Badge, Empty, Field, NumInput, Spinner, Stat, Table, Tabs, useToast } from '../components/ui'

type Tab = 'overview' | 'requests' | 'stores' | 'users' | 'plans' | 'complaints' | 'settings' | 'activity'
const DAY = 86400000

function useAll<T>(name: string, on: boolean) {
  const [d, setD] = useState<WithId<T>[]>([])
  useEffect(() => {
    if (!on) return
    return onSnapshot(collection(db, name), (s) => setD(s.docs.map((x) => ({ ...(x.data() as T), id: x.id }))), () => setD([]))
  }, [name, on])
  return d
}

export default function Admin() {
  const { user, loading, isAdmin, logout, plans, firstPage } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('overview')
  const stores = useAll<StoreDoc>('stores', isAdmin)
  const users = useAll<UserProfile>('users', isAdmin)
  const reqs = useAll<SubRequest>('subRequests', isAdmin)
  const complaints = useAll<Complaint>('complaints', isAdmin)
  const [settings, setSettings] = useState<PlatformSettings>({})
  const [planDraft, setPlanDraft] = useState<Plan[]>([])
  useEffect(() => { if (isAdmin) return onSnapshot(doc(db, 'settings', 'platform'), (s) => setSettings((s.data() as PlatformSettings) ?? {}), () => undefined) }, [isAdmin])
  useEffect(() => { setPlanDraft(plans.map((p) => ({ ...p, features: { ...p.features } }))) }, [plans])

  if (loading) return <Spinner />
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to={firstPage()} replace />

  const approved = reqs.filter((r) => r.status === 'approved')
  const revenue = approved.reduce((a, r) => a + r.amount, 0)
  const pending = reqs.filter((r) => r.status === 'pending').sort((a, b) => a.createdAt - b.createdAt)
  const err = (e: unknown) => toast((e as Error).message, false)

  async function decide(r: WithId<SubRequest>, ok: boolean, adminNote = '') {
    try {
      const b = writeBatch(db)
      b.update(doc(db, 'subRequests', r.id), { status: ok ? 'approved' : 'rejected', decidedAt: Date.now(), ...(adminNote ? { adminNote } : {}) })
      if (ok) {
        const st = stores.find((s) => s.id === r.storeId)
        const base = st?.planId === r.planId && (st.planExpires ?? 0) > Date.now() ? st.planExpires! : Date.now()
        b.update(doc(db, 'stores', r.storeId), { planId: r.planId, planExpires: base + r.months * 30 * DAY })
      }
      await b.commit(); toast(ok ? 'تم تفعيل الباقة' : 'تم رفض الطلب')
    } catch (e) { err(e) }
  }

  async function savePlans() {
    try { const b = writeBatch(db); planDraft.forEach((p) => { const { id, ...rest } = p; b.set(doc(db, 'plans', id), rest) }); await b.commit(); toast('تم حفظ الباقات') } catch (e) { err(e) }
  }
  const patchPlan = (i: number, p: Partial<Plan>) => setPlanDraft((d) => d.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const tabs: [Tab, string][] = [['overview', 'نظرة عامة'], ['requests', `الطلبات${pending.length ? ` (${pending.length})` : ''}`], ['stores', 'المتاجر'], ['users', 'المستخدمون'], ['plans', 'الباقات'], ['complaints', 'الشكاوى'], ['settings', 'الإعدادات'], ['activity', 'النشاط']]

  return (
    <div className="min-h-full">
      <header className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white lg:px-8">
        <div className="flex items-center gap-4"><Logo light /><Badge tone="green">مدير المنصة</Badge></div>
        <div className="flex items-center gap-2">
          <Link to="/" className="btn-ghost !py-1.5"><Store size={16} /> متجري</Link>
          <button className="btn-ghost !py-1.5" onClick={logout}><LogOut size={16} /> خروج</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 p-4 lg:p-8">
        <div className="overflow-x-auto"><Tabs value={tab} onChange={setTab} items={tabs} /></div>

        {tab === 'overview' && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="إجمالي المستخدمين" value={String(users.length)} />
            <Stat label="المتاجر المسجلة" value={String(stores.length)} />
            <Stat label="المتاجر النشطة" value={String(stores.filter((s) => s.status === 'active').length)} tone="green" />
            <Stat label="اشتراكات مدفوعة سارية" value={String(stores.filter((s) => s.planId !== 'free' && (s.planExpires ?? 0) > Date.now()).length)} />
            <Stat label="الإيرادات (طلبات مقبولة)" value={formatMoney(revenue, 'MRU')} tone="green" />
            <Stat label="طلبات قيد المراجعة" value={String(pending.length)} tone="amber" />
            <Stat label="شكاوى مفتوحة" value={String(complaints.filter((c) => c.status === 'open').length)} tone="red" />
            <Stat label="متاجر معطلة" value={String(stores.filter((s) => s.status === 'disabled').length)} />
          </div>
        )}

        {tab === 'requests' && (reqs.length === 0 ? <div className="card"><Empty text="لا توجد طلبات" /></div> : (
          <Table head={['المتجر', 'الباقة', 'المبلغ', 'مرجع الدفع', 'التاريخ', 'الحالة', '']}>
            {[...reqs].sort((a, b) => b.createdAt - a.createdAt).map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-bold">{r.storeName}<div className="text-xs font-normal text-slate-500">{r.ownerName}</div></td>
                <td className="px-4 py-3">{r.planName} · {r.months} شهر</td>
                <td className="px-4 py-3">{formatMoney(r.amount, 'MRU')}</td>
                <td className="px-4 py-3">{r.reference}{r.note && <div className="text-xs text-slate-500">{r.note}</div>}</td>
                <td className="px-4 py-3">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3"><Badge tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</Badge></td>
                <td className="whitespace-nowrap px-4 py-3 text-end">{r.status === 'pending' && <><button className="btn-brand !px-3 !py-1.5" onClick={() => decide(r, true)}>تحقق وفعّل</button> <button className="btn-ghost !px-3 !py-1.5" onClick={() => decide(r, false, prompt('سبب الرفض (اختياري)') ?? '')}>رفض</button></>}</td>
              </tr>
            ))}
          </Table>
        ))}

        {tab === 'stores' && (
          <Table head={['المتجر', 'الباقة', 'الانتهاء', 'الحالة', '']}>
            {[...stores].sort((a, b) => b.createdAt - a.createdAt).map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-bold">{s.name}<div className="text-xs font-normal text-slate-500">{formatDate(s.createdAt)}</div></td>
                <td className="px-4 py-3">
                  <select className="input !w-auto !py-1.5" value={s.planId} onChange={(e) => updateDoc(doc(db, 'stores', s.id), { planId: e.target.value, planExpires: e.target.value === 'free' ? null : Date.now() + 30 * DAY }).catch(err)}>
                    {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">{s.planExpires ? formatDate(s.planExpires) : '—'}</td>
                <td className="px-4 py-3">{s.status === 'active' ? <Badge tone="green">نشط</Badge> : <Badge tone="red">معطل</Badge>}</td>
                <td className="px-4 py-3 text-end"><button className="btn-ghost !px-3 !py-1.5" onClick={() => updateDoc(doc(db, 'stores', s.id), { status: s.status === 'active' ? 'disabled' : 'active' }).then(() => toast('تم التحديث')).catch(err)}>{s.status === 'active' ? 'تعطيل' : 'تفعيل'}</button></td>
              </tr>
            ))}
          </Table>
        )}

        {tab === 'users' && (
          <Table head={['الاسم', 'الحساب', 'المتجر', 'الحالة', '']}>
            {[...users].sort((a, b) => b.createdAt - a.createdAt).map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-bold">{u.name}</td>
                <td className="px-4 py-3" dir="ltr">{u.email.replace('@tijarti.app', '')}</td>
                <td className="px-4 py-3">{stores.find((s) => s.id === u.storeId)?.name ?? '—'}</td>
                <td className="px-4 py-3">{u.disabled ? <Badge tone="red">معطل</Badge> : <Badge tone="green">نشط</Badge>}</td>
                <td className="px-4 py-3 text-end"><button className="btn-ghost !px-3 !py-1.5" onClick={() => updateDoc(doc(db, 'users', u.id), { disabled: !u.disabled }).then(() => toast('تم التحديث')).catch(err)}>{u.disabled ? 'تفعيل' : 'تعطيل'}</button></td>
              </tr>
            ))}
          </Table>
        )}

        {tab === 'plans' && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              {planDraft.map((p, i) => (
                <div key={p.id} className="card space-y-3 p-4">
                  <Field label="اسم الباقة"><input className="input" value={p.name} onChange={(e) => patchPlan(i, { name: e.target.value })} /></Field>
                  <Field label="السعر الشهري (MRU)"><NumInput value={p.price} onChange={(v) => patchPlan(i, { price: v })} /></Field>
                  <Field label="حد المنتجات" hint="-1 = غير محدود"><NumInput value={p.maxProducts} min={-1} onChange={(v) => patchPlan(i, { maxProducts: v === 0 ? 0 : v })} /></Field>
                  <Field label="الوصف"><input className="input" value={p.description} onChange={(e) => patchPlan(i, { description: e.target.value })} /></Field>
                  {([['fullReports', 'كل التقارير'], ['suppliers', 'الموردون'], ['employees', 'الموظفون'], ['advancedInvoices', 'فواتير متقدمة'], ['backup', 'نسخ احتياطي']] as const).map(([k, l]) => (
                    <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.features[k]} onChange={(e) => patchPlan(i, { features: { ...p.features, [k]: e.target.checked } })} /> {l}</label>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-brand" onClick={savePlans}>حفظ الباقات</button>
              <button className="btn-ghost" onClick={() => setPlanDraft(DEFAULT_PLANS.map((p) => ({ ...p })))}>استرجاع الافتراضي</button>
            </div>
          </div>
        )}

        {tab === 'complaints' && (complaints.length === 0 ? <div className="card"><Empty text="لا توجد شكاوى" /></div> : (
          <div className="space-y-3">
            {[...complaints].sort((a, b) => b.createdAt - a.createdAt).map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center justify-between"><b>{c.subject}</b><Badge tone={c.status === 'open' ? 'amber' : 'green'}>{c.status === 'open' ? 'مفتوحة' : 'مغلقة'}</Badge></div>
                <p className="mt-1 text-sm text-slate-700">{c.message}</p>
                <div className="mt-1 text-xs text-slate-500">{c.storeName} · {formatDateTime(c.createdAt)}</div>
                {c.reply && <div className="mt-2 rounded-lg bg-slate-50 p-2 text-sm">الرد: {c.reply}</div>}
                {c.status === 'open' && <button className="btn-ghost mt-2 !py-1.5" onClick={() => { const reply = prompt('اكتب الرد') ?? ''; updateDoc(doc(db, 'complaints', c.id), { status: 'closed', ...(reply ? { reply } : {}) }).catch(err) }}>إغلاق / رد</button>}
              </div>
            ))}
          </div>
        ))}

        {tab === 'settings' && (
          <div className="card max-w-xl space-y-4 p-5">
            <Field label="تعليمات الدفع اليدوي (تظهر للتاجر عند طلب الاشتراك)"><textarea className="input" rows={4} value={settings.paymentInfo ?? ''} onChange={(e) => setSettings({ ...settings, paymentInfo: e.target.value })} /></Field>
            <Field label="هاتف الدعم"><input dir="ltr" className="input text-start" value={settings.supportPhone ?? ''} onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })} /></Field>
            <Field label="بريد الدعم"><input dir="ltr" className="input text-start" value={settings.supportEmail ?? ''} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} /></Field>
            <button className="btn-brand" onClick={() => setDoc(doc(db, 'settings', 'platform'), settings).then(() => toast('تم الحفظ')).catch(err)}>حفظ</button>
          </div>
        )}

        {tab === 'activity' && (() => {
          const ev = [
            ...stores.map((s) => ({ at: s.createdAt, t: `متجر جديد: ${s.name}` })),
            ...users.map((u) => ({ at: u.createdAt, t: `مستخدم جديد: ${u.name}` })),
            ...reqs.map((r) => ({ at: r.createdAt, t: `طلب اشتراك ${r.planName} من ${r.storeName}` })),
            ...complaints.map((c) => ({ at: c.createdAt, t: `شكوى من ${c.storeName}: ${c.subject}` })),
          ].sort((a, b) => b.at - a.at).slice(0, 60)
          return <div className="card divide-y divide-slate-100">{ev.length === 0 ? <Empty /> : ev.map((e, i) => <div key={i} className="p-3 text-sm">{e.t}<div className="text-xs text-slate-400">{formatDateTime(e.at)}</div></div>)}</div>
        })()}
      </main>
    </div>
  )
}
````

### الملف 47 من 48: `src/test/fakeFirestore.ts`

````ts
// محاكاة Firestore في الذاكرة لاختبار منطق العمليات المالية (معاملات، دفعات، increment)
type Ref = { type: 'col' | 'doc'; path: string; id: string }
export const store = new Map<string, Record<string, unknown>>()
let seq = 0
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null))

export const reset = () => { store.clear(); seq = 0 }
export const db = { type: 'db' }
export const collection = (_d: unknown, ...segs: string[]): Ref => ({ type: 'col', path: segs.join('/'), id: segs[segs.length - 1] })
export function doc(a: unknown, ...segs: string[]): Ref {
  const x = a as Ref
  if (x.type === 'col') { const id = segs[0] ?? `auto${++seq}`; return { type: 'doc', path: `${x.path}/${id}`, id } }
  return { type: 'doc', path: segs.join('/'), id: segs[segs.length - 1] }
}
export const increment = (n: number) => ({ __inc: n })

function patch(path: string, p: Record<string, unknown>) {
  const cur = store.get(path)
  if (!cur) throw new Error('NOT_FOUND ' + path)
  for (const [k, v] of Object.entries(p)) {
    const parts = k.split('.')
    let o: Record<string, unknown> = cur
    parts.slice(0, -1).forEach((s) => { o[s] = (o[s] as Record<string, unknown>) ?? {}; o = o[s] as Record<string, unknown> })
    const last = parts[parts.length - 1]
    o[last] = v && typeof v === 'object' && '__inc' in v ? ((o[last] as number) ?? 0) + (v as { __inc: number }).__inc : v
  }
}
const snap = (r: Ref) => ({ ref: r, id: r.id, exists: () => store.has(r.path), data: () => clone(store.get(r.path)) })

export async function runTransaction<T>(_d: unknown, fn: (tx: unknown) => Promise<T>): Promise<T> {
  const writes: (() => void)[] = []
  const tx = {
    get: async (r: Ref) => snap(r),
    set: (r: Ref, d: Record<string, unknown>) => writes.push(() => store.set(r.path, clone(d))),
    update: (r: Ref, p: Record<string, unknown>) => writes.push(() => patch(r.path, p)),
    delete: (r: Ref) => writes.push(() => store.delete(r.path)),
  }
  const out = await fn(tx) // إن رمى خطأ لا تُطبَّق أي كتابة (ذرّية)
  writes.forEach((w) => w())
  return out
}
export function writeBatch() {
  const w: (() => void)[] = []
  return {
    set: (r: Ref, d: Record<string, unknown>) => w.push(() => store.set(r.path, clone(d))),
    update: (r: Ref, p: Record<string, unknown>) => w.push(() => patch(r.path, p)),
    delete: (r: Ref) => w.push(() => store.delete(r.path)),
    commit: async () => w.forEach((f) => f()),
  }
}
export const addDoc = async (c: Ref, d: Record<string, unknown>) => { const r = doc(c); store.set(r.path, clone(d)); return r }
export const deleteDoc = async (r: Ref) => { store.delete(r.path) }
export const get = (path: string) => store.get(path) as Record<string, any> // eslint-disable-line
````

### الملف 48 من 48: `src/test/ops.test.ts`

````ts
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as fake from './fakeFirestore'

vi.mock('firebase/firestore', () => fake)
vi.mock('../lib/firebase', () => ({ db: fake.db }))
vi.mock('../lib/db', () => ({
  scol: (sid: string, c: string) => fake.collection(fake.db, 'stores', sid, c),
  sdoc: (sid: string, c: string, id: string) => fake.doc(fake.db, 'stores', sid, c, id),
}))

import { createPurchase, createReturn, createSale, recordPayment, removeExpense, saveExpense } from '../lib/ops'
import { calcProfit } from '../lib/calc'
import type { Sale } from '../lib/types'

const S = 's1'
const P = (id: string) => `stores/${S}/products/${id}`
const cashTotal = () => {
  let t = 0
  fake.store.forEach((v, k) => { if (k.includes('/cashMoves/')) t += (v.type === 'in' ? 1 : -1) * (v.amount as number) })
  return Math.round(t * 100) / 100
}
const sales = () => [...fake.store.entries()].filter(([k]) => k.includes('/sales/')).map(([, v]) => v as unknown as Sale)

beforeEach(() => {
  fake.reset()
  fake.store.set(`stores/${S}`, { name: 'T', counters: { sale: 0, purchase: 0, payment: 0 } })
  fake.store.set(P('a'), { name: 'أرز', buy: 100, sell: 150, qty: 10, min: 2, unit: 'كغ' })
  fake.store.set(P('b'), { name: 'سكر', buy: 40, sell: 60, qty: 5, min: 1, unit: 'كغ' })
  fake.store.set(`stores/${S}/customers/c1`, { name: 'زبون', debt: 0 })
  fake.store.set(`stores/${S}/suppliers/v1`, { name: 'مورد', debt: 0 })
})

describe('البيع', () => {
  it('بيع نقدي: يخصم المخزون ويدخل الصندوق ويرقّم الفاتورة', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 3, price: 150 }, { productId: 'b', qty: 2, price: 60 }], discount: 20, method: 'cash', paid: 0 })
    expect(s.total).toBe(550); expect(s.number).toBe(1)
    expect(fake.get(P('a')).qty).toBe(7); expect(fake.get(P('b')).qty).toBe(3)
    expect(cashTotal()).toBe(550)
    expect(fake.get(`stores/${S}`).counters.sale).toBe(1)
  })
  it('بيع بالدين: يرفع دين الزبون ولا يدخل الصندوق', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(300); expect(cashTotal()).toBe(0)
  })
  it('دفع جزئي', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'partial', paid: 100, customer: { id: 'c1', name: 'زبون' } })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(200); expect(cashTotal()).toBe(100)
  })
  it('يرفض كمية أكبر من المخزون دون أي تغيير', async () => {
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 11, price: 150 }], discount: 0, method: 'cash', paid: 0 })).rejects.toThrow('غير كافية')
    expect(fake.get(P('a')).qty).toBe(10); expect(cashTotal()).toBe(0); expect(sales().length).toBe(0)
  })
  it('يرفض الدين بلا زبون ودفعة جزئية غير صالحة', async () => {
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 1, price: 150 }], discount: 0, method: 'credit', paid: 0 })).rejects.toThrow('الزبون')
    await expect(createSale(S, 'u', { items: [{ productId: 'a', qty: 1, price: 150 }], discount: 0, method: 'partial', paid: 150, customer: { id: 'c1', name: 'x' } })).rejects.toThrow('الجزئية')
  })
})

describe('المشتريات', () => {
  it('يزيد المخزون ويحسب متوسط التكلفة المرجّح ودين المورد', async () => {
    await createPurchase(S, 'u', { supplier: { id: 'v1', name: 'مورد' }, items: [{ productId: 'a', qty: 10, price: 120 }], paid: 500 })
    expect(fake.get(P('a')).qty).toBe(20); expect(fake.get(P('a')).buy).toBe(110) // (10*100 + 10*120)/20
    expect(fake.get(`stores/${S}/suppliers/v1`).debt).toBe(700); expect(cashTotal()).toBe(-500)
  })
})

describe('الدفعات والديون', () => {
  it('تسديد زبون يخفض الدين ويدخل الصندوق، ويرفض الزيادة', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    await recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 100 })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(200); expect(cashTotal()).toBe(100)
    await expect(recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 250 })).rejects.toThrow('أكبر')
    await recordPayment(S, 'u', { kind: 'customer', partyId: 'c1', type: 'payment', amount: 200 })
    expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(0)
  })
  it('دين جديد لا يحرّك الصندوق، وتسديد مورد يُخرج نقداً', async () => {
    await recordPayment(S, 'u', { kind: 'supplier', partyId: 'v1', type: 'debt', amount: 300 })
    expect(cashTotal()).toBe(0)
    await recordPayment(S, 'u', { kind: 'supplier', partyId: 'v1', type: 'payment', amount: 120 })
    expect(fake.get(`stores/${S}/suppliers/v1`).debt).toBe(180); expect(cashTotal()).toBe(-120)
  })
})

describe('المرتجعات والأرباح', () => {
  it('مرتجع من فاتورة آجلة: يعيد المخزون ويخفض الدين أولاً', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 4, price: 150 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'زبون' } })
    await createReturn(S, 'u', s.id, [1])
    expect(fake.get(P('a')).qty).toBe(7); expect(fake.get(`stores/${S}/customers/c1`).debt).toBe(450); expect(cashTotal()).toBe(0)
  })
  it('مرتجع من فاتورة نقدية: يخرج المبلغ من الصندوق، ولا يتجاوز الكمية المباعة', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 0, method: 'cash', paid: 0 })
    await createReturn(S, 'u', s.id, [1]); expect(cashTotal()).toBe(150)
    await expect(createReturn(S, 'u', s.id, [2])).rejects.toThrow('غير صالحة')
  })
  it('المرتجع مع خصم يُحتسب بنسبة الخصم', async () => {
    const s = await createSale(S, 'u', { items: [{ productId: 'a', qty: 2, price: 150 }], discount: 30, method: 'cash', paid: 0 }) // 270
    const r = await createReturn(S, 'u', s.id, [1]); expect(r.total).toBe(135)
  })
  it('الربح من تكلفة البضاعة الفعلية مع المرتجعات والمصاريف، والآجل يُعدّ إيراداً', async () => {
    await createSale(S, 'u', { items: [{ productId: 'a', qty: 4, price: 150 }], discount: 0, method: 'cash', paid: 0 })        // 600، تكلفة 400
    const s2 = await createSale(S, 'u', { items: [{ productId: 'b', qty: 2, price: 60 }], discount: 0, method: 'credit', paid: 0, customer: { id: 'c1', name: 'x' } }) // 120، تكلفة 80
    await createReturn(S, 'u', s2.id, [1]) // مرتجع 60، تكلفة 40
    const p = calcProfit(sales(), [{ category: 'الإيجار', amount: 50, date: '2026-11-01', createdAt: 1 }])
    expect(p.revenue).toBe(660); expect(p.cost).toBe(440); expect(p.gross).toBe(220); expect(p.net).toBe(170)
    expect(cashTotal()).toBe(600) // البيع الآجل لم يدخل الصندوق
  })
})

describe('المصاريف', () => {
  it('المصروف يخرج من الصندوق ويُلغى قيده عند الحذف أو يُعدَّل دون تكرار', async () => {
    await saveExpense(S, 'u', { category: 'الإيجار', amount: 300, date: '2026-11-01', createdAt: 1 }, 'e1')
    expect(cashTotal()).toBe(-300)
    await saveExpense(S, 'u', { category: 'الإيجار', amount: 350, date: '2026-11-01', createdAt: 1 }, 'e1')
    expect(cashTotal()).toBe(-350)
    await removeExpense(S, 'e1'); expect(cashTotal()).toBe(0)
  })
})
````

## نهاية الملفات
تأكد أنك أنشأت جميع الملفات الـ48 المذكورة، ثم نفّذ ترتيب العمل أعلاه.
