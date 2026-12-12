<p align="center">
  <img src="./client/src/assets/nabd-logo.png" alt="نبض — معاً لإنقاذ الحياة" width="220" />
</p>

<p align="center">
  <strong>العربية</strong> | <a href="./README.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/aminzouaghi/blood-donation-platform/actions/workflows/ci.yml">
    <img src="https://github.com/aminzouaghi/blood-donation-platform/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  &nbsp;
  <a href="https://nabd-blood-ten.vercel.app">
    <img src="https://img.shields.io/badge/Live%20Demo-Open%20App-881337?style=flat&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
</p>

# منصة نبض | Nabd (الجزائر)

منصة رقمية لتنسيق التبرع بالدم في الجزائر بين المستشفيات، مراكز حقن الدم (CTS)، والمتبرعين.

<p align="center">
  <img src="docs/screenshots/mockup.webp" alt="معاينة منصة نبض عبر الأجهزة المختلفة" width="820" />
</p>

## 💡 نبذة سريعة

- **المشكلة:** تأخر وتشتت تنسيق نداءات التبرع بالدم وصعوبة الوصول السريع للزمر المتوافقة أو المخزون المتاح بين المؤسسات الصحية أثناء الطوارئ.
- **الفئة المستهدفة:** المستشفيات، مراكز حقن الدم (`CTS`)، المتبرعون بالدم، والمشرف العام على الشبكة عبر 58 ولاية.
- **أبرز الميزات:** إدارة حيّة لمخزون الفصائل الثماني، مطابقة جغرافية وتصعيد آلي على 4 جولات، تنبيهات فورية وبريدية مع تحقق OTP، ولوحات تحكم وتحليلات مخصصة لكل دور.

> [!IMPORTANT]
> **إخلاء مسؤولية ونطاق الاستخدام:** المنصة **أداة تنسيق واتصال رقمية قيد التطوير التجريبي (MVP)** وليست جاهزة للإنتاج ولا معتمدة طبياً، ولا تعوض الفحوصات والإجراءات الطبية الرسمية المعتمدة في المستشفيات ومراكز حقن الدم. جميع الثوابت الحالية (مصفوفة توافق الفصائل `RBC_COMPATIBILITY_MAP`، فاصل التبرع الافتراضي `90` يوماً، سقف تنبيه المتبرعين `25` متبرعاً للجولة، وحدود المخزون والطلبات وكشف الهاتف) هي **افتراضات أولية للمنصة** قابلة للمراجعة مع جهة صحية مختصة.

---

## 🖼️ لقطات من التطبيق (Screenshots)

<table>
  <tr>
    <td><img src="docs/screenshots/01-landing.jpg" alt="Landing page"/></td>
    <td><img src="docs/screenshots/02-donor-dashboard.png" alt="Donor dashboard"/></td>
  </tr>
  <tr>
    <td align="center"><b>الصفحة الرئيسية</b></td>
    <td align="center"><b>لوحة المتبرع</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/03-org-dashboard.png" alt="Organization dashboard"/></td>
    <td><img src="docs/screenshots/04-blood-stock.png" alt="Blood stock management"/></td>
  </tr>
  <tr>
    <td align="center"><b>لوحة المؤسسة</b></td>
    <td align="center"><b>إدارة المخزون</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-create-request.jpg" alt="Create blood request"/></td>
    <td><img src="docs/screenshots/06-admin-analytics.png" alt="Admin analytics"/></td>
  </tr>
  <tr>
    <td align="center"><b>إنشاء طلب دم</b></td>
    <td align="center"><b>تحليلات المشرف</b></td>
  </tr>
</table>

---

## 📌 حالة المشروع (Project Status)

