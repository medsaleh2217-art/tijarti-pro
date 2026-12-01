# تجارتي برو — Tijarti PRO

نظام إدارة المحلات التجارية والمخزون ونقاط البيع: React + TypeScript + Tailwind CSS، وFirebase (Authentication + Firestore)، مع النشر على Vercel وخادم تطوير Express + دوال Vercel Serverless (`/api/ai/*`).

## 1) إنشاء مشروع Firebase (مجاني)
1. ادخل إلى `https://console.firebase.google.com` ← **Add project**.
2. **Build ← Authentication ← Sign-in method ← Email/Password** (و**Google** اختيارياً).
3. **Build ← Firestore Database ← Create database** (وضع Production).
4. **Project settings ← Your apps ← Web (`</>`)** ← انسخ إعدادات الويب (`VITE_FIREBASE_*`).

## 2) التشغيل محلياً
```bash
cp .env.example .env     # أضف قيم Firebase و GEMINI_API_KEY داخل .env
npm install
npm run dev              # يعمل الخادم المحلي على http://localhost:3000
npm test                 # تشغيل الاختبارات (vitest)
npm run lint             # فحص TypeScript وقواعد Firestore
```

## 3) نشر قواعد Firestore والنشر على Vercel
```bash
npm i -g firebase-tools
firebase login
firebase use --add                     # اختر مشروع Firebase الخاص بك
firebase deploy --only firestore:rules # نشر قواعد الأمان — خطوة إلزامية بعد أي تعديل
```
- **النشر على Vercel**: اربط المستودع بـ Vercel (يستخدم `vercel.json` لإعادة توجيه SPA وضبط `maxDuration` لدوال `/api/ai/*`).
- أضف في **Vercel Environment Variables**:
  - متغيرات `VITE_FIREBASE_*` الخاصة بمتصفح العميل.
  - `GEMINI_API_KEY` (متغير خادم سري فقط، لا يبدأ بـ `VITE_`).
  - `FIREBASE_PROJECT_ID` (للتحقق من توكن Firebase JWT في واجهات `/api/ai/*`).
  - `VITE_GOOGLE_SITE_VERIFICATION` (اختياري، لإثبات ملكية النطاق في Google Search Console).

## 4) حساب مدير المنصة (Platform Super Admin)
- صلاحيات `/admin` والكتابات الإدارية في `firestore.rules` مرتبطة بالبريد المؤكد **`medsaleh2217@gmail.com`** (`email_verified == true` عبر تسجيل الدخول بحساب Google أو بريد مؤكد)، ولا تستخدم مجموعة `/admins` إطلاقاً.
- بعد الدخول كمدير منصة، ادخل إلى `/admin` لضبط أرقام ووسائل الدفع (حتى 10 وسائل)، الباقات، ومراجعة طلبات الاشتراك يدوياً.

## ملاحظات تشغيلية وأمنية
- **المساعد الذكي (`/api/ai/*`)**: يتطلب `Authorization: Bearer <Firebase ID Token>`، ويفرض حد 20 طلباً/دقيقة لكل مستخدم (`429`) وحد أقصى 4MB للطلب/الصوت (`413`).
- **الموظفون**: يدخل الموظف باسم المستخدم (يُحوَّل داخلياً إلى `username@tijarti.app`)، ويُنشئ المدير الحساب من صفحة الموظفين.
- **الصور**: تُضغط محلياً قبل حفظها في Firestore (160px للمنتجات، 700px للإيصالات، 200px للشعار) بحد أقصى 280KB.
- **البيانات التجريبية**: اختيارية من الإعدادات أو لوحة التحكم، وتُعلَّم بـ `demo: true` ويمكن حذفها بضغطة واحدة.
