<p align="center">
  <img src="./client/src/assets/nabd-logo.png" alt="Nabd — Together to Save Lives" width="220" />
</p>

<p align="center">
  <a href="./README.ar.md">العربية</a> | <strong>English</strong>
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

# Nabd (نبض) | Blood Donation Coordination Platform (Algeria)

A digital coordination platform connecting hospitals, Blood Transfusion Centers (`CTS`), and blood donors across Algeria's 58 wilayas.

<p align="center">
  <img src="docs/screenshots/mockup.webp" alt="Nabd Multi-Device Responsive Preview" width="820" />
</p>

## 💡 Quick Overview

- **The Problem:** Delays and fragmentation when coordinating urgent blood requests and locating compatible blood units or eligible donors across health facilities.
- **Who It's For:** Hospitals, Blood Transfusion Centers (`CTS`), blood donors, and platform administrators across Algeria's 58 wilayas.
- **Key Features:** Live 8-blood-type stock management, 4-round geographic matching & automated escalation, in-app & email alerts (with OTP verification), and role-based analytics dashboards.

> [!IMPORTANT]
> **Disclaimer & Scope:** **Nabd** is an **experimental MVP digital coordination and communication tool**—it is not production-ready or medically certified, and it does not replace official clinical screening or medical procedures at hospitals and blood centers. All current constants (`RBC_COMPATIBILITY_MAP`, `90`-day minimum donation interval, `25`-donor cap per round, stock thresholds, request limits, and phone reveal rate limits) are **initial platform assumptions** subject to review with qualified health authorities.

---

## 🖼️ Application Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/01-landing.jpg" alt="Landing page"/></td>
    <td><img src="docs/screenshots/02-donor-dashboard.png" alt="Donor dashboard"/></td>
  </tr>
  <tr>
    <td align="center"><b>Landing Page</b></td>
    <td align="center"><b>Donor Dashboard</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/03-org-dashboard.png" alt="Organization dashboard"/></td>
    <td><img src="docs/screenshots/04-blood-stock.png" alt="Blood stock management"/></td>
  </tr>
  <tr>
    <td align="center"><b>Organization Dashboard</b></td>
    <td align="center"><b>Blood Stock Management</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-create-request.jpg" alt="Create blood request"/></td>
    <td><img src="docs/screenshots/06-admin-analytics.png" alt="Admin analytics"/></td>
  </tr>
  <tr>
    <td align="center"><b>Create Blood Request</b></td>
    <td align="center"><b>Admin Analytics</b></td>
  </tr>
</table>

---

## 📌 Project Status