### ما أُنجز حتى الآن (الخطوات 1 إلى 10 + تحديثات الهوية والواجهة)
- **الخطوة 1:** تهيئة الـ Monorepo، ومخطط قاعدة البيانات (`Prisma` و`PostgreSQL` مع دالة المسافة `calculate_distance_km` وقيود `CHECK`)، وبذر الولايات الـ 58 والحسابات التجريبية.
- **الخطوة 2:** نظام المصادقة (`JWT` و`bcryptjs`)، وأدوار المستخدمين، وملف المتبرع، وحساب الأهلية الزمنية وتبديل الجاهزية.
- **الخطوة 3:** تسجيل المؤسسات الصحية (مستشفيات ومراكز `CTS`) واعتمادها أو تعليقها أو أرشفتها من المشرف العام، وإدارة الطاقم الطبي.
- **الخطوة 4:** إدارة مخزون الدم الحي للفصائل الثماني (زيادة ونقصان ذريان، جرد تصحيحي للمدير، وسجل تدقيق، وتنبيهات النقص والقِدَم).
- **الخطوة 5:** إنشاء طلب الدم وإلغاؤه المسبَّب مع قفل منع تكرار الطلب المفتوح لنفس الفصيلة داخل المؤسسة.
- **الخطوة 6:** خدمة المطابقة الجغرافية الداخلية في الخادم (`matching.service.ts`) للجولتين 1 و2 دون كشف مسار HTTP مباشر.
- **الخطوة 7أ (تنبيه المتبرعين واستجاباتهم):** الإرسال التلقائي المتكرر الآمن لتنبيهات المتبرعين داخل المنصة (بسقف 25 متبرعاً للجولة مع إعادة المحاولة عبر `POST /api/blood-requests/:id/alerts/dispatch`)، وصندوق تنبيهات المتبرع مع القبول وسحب الموافقة الدائم، وقائمة الاستجابات لدى المؤسسة الطالبة مع كشف هاتف المتبرع المدقَّق (بحد 20 طلباً كل 15 دقيقة لكل مستخدم)، وتوحيد التوقيت في استعلامات SQL الخام على `UTC`.
- **الخطوة 7ب (تنبيه المؤسسات وعروضها وحجزها):** طرح الحجوزات النشطة في المطابقة، وإرسال تنبيهات المؤسسات المتطابقة، وصندوق تنبيهات المؤسسات الواردة لتقديم/تعديل العروض (`OFFERED`) أو الاعتذار (`REJECTED`)، وحجز العروض من المؤسسة الطالبة لمدة 60 دقيقة (`RESERVED`) دون خصم فعلي للمخزون بعد، وتحرير العروض والحجوزات وإشعار المؤسسات الموافِقة عند إلغاء الطلب.
- **الخطوة 8 (التصعيد الآلي والجولتان 3 و4):** دعم الجولة 3 عبر جدول `wilaya_neighbors` (مع تراجع آلي لشعاع `100 كم` عبر `round_3_radius_km` عند عدم توفر جيران مسجلين) والجولة 4 للمؤسسات وطنيًا مع صفر متبرعين، ومجدول `node-cron` الدوري (`escalation.service.ts`) لتحويل الحجوزات المنتهية إلى `EXPIRED` وتصعيد الجولات 1->2->3->4 مع شارة الجولة في الواجهة.
- **الخطوة 9 (تأكيد الاستلام، التبرع، والإغلاق):** تأكيد الاستلام الفعلي لعرض المؤسسة المحجوز (`POST .../confirm`) مع الخصم الذري من `blood_stock`، وتأكيد تبرع المتبرع (`POST .../confirm-donation`) وتسجيله في `donations` وتحديث `last_donation_date`، والانتقال التلقائي إلى `FULFILLED` مع تحرير العروض المتبقية، ثم إغلاق الطلب (`PATCH .../close` -> `CLOSED`) عند اكتمال الوحدات فقط، مع واجهة التأكيد والإغلاق.
- **الخطوة 10 (مراقبة المشرف العام والتحقق الشامل):** إضافة `GET /api/admin/blood-requests` ولوحة `AdminBloodRequestsPanel` للقراءة فقط (إحصاءات وعدّادات دون كشف بيانات المتبرعين)، والتحقق الآلي من المسار الكامل عبر قاعدة الفحص المعزولة.
- **تحديث الهوية البصرية والواجهة (منصة نبض):**
  - اعتماد الهوية الجديدة **"نبض"** مع الشعار الرسمي (`nabd-logo.png`) وأيقونة المتصفح (`favicon.svg`).
  - إنشاء الصفحة الرئيسية (`LandingPage.tsx`) عند المسار `/` وتحديث شريط التنقل (`Navbar.tsx`) بروابط الأقسام.
  - تطوير صفحات الدخول والتسجيل (`LoginPage.tsx`، `DonorRegisterPage.tsx`، `OrgRegisterPage.tsx`) بتصميم منقسم متجاوب مع لوحة جانبية موحّدة (`primary-800` و`primary-700`).
  - تنظيم لوحات التحكم كافة عبر شريط تنقل جانبي RTL متجاوب (`DashboardLayout.tsx`) مع حفظ الصفحة النشطة في الرابط (`?tab=`) وفصل صلاحيات ووظائف كل دور (المشرف العام، المؤسسة، المتبرع).

