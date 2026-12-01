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
