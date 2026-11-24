# منصة شبكة الدم | Blood Network (Algeria)

منصة تنسيق رقمية للتبرع بالدم بين المستشفيات، مراكز حقن الدم (CTS)، والمتبرعين في الجزائر.

---

## 📁 هيكل المشروع (Monorepo Folder Structure)

```text
blood-network/
├── client/                      # Frontend (React + TypeScript + Vite)
│   ├── public/
│   ├── src/
│   │   ├── App.tsx              # المكون الرئيسي
│   │   └── main.tsx             # نقطة الدخول للتطبيق
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                      # Backend (Node.js + Express + TypeScript)
│   ├── prisma/
│   │   ├── schema.prisma        # هيكل Prisma ORM
│   │   ├── schema.sql           # كود PostgreSQL النقي (DDL المرجعي ودالة Haversine)
│   │   ├── seed.ts              # بيانات البذر (الولايات الـ 58، الإعدادات، الحسابات التجريبية)
│   │   └── migrations/          # سجل تهجير قاعدة البيانات المنضبط بالإصدارات
│   ├── src/
│   │   └── index.ts             # خادم Express الأولي ونقطة الفحص
│   ├── .env.example             # متغيرات البيئة النموذجية
│   ├── package.json
│   └── tsconfig.json            # إعدادات TypeScript بالنمط الصارم (Strict Mode)
├── .gitignore
├── package.json                 # ملف الـ Workspaces المشترك لإدارة المشروع ككل
└── README.md
```

---

## 🚀 التشغيل المحلي (Local Setup)

خطوات دقيقة لتشغيل المشروع محلياً عند سحبه لأول مرة:

### 1. المتطلبات الأساسية (Prerequisites)
- **Node.js**: الإصدار 18 أو أحدث (`node -v`)
- **npm**: الإصدار 9 أو أحدث (`npm -v`)
- **PostgreSQL**: الإصدار 14 أو أحدث يعمل محلياً (`psql --version`)

### 2. تثبيت الحزم (Install Dependencies)
من المجلد الرئيسي للمشروع (`blood-network`):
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

### 4. تطبيق التهجير (Database Migrations)
لمن يسحب المشروع لأول مرة، أمر تطبيق ملفات التهجير الجاهزة على قاعدة البيانات هو `prisma migrate deploy`:
من المجلد الرئيسي للمشروع:
```bash
# تطبيق كافة التهجيرات المعتمدة
npm run db:deploy
```
*(أو من داخل مجلد `server`: `npm run db:deploy`)*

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

### 6. تشغيل بيئة التطوير (Development Server)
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
| **Donor** | `karim.onegat@example.dz` | قسنطينة (زواغي سليمان - مؤهل) | **O-** |
| **Donor** | `amina.opos@example.dz` | قسنطينة (علي منجلي - غير مؤهل مؤقتاً) | **O+** |
| **Donor** | `yassine.apos@example.dz` | قسنطينة (حامة بوزيان - مؤهل) | **A+** |
| **Donor** | `nadia.bneg@example.dz` | ميلة (وسط المدينة - لم تتبرع سابقاً) | **B-** |
| **Donor** | `samir.abpos@example.dz` | ميلة (شلغوم العيد - غير متاح حالياً) | **AB+** |