- **تحديثات الأمان وتجربة الاستخدام (التحقق، الاستعادة، التحليلات، والمخزون):**
  - **التحقق من البريد الإلكتروني بالرمز (OTP):** إرسال رمز تحقق من 6 أرقام عبر البريد الإلكتروني (`EmailVerificationCode` و`nodemailer`) عند تسجيل المتبرع أو المؤسسة الصحية عبر `POST /api/auth/send-registration-code`.
  - **استعادة وتغيير كلمة المرور:** مسار نسيت كلمة المرور (`/forgot-password`) مع `POST /api/auth/forgot-password` و`POST /api/auth/verify-reset-code` و`POST /api/auth/reset-password`.
  - **تعديل ملف المتبرع:** تمكين المتبرع من تحديث الولاية ورقم الهاتف والموقع الجغرافي من تبويب «الملف والخصوصية».
  - **تنظيم الطلبات والترقيم:** إضافة فلتر النطاق الزمني (`آخر 3 أيام | 7 أيام | 30 يوماً | كل الأوقات`) وترقيم الصفحات (`Pagination`) واستبعاد الطلبات الملغاة افتراضياً في لوحتي المشرف العام والمؤسسة.
  - **وجهة الوحدات عند تأكيد الاستلام:** نافذة `ConfirmReceiptDialog` لاختيار «للاستهلاك المباشر» (افتراضي) أو «إضافة إلى مخزون المؤسسة» مع زيادة ذرية لـ `blood_stock` وتسجيل `STOCK_INCREMENTED`.
  - **لوحة تحليلات المشرف العام والمؤسسات:** فصل شاشة **نظرة عامة** (`GET /api/admin/analytics`) لعرض المنحنى الزمني السلس (`chartPaths.ts`) لتسجيل المؤسسات وطلبات الدم وتوزيع المنشآت وأكثر الفصائل طلباً، إضافةً إلى مخطط مخزون الفصائل الثماني ونشاط طلبات المؤسسة (`OrgAnalyticsSection`)، وتحسين تناسق أبعاد صفحات الدخول والتسجيل (`max-w-[780px]`).
  - **حذف حساب المتبرع مع مهلة استعادة 30 يوماً:** زر «حذف حسابي» في ملف المتبرع (`DELETE /api/auth/me`) مع تأكيد الحذف وإيقاف الجاهزية فوراً، وإمكانية استعادة الحساب عند تسجيل الدخول خلال 30 يوماً (`POST /api/auth/restore-account`)، مع التنظيف والحذف النهائي التلقائي بعد انقضاء المهلة عبر `accountDeletion.service.ts`.
  - **تغيير كلمة المرور من داخل الحساب:** إضافة المسار المحمي `PATCH /api/auth/change-password` والمكوّن المشترك `ChangePasswordSection` في ملف المتبرع ولوحة المؤسسة للتحقق من كلمة المرور الحالية وتحديثها مع تسجيل `PASSWORD_CHANGED` في سجل التدقيق.
  - **إرسال البريد الإلكتروني عبر Brevo HTTPS API:** دعم `BREVO_API_KEY` عبر منفذ `443` في `email.service.ts` بجانب `SMTP` مع مهلات اتصال آمنة، لضمان وصول رموز التحقق `OTP` وتنبيهات المتبرعين البريدية بسرعة في بيئة الإنتاج.
  - **تهيئة محركات البحث والنشر الإنتاجي (SEO & Deployment):** إضافة وسوم الـ SEO وOpen Graph و`robots.txt` و`sitemap.xml` والتحقق من Google Search Console، ودعم `VITE_API_URL` و`VITE_SHOW_DEMO_ACCOUNTS` و`vercel.json` و`trust proxy`، ونشر المنصة حياً عبر **Vercel + Render + Neon**.