### Implemented Milestones (Steps 1–10 + Brand & UI Overhaul)
- **Step 1:** Monorepo setup, PostgreSQL + Prisma schema (`calculate_distance_km` SQL Haversine function and `CHECK` constraints), and seeding for all 58 wilayas and demo accounts.
- **Step 2:** Authentication (`JWT` & `bcryptjs`), RBAC user roles, donor profile, 90-day recovery interval calculation, and real-time availability toggle.
- **Step 3:** Health organization registration (`HOSPITAL` and `CTS`), Super Admin verification / suspension / soft-archiving / restoration workflows, and organization staff management.
- **Step 4:** Live blood stock management for all 8 blood types (atomic `delta` increments/decrements, manager-only `set` inventory adjustments with mandatory reason, audit logs, and low/stale stock indicators).
- **Step 5:** Blood request creation and reason-required cancellation with `FOR UPDATE` locking to prevent duplicate open requests for the same `(organization, bloodType)`.
- **Step 6:** Internal server-side geographic matching service (`matching.service.ts`) for Rounds 1 and 2 with no public HTTP exposure to protect donor privacy.
- **Step 7A (Donor Alerts & Responses):** Idempotent donor alert dispatch (capped at 25 donors/round with manual retry via `POST /api/blood-requests/:id/alerts/dispatch`), donor inbox with accept/decline and permanent consent withdrawal, audited donor phone reveal (`20` requests / `15` min per user), and unified `UTC` SQL time comparisons.
- **Step 7B (Organization Alerts, Offers & Reservations):** Net available stock deduction for active `RESERVED` offers during matching, matched organization alerting, incoming org alerts inbox (`OFFERED` / `REJECTED`), 60-minute offer reservations (`RESERVED`) without premature physical stock deduction, and automatic offer release + notification upon request cancellation.
- **Step 8 (Auto-Escalation & Rounds 3–4):** Round 3 neighbor-wilaya matching via `wilaya_neighbors` (with automatic `100 km` fallback via `round_3_radius_km`), Round 4 national organization-only matching (`0` donors), and `node-cron` periodic scheduler (`escalation.service.ts`) to expire stale reservations (`EXPIRED`) and escalate rounds `1 -> 2 -> 3 -> 4`.
- **Step 9 (Receipt Confirmation, Donation Recording & Closing):** Physical receipt confirmation for reserved org offers (`POST .../confirm`) with atomic `blood_stock` deduction, donor donation confirmation (`POST .../confirm-donation`) recording `donations` and updating `last_donation_date`, automatic transition to `FULFILLED` with remaining offer cleanup, and request closing (`PATCH .../close` -> `CLOSED`) only once fulfilled.
- **Step 10 (Super Admin Monitoring & End-to-End Verification):** Read-only `GET /api/admin/blood-requests` endpoint and `AdminBloodRequestsPanel` UI (aggregate counts and statuses with zero donor PII exposure), plus automated isolated test-database verification.
- **Brand & UI Overhaul (Nabd / نبض):**
  - Rebranded the platform to **Nabd (نبض)** with an official logo ([nabd-logo.png](./client/src/assets/nabd-logo.png)) and vector pulse-droplet browser favicon ([favicon.svg](./client/public/favicon.svg)).
  - Added a dedicated public **Landing Page** ([LandingPage.tsx](./client/src/pages/LandingPage.tsx)) at `/` featuring a Hero showcase, 3-pillar trust strip, how-it-works flow, donor & organization sections, privacy principles, interactive FAQ accordion, and footer.
  - Redesigned authentication pages ([LoginPage.tsx](./client/src/pages/LoginPage.tsx), [DonorRegisterPage.tsx](./client/src/pages/DonorRegisterPage.tsx), [OrgRegisterPage.tsx](./client/src/pages/OrgRegisterPage.tsx)) with a responsive RTL split-panel layout (`primary-800` / `primary-700`).
  - Reorganized all role dashboards behind a responsive RTL sidebar layout ([DashboardLayout.tsx](./client/src/components/dashboard/DashboardLayout.tsx)) synced with `?tab=` URL search params to cleanly separate workflows for Super Admins, Organizations, and Donors.

- **Security, UX & Analytics Enhancements:**
  - **Email OTP Verification:** 6-digit email verification (`EmailVerificationCode` + `nodemailer`) required for donor and organization registration via `POST /api/auth/send-registration-code`.
  - **Forgot & Reset Password:** Dedicated `/forgot-password` flow backed by `POST /api/auth/forgot-password`, `POST /api/auth/verify-reset-code`, and `POST /api/auth/reset-password`.
  - **Donor Profile Editing:** Donors can update their wilaya, phone number, and geolocation coordinates from the "Profile & Privacy" tab.
  - **Time-Window Filtering & Pagination:** Default non-cancelled view, time-range filter (`3 / 7 / 30 days / All`), and pagination (`10` items/page) for both Super Admin and Organization blood request panels.
  - **Receipt Disposition Choice:** `ConfirmReceiptDialog` lets receiving organizations choose between **Direct Use** (default) or **Add to Stock** (atomically incrementing their `blood_stock` and logging `STOCK_INCREMENTED`).
  - **Admin & Organization Overview & Analytics:** Dedicated Overview tab (`GET /api/admin/analytics`) displaying smooth monotone cubic spline charts (`chartPaths.ts`) for daily organization registrations, blood requests, facility splits, and top requested blood types, alongside `OrgAnalyticsSection` (8-blood-type stock bar chart + 14-day activity curve), plus compact balanced auth/registration layouts (`max-w-[780px]`).
  - **30-Day Donor Account Soft-Delete & Recovery:** In-profile account deletion (`DELETE /api/auth/me`) that immediately disables donor availability, allows account restoration via login within 30 days (`POST /api/auth/restore-account`), and automatically purges expired accounts after 30 days via `accountDeletion.service.ts`.
  - **In-App Password Change:** Authenticated `PATCH /api/auth/change-password` endpoint and shared `ChangePasswordSection` UI in both Donor and Organization dashboards with current-password verification and `PASSWORD_CHANGED` audit logging.
  - **Production Email Delivery via Brevo HTTPS API:** Added `BREVO_API_KEY` HTTPS transport (alongside `SMTP` with safe connection timeouts) in `email.service.ts` for fast, reliable OTP and donor alert email delivery in production.
  - **SEO & Cloud Deployment:** Configured Open Graph/SEO metadata, `robots.txt`, `sitemap.xml`, Google Search Console verification, `VITE_API_URL`, `VITE_SHOW_DEMO_ACCOUNTS`, `vercel.json` SPA rewrites, and `trust proxy` for live deployment across **Vercel + Render + Neon**.

