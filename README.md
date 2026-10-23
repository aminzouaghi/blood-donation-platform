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
│   │   ├── schema.sql           # كود PostgreSQL النقي (Enums, Constraints, Haversine)
│   │   └── seed.ts              # بيانات البداية التجريبية (Constantine & Mila)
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

## 🚀 أوامر الإعداد والتشغيل (Setup Commands)

### 1. المتطلبات الأساسية
- **Node.js**: الإصدار 18 أو أحدث (`node -v`)
- **npm**: الإصدار 9 أو أحدث (`npm -v`)
- **PostgreSQL**: الإصدار 14 أو أحدث شغال محلياً

### 2. تثبيت الحزم (Dependencies)
من المجلد الرئيسي للمشروع (`blood-network`):
```bash
# تثبيت كافة حزم الخادم والواجهة بضغطة واحدة عبر Workspaces
npm install
```

### 3. إعداد قاعدة البيانات ومتحولات البيئة
1. قم بإنشاء قاعدة بيانات فارغة في PostgreSQL باسم `blood_network`:
```sql
CREATE DATABASE blood_network;
```
2. انسخ ملف المتغيرات داخل مجلد `server`:
```bash
cp server/.env.example server/.env
# على ويندوز (PowerShell):
Copy-Item server/.env.example server/.env
```
3. عدّل رابط `DATABASE_URL` في `server/.env` ليتطابق مع اسم المستخدم وكلمة مرور PostgreSQL الخاصة بك:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/blood_network?schema=public"
```

### 4. تطبيق التهجير (Migration) وبذر البيانات (Seeding)
```bash
# توليد الجداول والقيود عبر Prisma
npm run db:migrate

# أو تطبيق ملف SQL النقي مباشرة في حال الرغبة:
# psql -U postgres -d blood_network -f server/prisma/schema.sql

# بذر البيانات التجريبية (قسنطينة وميلة)
npm run db:seed
```

### 5. تشغيل بيئة التطوير
```bash
# تشغيل الخادم والواجهة معاً بالتزامن
npm run dev

# أو تشغيل كل طرف على حدة:
npm run dev:server   # يعمل على http://localhost:5000
npm run dev:client   # يعمل على http://localhost:5173
```

---

## 👥 الحسابات التجريبية (Seed Accounts)

كلمة المرور لجميع الحسابات التجريبية هي: `Password123!`
(باستثناء المشرف العام: `AdminPassword123!`)

| الدور (Role) | البريد الإلكتروني | المؤسسة / المنطقة | فصيلة الدم |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@bloodnetwork.dz` | المنصة المركزية | - |
| **Org Manager** | `manager.cts@bloodnetwork.dz` | CTS - CHU Ibn Badis (Constantine) | - |
| **Org Staff** | `staff.didouche@bloodnetwork.dz` | EPH Didouche Mourad (Constantine) | - |
| **Org Staff** | `staff.mila@bloodnetwork.dz` | EPH Frères Maghlaoui (Mila) | - |
| **Donor** | `karim.onegat@example.dz` | قسنطينة (زواغي سليمان - مؤهل) | **O-** (Universal) |
| **Donor** | `amina.opos@example.dz` | قسنطينة (علي منجلي - غير مؤهل مؤقتاً) | **O+** |
| **Donor** | `yassine.apos@example.dz` | قسنطينة (حامة بوزيان - مؤهل) | **A+** |
| **Donor** | `nadia.bneg@example.dz` | ميلة (وسط المدينة - لم تتبرع سابقاً) | **B-** |
| **Donor** | `samir.abpos@example.dz` | ميلة (شلغوم العيد - غير متاح حالياً) | **AB+** |