### القيود الصريحة ونطاق التنفيذ
- **تنبيهات المنصة والبريد الإلكتروني:** يُستخدم البريد الإلكتروني (SMTP) لرموز التحقق عند التسجيل، واستعادة كلمة المرور، وإشعار المتبرعين المؤهلين والمفعّلين للتنبيهات بوجود طلبات دم متوافقة، بينما لا تُرسل رسائل نصية (SMS) أو إشعارات دفع هاتفية.
- **بيئة تطوير تجريبية (MVP):** ما زال التحقق البصري التفاعلي الكامل عبر المتصفح غير مُغطّى باختبارات E2E متصفحية آلية، وجميع القيم المرجعية (`RBC_COMPATIBILITY_MAP`، فاصل 90 يوماً، سقف 25 متبرعاً) هي افتراضات أولية قابلة للمراجعة.

*(للتفاصيل المعمارية الكاملة والقرارات الهندسية، راجع [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) و[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)).*

---

## 📁 هيكل المشروع (Monorepo Folder Structure)

```text
blood-network/
├── client/                      # Frontend SPA (React + TypeScript + Vite + Tailwind CSS)
│   ├── public/
│   │   └── favicon.svg          # أيقونة المتصفح لمنصة نبض
│   ├── src/
│   │   ├── assets/              # الأصول البصرية: nabd-logo.png, blood-pack.png, donor-care.png
│   │   ├── components/          # المكونات: bloodRequest/, dashboard/ (مع DashboardLayout), donorAlerts/, orgAlerts/, stock/, ui/, Navbar, ProtectedRoute
│   │   ├── context/             # سياق الجلسة والمصادقة (AuthContext.tsx)
│   │   ├── lib/                 # عملاء الـ API ومنسقات العرض وترجمة الأخطاء والولايات
│   │   ├── pages/               # الصفحات: LandingPage, LoginPage, DonorRegisterPage, OrgRegisterPage, DashboardPage
│   │   ├── types/               # تعريفات الأنواع: auth, bloodRequest, donorAlert, donorResponse, orgAlert, orgResponse, stock
│   │   ├── App.tsx              # التوجيه الرئيسي للتطبيق (/ يعرض LandingPage)
│   │   └── main.tsx             # نقطة الدخول للتطبيق
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                      # Backend REST API (Node.js + Express + TypeScript Strict)
│   ├── prisma/
│   │   ├── migrations/          # 9 هجرات معتمدة بالإصدارات
│   │   ├── schema.prisma        # هيكل Prisma ORM
│   │   ├── schema.sql           # كود PostgreSQL النقي (DDL المرجعي ودالة calculate_distance_km)
│   │   ├── seed.ts              # بيانات البذر (الولايات الـ 58، الإعدادات، والحسابات التجريبية)
│   │   └── seed-wilayas.ts      # سكربت بذر وتحديث جدول الولايات الـ 58 فقط
│   ├── src/
│   │   ├── controllers/         # auth, organization, stock, bloodRequest, donorAlert, orgAlert
│   │   ├── lib/                 # prisma, jwt, bloodCompatibility, sqlTime (UTC)
│   │   ├── middleware/          # auth (RBAC), validate, rateLimiter, errorHandler
│   │   ├── routes/              # auth, organization, stock, bloodRequest, donorAlert, orgAlert, admin
│   │   ├── schemas/             # مخططات Zod للمصادقة والمؤسسات والمخزون والطلبات والتنبيهات
│   │   ├── services/            # matching, bloodRequest, alertDispatch, escalation, donorAlert, donorResponse, orgAlert, orgResponse
│   │   ├── types/               # auth.types, matching.types, express.d.ts
│   │   └── index.ts             # نقطة تشغيل خادم Express
│   ├── .env.example             # متغيرات البيئة النموذجية
│   ├── package.json
│   └── tsconfig.json            # إعدادات TypeScript بالنمط الصارم (Strict Mode)
├── DESIGN_SYSTEM.md             # مرجع نظام التصميم الطبي الموحد (العربية)
├── DESIGN_SYSTEM.en.md          # مرجع نظام التصميم الطبي الموحد (الإنجليزية)
├── PROJECT_CONTEXT.md           # وثيقة سياق ومعمارية المشروع والقرارات (العربية)
├── PROJECT_CONTEXT.en.md        # وثيقة سياق ومعمارية المشروع والقرارات (الإنجليزية)
├── .gitignore
├── package.json                 # ملف الـ Workspaces المشترك لإدارة المشروع ككل
├── README.md                    # التوثيق باللغة العربية
└── README.en.md                 # التوثيق باللغة الإنجليزية
```