### Explicit Limitations & Scope
- **In-app & email alerts:** Email (SMTP) is used for registration OTP verification, password recovery, and notifying eligible opt-in donors of matching blood requests; SMS and mobile push notifications are not sent.
- **Experimental MVP:** Automated browser E2E tests are not yet implemented, and clinical/operational constants (`RBC_COMPATIBILITY_MAP`, 90-day interval, 25-donor cap) remain configurable initial defaults.

*(For complete architectural decisions and design tokens, see [PROJECT_CONTEXT.en.md](./PROJECT_CONTEXT.en.md) and [DESIGN_SYSTEM.en.md](./DESIGN_SYSTEM.en.md)).*

---

## 📁 Monorepo Folder Structure

```text
blood-network/
├── client/                      # Frontend SPA (React + TypeScript + Vite + Tailwind CSS)
│   ├── public/
│   │   └── favicon.svg          # Nabd browser tab icon
│   ├── src/
│   │   ├── assets/              # Visual assets: nabd-logo.png, blood-pack.png, donor-care.png
│   │   ├── components/          # Components: bloodRequest/, dashboard/ (incl. DashboardLayout), donorAlerts/, orgAlerts/, stock/, ui/, Navbar, ProtectedRoute
│   │   ├── context/             # Session & auth context (AuthContext.tsx)
│   │   ├── lib/                 # API clients, formatters, Arabic error translators, wilaya helpers
│   │   ├── pages/               # Pages: LandingPage, LoginPage, DonorRegisterPage, OrgRegisterPage, DashboardPage
│   │   ├── types/               # TypeScript domain interfaces
│   │   ├── App.tsx              # Application router (/ renders LandingPage)
│   │   └── main.tsx             # Application entry point
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                      # Backend REST API (Node.js + Express + TypeScript Strict)
│   ├── prisma/
│   │   ├── migrations/          # 9 version-controlled Prisma migrations
│   │   ├── schema.prisma        # Prisma ORM schema
│   │   ├── schema.sql           # Pure PostgreSQL DDL (reference + calculate_distance_km)
│   │   ├── seed.ts              # Seed script (58 wilayas, settings, demo accounts)
│   │   └── seed-wilayas.ts      # Standalone 58-wilaya upsert seed script
│   ├── src/
│   │   ├── controllers/         # auth, organization, stock, bloodRequest, donorAlert, orgAlert
│   │   ├── lib/                 # prisma, jwt, bloodCompatibility, sqlTime (UTC)
│   │   ├── middleware/          # auth (RBAC), validate, rateLimiter, errorHandler
│   │   ├── routes/              # auth, organization, stock, bloodRequest, donorAlert, orgAlert, admin
│   │   ├── schemas/             # Zod validation schemas
│   │   ├── services/            # matching, bloodRequest, alertDispatch, escalation, donorAlert, donorResponse, orgAlert, orgResponse
│   │   ├── types/               # auth.types, matching.types, express.d.ts
│   │   └── index.ts             # Express server entry point
│   ├── .env.example             # Sample environment variables
│   ├── package.json
│   └── tsconfig.json            # TypeScript strict configuration
├── DESIGN_SYSTEM.md             # Unified medical design system reference (Arabic)
├── DESIGN_SYSTEM.en.md          # Unified medical design system reference (English)
├── PROJECT_CONTEXT.md           # Architecture & engineering decisions document (Arabic)
├── PROJECT_CONTEXT.en.md        # Architecture & engineering decisions document (English)
├── .gitignore
├── package.json                 # Root npm workspaces manifest
├── README.md                    # Arabic documentation
└── README.en.md                 # English documentation
```