---

## 🚀 التشغيل المحلي (Local Setup)

خطوات دقيقة لتشغيل المشروع محلياً عند سحبه لأول مرة:

### 1. المتطلبات الأساسية (Prerequisites)
- **Node.js**: الإصدار 18 أو أحدث (`node -v`)
- **npm**: الإصدار 9 أو أحدث (`npm -v`)
- **PostgreSQL**: الإصدار 14 أو أحدث يعمل محلياً (`psql --version`)

### 2. تثبيت الحزم (Install Dependencies)
من المجلد الرئيسي للمشروع:
```bash
# تثبيت كافة حزم الخادم والواجهة بالاعتماد على npm workspaces
npm install
```

### 3. إعداد قاعدة البيانات ومتغيرات البيئة (Database & Environment Variables)
1. إنشاء قاعدة بيانات فارغة في خادم PostgreSQL باسم `blood_network`:
```sql
CREATE DATABASE blood_network;
```

2. نسخ ملف متغيرات البيئة النموذجي داخل مجلد `server`:
```bash
# لأنظمة Linux / macOS:
cp server/.env.example server/.env

# لأنظمة Windows (PowerShell):
Copy-Item server/.env.example server/.env
```

3. تعديل القيم داخل ملف `server/.env`:
- **`DATABASE_URL`**: رابط الاتصال بقاعدة البيانات المحلية بالصيغة:
  ```env
  DATABASE_URL="postgresql://USER:***@localhost:5432/blood_network?schema=public"
  ```
  *(استبدل `USER` باسم مستخدم PostgreSQL المحلي لديك، و `***` بكلمة المرور الخاصة بك)*.
- **`PORT`**: منفذ تشغيل الخادم (الافتراضي: `5000`).
- **`CLIENT_URL`**: رابط تطبيق الواجهة المسموح له بطلبات CORS (الافتراضي: `http://localhost:5173`).
- **`JWT_SECRET`**: مفتاح تشفير وتوقيع رموز JWT (يحتوي قيمة افتراضية صالحة لبيئة التطوير).
- **`SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM`** *(اختياري في التطوير ومطلوب للإرسال الحقيقي)*: إعدادات خادم البريد لإرسال رموز التحقق واستعادة كلمة المرور؛ عند تركها فارغة في بيئة التطوير يُطبع الرمز في طرفية الخادم وتظهر معاينة له في الواجهة.

### 4. تطبيق التهجير وتوليد عميل Prisma (Database Migrations & Client Generation)
لمن يسحب المشروع لأول مرة، أمر تطبيق ملفات التهجير الجاهزة على قاعدة البيانات هو `prisma migrate deploy`:
من المجلد الرئيسي للمشروع:
```bash
# تطبيق كافة التهجيرات المعتمدة
npm run db:deploy

# توليد Prisma Client للخادم عند الحاجة (أو بعد تحديث schema.prisma)
npm run db:generate --workspace=server
```
*(أو من داخل مجلد `server`: `npm run db:deploy` و`npm run db:generate`)*

> [!WARNING]
> **تنبيه لنظام Windows (خطأ `EPERM`):**  
> قد يفشل الأمر `npm run db:generate --workspace=server` (أو `npm run db:generate` من داخل `server`) بخطأ `EPERM` إذا كان خادم التطوير المحلي يعمل ويقفل ملف المحرك؛ لذا **أوقف الخادم المحلي أولًا** ثم أعد تشغيل الأمر.

> [!NOTE]
> **متى يُستعمل `npm run db:migrate` (`prisma migrate dev`)؟**  
> يُستعمل أمر `npm run db:migrate` **فقط وحصراً عند قيام المطور بتعديل ملف `server/prisma/schema.prisma`** لإنشاء وتوليد ملف تهجير جديد وتطبيقه في بيئة التطوير المحلية. أما عند سحب المشروع لأول مرة أو تشغيله على خادم/قاعدة قائمة، فالأمر المعتمد هو `npm run db:deploy` (`prisma migrate deploy`).

### 5. بذر البيانات الأولية (Database Seeding)
من المجلد الرئيسي للمشروع:
```bash
# بذر كافة البيانات: الولايات الـ 58، الإعدادات الافتراضية، المشرف العام، والمؤسسات والمتبرعين التجريبيين
npm run db:seed
```
*(أو من داخل مجلد `server`: `npm run db:seed`)*

> **ملاحظة:** سكربت البذر مصمم بنمط متكرر آمن (Idempotent عبر `upsert`)، بحيث يمكن إعادة تشغيله في أي وقت دون تكرار البيانات أو حدوث تعارض.

#### 💡 قاعدة قديمة فيها 3 ولايات فقط؟ شغّل `npm run db:seed:wilayas`
إذا كانت لديك قاعدة بيانات سابقة أُنشئت في مرحلة قديمة وتحتوي على 3 ولايات فقط، أو أردت زرع/تحديث بيانات الولايات الـ 58 وحدها دون بذر مستخدمين أو مؤسسات تجريبية ودون المساس بأي جدول آخر (لا المستخدمين ولا المؤسسات ولا المخزون ولا الجيران):
```bash
# من المجلد الرئيسي للمشروع:
npm run db:seed:wilayas

# أو من داخل مجلد server:
npm run db:seed:wilayas
```
يقوم هذا السكربت بعملية `upsert` لجدول الولايات فقط: يضيف الولايات الناقصة، ويحدّث الاسمين العربي واللاتيني للولايات القائمة.

### 6. تشغيل بيئة التطوير والبناء (Development & Build)
- **تشغيل الخادم والواجهة معاً بالتزامن:**
  ```bash
  npm run dev
  ```
- **أو تشغيل كل طرف على حدة في نافذة طرفية مستقلة:**
  ```bash
  # تشغيل خادم الواجهة البرمجية (API) على http://localhost:5000
  npm run dev:server

  # تشغيل واجهة المستخدم (Vite SPA) على http://localhost:5173
  npm run dev:client
  ```
- **بناء الخادم والواجهة للتحقق من `TypeScript` و`Vite`:**
  ```bash
  npm run build
  ```

---

## 👥 حسابات الدخول التجريبية (Demo Accounts)

> [!NOTE]
> كلمات المرور الخاصة بالحسابات التجريبية موضحة ومحددة داخل كود البذر في `server/prisma/seed.ts` (كلمات مرور افتراضية خاصة ببيئة التطوير والاختبار المحلي فقط).

| الدور (Role) | البريد الإلكتروني | المؤسسة / المنطقة | فصيلة الدم |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@bloodnetwork.dz` | المنصة المركزية | - |
| **Org Manager** | `manager.cts@bloodnetwork.dz` | CTS - CHU Ibn Badis (Constantine) | - |
| **Org Staff** | `staff.didouche@bloodnetwork.dz` | EPH Didouche Mourad (Constantine) | - |
| **Org Staff** | `staff.mila@bloodnetwork.dz` | EPH Frères Maghlaoui (Mila) | - |
| **Donor** | `aminzouaghi52@gmail.com` | ميلة (حساب المتبرع التجريبي في لوحة الدخول) | **A+** |