---

## 🚀 Local Setup

### 1. Prerequisites
- **Node.js**: v18 or higher (`node -v`)
- **npm**: v9 or higher (`npm -v`)
- **PostgreSQL**: v14 or higher running locally (`psql --version`)

### 2. Install Dependencies
From the repository root:
```bash
npm install
```

### 3. Database & Environment Variables
1. Create an empty PostgreSQL database named `blood_network`:
```sql
CREATE DATABASE blood_network;
```

2. Copy the example environment file in `server/`:
```bash
# Linux / macOS:
cp server/.env.example server/.env

# Windows (PowerShell):
Copy-Item server/.env.example server/.env
```

3. Update `server/.env`:
- **`DATABASE_URL`**:
  ```env
  DATABASE_URL="postgresql://USER:***@localhost:5432/blood_network?schema=public"
  ```
- **`PORT`**: Server port (default: `5000`).
- **`CLIENT_URL`**: Allowed CORS frontend origin (default: `http://localhost:5173`).
- **`JWT_SECRET`**: JWT signing secret (comes with a valid development default).
- **`SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM`** *(optional in dev; required for real email delivery)*: SMTP credentials for sending registration OTPs and password reset codes; when omitted in development, the code is logged to the server console and shown as a dev preview in the UI.

### 4. Database Migrations & Prisma Client
From the repository root:
```bash
# Apply all committed migrations
npm run db:deploy

# Generate Prisma Client when needed (or after modifying schema.prisma)
npm run db:generate --workspace=server
```
*(Or from inside `server/`: `npm run db:deploy` and `npm run db:generate`)*

> [!WARNING]
> **Windows `EPERM` Notice:**  
> Running `npm run db:generate --workspace=server` while the dev server is running may fail with `EPERM` because the engine binary is locked. **Stop the local server first**, then re-run the command.

> [!NOTE]
> **When to use `npm run db:migrate` (`prisma migrate dev`)?**  
> Use `npm run db:migrate` **only when editing `server/prisma/schema.prisma`** to generate a new migration locally. For initial setup or existing databases, always use `npm run db:deploy`.

### 5. Database Seeding
From the repository root:
```bash
# Seed all 58 wilayas, default settings, Super Admin, and demo organizations/donors
npm run db:seed
```
*(Idempotent via `upsert`—safe to re-run anytime without duplicating records.)*

#### Updating Wilayas Only (`npm run db:seed:wilayas`)
If you have an older database containing only 3 wilayas and want to upsert all 58 wilayas without touching users, organizations, stock, or neighbors:
```bash
npm run db:seed:wilayas
```

### 6. Development & Build
- **Run both backend and frontend concurrently:**
  ```bash
  npm run dev
  ```
- **Or run separately:**
  ```bash
  # Backend API on http://localhost:5000
  npm run dev:server

  # Frontend Vite SPA on http://localhost:5173
  npm run dev:client
  ```
- **Build both `server` and `client` (`tsc` + `vite build`):**
  ```bash
  npm run build
  ```

---

## 👥 Demo Accounts (Development Only)

> [!NOTE]
> Demo account passwords are defined inside `server/prisma/seed.ts` for local development and testing only.

| Role | Email | Organization / Area | Blood Type |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@bloodnetwork.dz` | Central Platform | - |
| **Org Manager** | `manager.cts@bloodnetwork.dz` | CTS - CHU Ibn Badis (Constantine) | - |
| **Org Staff** | `staff.didouche@bloodnetwork.dz` | EPH Didouche Mourad (Constantine) | - |
| **Org Staff** | `staff.mila@bloodnetwork.dz` | EPH Frères Maghlaoui (Mila) | - |
| **Donor** | `aminzouaghi52@gmail.com` | Mila (Quick-login Demo Donor) | **A+** |
