[العربية](./PROJECT_CONTEXT.md) | **English**

# Project Context & Architecture | PROJECT_CONTEXT.en.md
## Nabd (نبض) — Blood Donation Coordination Platform (Algeria)

> **Comprehensive Engineering Reference:** Summarizes platform goals, adopted architecture, all 39 engineering decisions and rejected alternatives, coding conventions, completed work (Steps 1–10 plus the Nabd rebrand & UI overhaul), permanent security/design invariants, and known limitations. *(Note: Step 7 covers in-app inbox alerting only without external SMS/email channels; demo credentials are never stored in this document.)*

---

## 1. Platform Scope & Goals

* **Core Objective:** A digital platform for coordinating blood donations in Algeria during shortages or emergencies by dispatching concurrent, geographically expanding rounds of alerts to hospitals, Blood Transfusion Centers (`CTS`), and compatible donors.
* **Strict Regulatory Principle:** Nabd is **strictly a coordination and communication tool**. It does not replace official clinical screening, cross-matching, or medical procedures at hospitals and `CTS` centers.
* **No Medical/Patient Data:** Recording patient names, medical file numbers, or clinical diagnoses is strictly prohibited. A blood request contains only: required blood type, number of units, urgency level, and requesting organization.
* **Actors & Roles:**
  1. `SUPER_ADMIN`: Platform super administrator—reviews/verifies/suspends/archives health organizations and monitors platform-wide requests and audit logs.
  2. `ORG_MANAGER`: Organization manager (Hospital or `CTS`)—manages organization profile, stock, requests, offers, and `ORG_STAFF` accounts.
  3. `ORG_STAFF`: Authorized medical staff—manages blood stock increments/decrements, creates/cancels blood requests, responds to incoming org alerts, and confirms receipt/donation.
  4. `DONOR`: Blood donor—registers blood type and location, toggles real-time availability, views 90-day interval eligibility, and accepts/declines or withdraws consent on alerts.
  5. `SYSTEM`: Automated scheduler & matching engine—evaluates geographic compatibility, dispatches alerts, expires stale reservations, and escalates rounds.

---

## 2. Technical Architecture

```text
blood-network/ (Root - npm workspaces)
├── client/                     # Frontend SPA (React 18 + TypeScript + Vite)
│   ├── public/
│   │   └── favicon.svg         # Nabd droplet pulse browser icon
│   ├── src/
│   │   ├── assets/             # nabd-logo.png, blood-pack.png, donor-care.png
│   │   ├── components/         # Navbar, ProtectedRoute, UI components, dashboard/ (incl. DashboardLayout)
│   │   ├── context/            # AuthContext (State, Session Restore, User Normalization)
│   │   ├── lib/                # apiFetch (HTTP Client with Bearer token injection)
│   │   ├── pages/              # LandingPage, LoginPage, DonorRegisterPage, OrgRegisterPage, DashboardPage
│   │   └── types/              # auth.ts, shared domain interfaces
│   └── vite.config.ts          # Vite proxy to backend API (/api -> localhost:5000)
└── server/                     # Backend REST API (Node.js + Express + TypeScript Strict)
    ├── prisma/
    │   ├── schema.prisma       # Prisma ORM Data Model
    │   ├── schema.sql          # PostgreSQL Pure DDL (Enums, Constraints, Haversine Function)
    │   ├── seed.ts             # Seed script (Wilayas, Settings, SuperAdmin, Hospitals, Donors)
    │   └── migrations/         # Version-controlled database migrations
    └── src/
        ├── controllers/        # auth, organization, stock, bloodRequest, donorAlert, orgAlert
        ├── lib/                # prisma.ts (Singleton), jwt.ts, bloodCompatibility.ts, sqlTime.ts
        ├── middleware/         # auth.ts (RBAC), validate.ts (Zod), rateLimiter.ts, errorHandler.ts
        ├── routes/             # auth, organization, stock, bloodRequest, donorAlert, orgAlert, admin
        ├── schemas/            # Zod validation schemas
        ├── services/           # matching, bloodRequest, alertDispatch, escalation, donorAlert, donorResponse, orgAlert, orgResponse
        ├── types/              # auth.types.ts, matching.types.ts, express.d.ts
        └── index.ts            # Express server entry point
```

### Tech Stack
* **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router DOM v6.
* **Backend:** Node.js, Express, TypeScript (Strict Mode: `noImplicitAny`, `strictNullChecks`).
* **Database:** PostgreSQL 14+, Prisma ORM 5.x.
* **Geographic Matching:** Pure SQL `calculate_distance_km` Haversine function inside PostgreSQL.
* **Auth & Security:** JWT, `bcryptjs`, Rate Limiting, Zod Validation, Audit Logging.
* **Scheduling:** `node-cron` for round escalation and expiring 60-minute offer reservations.

---

## 3. Adopted Engineering Decisions & Rejected Alternatives

| # | Adopted Decision | Rejected Alternative | Rationale |
| :- | :--- | :--- | :--- |
| **1** | **Monorepo with npm Workspaces** | Separate multi-repo setup | Shared domain types, single-command full-stack dev environment, no version drift. |
| **2** | **SQL Haversine Function (`calculate_distance_km`)** | 1) Mandatory PostGIS extension in MVP.<br>2) Computing distances in Node.js memory. | Avoids PostGIS setup friction on Windows dev environments while preventing OOM/slow scans in Node.js. |
| **3** | **Separate `users` and 1-to-1 `donors` table** | Single merged users table | Preserves data normalization and avoids null donor columns on staff/admin accounts. |
| **4** | **Org Offer Lifecycle (`offered -> reserved -> confirmed`) with 60-min TTL** | Counting offers as confirmed immediately | Hospitals may cancel or face logistics issues; temporary 60-min reservations allow rapid escalation if unconfirmed. |
| **5** | **Round 4 (National): Organizations Only (`CTS` & Hospitals)** | Alerting donors nationwide across all 58 wilayas | Avoids spamming donors hundreds of km away and focuses national efforts on major blood centers capable of cold-chain transport. |
| **6** | **DB Unique Constraint `UNIQUE(request_id, recipient_type, recipient_id)`** | Code-level duplicate checks only | Prevents race-condition duplicate alerts during concurrent escalation sweeps. |
| **7** | **Mandatory Cancellation Reason + Notify Accepted Responders** | Silent request cancellation | Respects committed donors and organizations by informing them clearly when demand ends. |
| **8** | **Atomic Org + Manager Registration (`$transaction`)** | Two-step unlinked manager/org creation | Prevents orphan user accounts if a failure occurs mid-registration. |
| **9** | **Auto-Initialize 8 Blood Stock Rows (`0`) on Org Verification** | Leaving `blood_stock` empty until staff edits | Prevents `NULL` edge cases in matching queries and streamlines Step 4 UI. |
| **10** | **Block Blood Request Creation for Unverified Organizations** | Allowing requests with an "unverified" badge | Eliminates security/legal risks of fake requests from unvetted entities. |
| **11** | **Soft Delete / Archive Organizations (`archivedAt`, `archiveReason`) + Restore** | Physical `DELETE /organizations/:id` | Organizations link to users, stock, requests, and audit logs; hard deletion breaks referential integrity and medical accountability. |
| **12** | **Distinct `suspendedAt DateTime?` Field for Lifecycle Separation** | Relying solely on `isVerified` or complex Enum migration | Cleanly distinguishes: 1) `pending` (`!isVerified && !suspendedAt && !archivedAt`), 2) `verified` (`isVerified`), 3) `suspended` (`!isVerified && suspendedAt`), 4) `archived` (`archivedAt != null`) with zero backfill. |
| **13** | **Strict Stock Permissions & Ban on `PUT batch`** | Allowing `ORG_STAFF` to `set` stock, `PUT batch`, or `SUPER_ADMIN` edits | Restricts stock mutations to verified, unarchived org members (`403` for `SUPER_ADMIN`/`DONOR`/other orgs). Staff/managers can use `delta`; only `ORG_MANAGER` can use `set` with a mandatory reason. |
| **14** | **Dedicated Stock Routes & Default Zod Bounds** | Single generic endpoint or client-computed balance | `GET /api/organizations/:id/stock` and `PATCH .../stock/:bloodType` (`delta` ∈ `[-500, 500] \ {0}`, `set` ∈ `[0, 9999]`, `reason` ≤ 200 chars mandatory for `set`), tracking `last_updated_by_user_id`. |
| **15** | **Atomic Decrement & Lazy Upsert Without Backfill** | Check-then-update or forced backfill on decrement | Atomic `units_available + delta >= 0` (`409 Conflict` if insufficient or missing row); `upsert` on increments/`set` only; read normalization (`0`, `updatedAt = null`). |
| **16** | **Strict Org-State Guards & Specific `403` Codes** | Role-only checks or force-logout on every `403` | Permits edits only when `isVerified && !archivedAt`; returns `ORG_PENDING_VERIFICATION`, `ORG_SUSPENDED`, `ORG_ARCHIVED`; triggers force-logout only on `ORG_ARCHIVED`. |
| **17** | **Transactional Stock Audit Logging** | Logging after transaction commit | Writes `STOCK_INCREMENTED`, `STOCK_DECREMENTED`, `STOCK_SET` with `oldValues`, `newValues`, `delta`, and `reason` inside the same atomic transaction. |
| **18** | **Global Stock Thresholds in `app_settings` + Stale Indicator** | Per-org thresholds presented as clinical norms | Uses configurable `stock_critical_threshold = 2`, `stock_low_threshold = 5`, and `STOCK_STALE_DAYS = 7` with clear disclaimers. |
| **19** | **Presentation-Layer Distinction (`isRecorded`) for Auto-Initialized Zeros** | Making auto-initialized `0` rows `null` in DB | `updatedAt !== null && !(unitsAvailable === 0 && lastUpdatedByUserId === null)` keeps Decision 9 intact while showing unentered rows accurately in UI. |
| **20** | **Allow Suspended Orgs to Cancel Existing `OPEN` Requests** | Blocking all mutations including cancellation | Prevents deadlock where `archiveOrganization` rejects (`409`) orgs with `OPEN` requests while suspended orgs couldn't cancel them. |
| **21** | **Prevent Duplicate `OPEN` Requests via `FOR UPDATE` Row Lock** | `READ COMMITTED` check alone | Locks org row `FOR UPDATE` inside `$transaction` (also unified inside `archiveOrganization`), preventing concurrent duplicate `(org, bloodType)` requests or archive races. |
| **22** | **Independent 6 `CHECK` Constraints Migration (`20261130120000`)** | Keeping `CHECK` constraints only in manual `schema.sql` | Aligns Prisma migration chain with `schema.sql` across `blood_stock`, `blood_requests`, `org_responses`, and `donations`. |
| **23** | **Ban Free-Text Fields on Blood Requests** | Allowing optional notes field | Enforces zero patient PII strictly; `unitsNeeded` ∈ `[1, 50]` and cancellation reason ∈ `[5, 300]` chars. |
| **24** | **Internal-Only Matching Service (`matching.service.ts`) in Step 6** | Exposing HTTP route returning donor list/distances | Protects donor privacy from triangulation or bulk scraping prior to explicit donor acceptance. |
| **25** | **Code-Level `RBC_COMPATIBILITY_MAP` as Platform Default** | Database join table or claiming clinical certification | 8 fixed `BloodType` enum values need no extra join; documented as an initial default awaiting medical authority review. |
| **26** | **Server-Side Donation Interval (`90` days) Using UTC Date** | Client-only 90-day check | Enforces recovery interval server-side in matching via `(NOW() AT TIME ZONE 'UTC')::date` (at most 1-hour boundary difference vs `Africa/Algiers` UTC+1). |
| **27** | **Requesting Org Guard (`REQUESTING_ORG_INELIGIBLE`) in Matching** | Checking `status = OPEN` only | Prevents dispatching alerts on behalf of suspended/archived orgs holding legacy `OPEN` requests (per Decision 20). |
| **28** | **In-App Inbox Only With Honest Permanent Banner** | Sending unconfigured SMS/email or hiding channel absence | Both donor and org UIs clearly state that no SMS, email, or calls are sent externally. |
| **29** | **Decoupled Idempotent Dispatch Capped at 25 Donors/Round** | Dispatching inside request creation transaction or unlimited blasts | Protects request creation from dispatch failures and allows safe manual retry via `POST .../alerts/dispatch`. |
| **30** | **Audited `POST` Phone Reveal (`no-store`, 20/15min per user)** | Returning phone numbers inside `GET` responses | Requires active `ACCEPTED` response, `OPEN` request, verified unarchived org, available donor; logs `DONOR_PHONE_DISCLOSED` without storing the phone number. |
| **31** | **Permanent Donor Consent Withdrawal** | Restricting withdrawal to `OPEN` requests / verified orgs | Donors can always withdraw phone-sharing consent (`CONSENT_WITHDRAWN`) regardless of request or org status. |
| **32** | **Cancelled Request Visibility (7 Days for `ACCEPTED` Donors Only)** | Showing cancelled requests to `PENDING`/`DECLINED` donors | Implements Decision 7 politely without bothering donors who never accepted; hides card if consent is withdrawn. |
| **33** | **Unified UTC Raw SQL (`SQL_UTC_NOW`, `SQL_UTC_TODAY` in `sqlTime.ts`)** | Raw `NOW()` / `CURRENT_DATE` reading DB session timezone | Eliminates 1-hour skew between Prisma UTC `timestamp(3)` writes and local PostgreSQL session timezone (`UTC+1`). |
| **34** | **Fix `rateLimiter.ts` to Trust `req.ip` Only** | Reading spoofable `x-forwarded-for` directly | Prevents rate-limit bypass via client-spoofed headers; adds `.unref()` to cleanup timer. |
| **35** | **Deduct Active `RESERVED` Offers via `org_responses.blood_type`** | Premature stock deduction or deducting unreserved `OFFERED` rows | Computes net available stock (`units_available - active RESERVED`) accurately via composite index until physical receipt in Step 9. |
| **36** | **Ascending Org Lock Order (`ORDER BY id ASC`) + 60m Reserve + Release on Cancel** | Unordered two-org locking | Prevents PostgreSQL deadlocks on mutual org offers; `cancelBloodRequest` atomically releases `OFFERED`/`RESERVED` -> `CANCELLED` and notifies offering orgs for 7 days. |
| **37** | **Rounds 3–4 Escalation (`wilaya_neighbors` + `100 km` fallback, National Orgs Only)** | Hardcoding 58 neighbor lists or escalating fully reserved requests | `node-cron` (`*/5 * * * *`) expires stale reservations and escalates only when active reservations don't cover remaining units. |
| **38** | **Atomic Deduction on Confirm Receipt & Donation Recording -> `FULFILLED` -> `CLOSED`** | Deducting stock before receipt or closing incomplete requests | Validates unexpired `RESERVED`, atomically decrements `blood_stock`, records `donations` & updates `last_donation_date`, auto-transitions to `FULFILLED`, and enforces fulfillment before `close`. |
| **39** | **Separate Read-Only `/api/admin/blood-requests` Route for `SUPER_ADMIN`** | Opening `/api/blood-requests` to `SUPER_ADMIN` | Keeps org operations isolated (`403` for `SUPER_ADMIN`) while providing aggregate platform-wide monitoring without donor PII. |

---

## 4. Code Patterns & Conventions

1. **Naming & Language:** English identifiers (`camelCase` in TS/JS, `snake_case` in SQL/Prisma, `kebab-case` in API routes); Modern Standard Arabic for all user-facing UI and error messages.
2. **Zero Hardcoded Absolute Paths:** Relative imports (`./`, `../`) only for full Linux/Windows portability.
3. **Schema-First Validation (Zod):** Every API body/query validated via `validateBody` / `validateQuery` with Algerian phone regex, wilaya codes `1..58`, and Algeria geo bounds (`lat` ∈ `[18, 38]`, `lng` ∈ `[-9, 12]`).
4. **Audit Logging:** Sensitive mutations write `actorUserId`, `entityName`, `entityId`, `action`, and `oldValues`/`newValues` to `audit_logs`.
5. **Centralized Error Handling:** Maps Prisma `P2002` -> `409 Conflict` and `P2003` -> `400 Bad Request`.
6. **Defensive UI Normalization:** Normalizes `user.donor || user.donorProfile` inside `AuthContext`.
7. **Organization Security Invariant:** Every sensitive org endpoint verifies `isVerified && !archivedAt` on the organization, never role alone.

---

## 5. Completed Work (Steps 1–10 + Nabd Brand & UI Overhaul)

* **Step 1 (Setup & Schema):** Monorepo, Prisma + `schema.sql` (`CHECK` constraints, `calculate_distance_km`), 58 wilayas & demo seed (`seed.ts`, `seed-wilayas.ts`).
* **Step 2 (Auth & Roles):** `bcryptjs`, `JWT`, RBAC middleware, donor registration with GPS & wilaya, donor dashboard (blood type, 90-day interval, availability switch).
* **Step 3 (Org Registration & Verification):** Atomic org + manager signup, Super Admin review/verify/suspend/archive/restore workflows, `ORG_MANAGER` staff management (`ORG_STAFF`).
* **Step 4 (Live Blood Stock):** `last_updated_by_user_id`, shortage thresholds (`2`, `5`), `GET/PATCH /api/organizations/:id/stock`, `StockPanel`, `StockAdjustDialog`, `StockReadOnlyTable`, `ModalPortal`.
* **Step 5 (Blood Request Create & Cancel):** `FOR UPDATE` duplicate guard, `OPEN` request creation, mandatory-reason cancellation (allowed for suspended orgs per Decision 20), `BloodRequestPanel` & dialogs.
* **Step 6 (Internal Matching):** `RBC_COMPATIBILITY_MAP`, `findMatchesForRequest` (Rounds 1–2) using bounding box + `calculate_distance_km`, server-side 90-day UTC check, zero HTTP exposure.
* **Step 7A (Donor Alerts & Responses):** `sqlTime.ts` UTC helpers, idempotent `dispatchAlertsForRequest` (max 25/round), `/api/donor/alerts`, permanent consent withdrawal, audited `POST .../contact` phone reveal, `DonorAlertsPanel` & `RequestDonorResponsesSection`.
* **Step 7B (Org Alerts, Offers & Reservations):** `rateLimiter.ts` `req.ip` fix, net stock calculation deducting active `RESERVED` rows, `/api/org-alerts`, 60-minute `reserve`, release on cancel, `OrgAlertsPanel` & `RequestOrgResponsesSection`.
* **Step 8 (Escalation Scheduler & Rounds 3–4):** Neighbor-wilaya + `100 km` fallback matching in Round 3, national org-only Round 4, `node-cron` scheduler (`escalation.service.ts`) expiring stale reservations and escalating rounds `1->4`.
* **Step 9 (Receipt Confirmation, Donation & Closing):** `confirm` (atomic stock deduction), `confirm-donation` (records `donations` + updates `last_donation_date`), auto-transition to `FULFILLED`, and `PATCH .../close` (`CLOSED`).
* **Step 10 (Admin Monitoring & E2E):** `GET /api/admin/blood-requests`, `AdminBloodRequestsPanel`, shared `BloodRequestBadges.tsx`, and 10 automated test scripts passing against isolated test database `blood_network_test_step7b`.
* **Nabd Brand & UI Overhaul (نبض):**
  * **Rebrand & Assets:** Renamed the platform from "شبكة الدم" to **Nabd (نبض)** with official logo (`nabd-logo.png`), visual assets (`blood-pack.png`, `donor-care.png`), and vector droplet-pulse browser icon (`favicon.svg`).
  * **Landing Page (`LandingPage.tsx` at `/`):** Full DS-01 landing page featuring Hero showcase, 3-pillar trust strip, 3-step onboarding cards, dedicated Donor & Organization sections, Human-First privacy principles, interactive FAQ accordion, final burgundy CTA banner, and footer.
  * **Split Auth Pages (`LoginPage.tsx`, `DonorRegisterPage.tsx`, `OrgRegisterPage.tsx`):** Unified `max-w-5xl rounded-3xl` split cards with a solid `primary-800` right-side burgundy panel, `primary-700` inner highlight card, concentric SVG arcs, and `lg:sticky` positioning for tall registration forms.
  * **Dashboard Sidebar Navigation (`DashboardLayout.tsx` & `DashboardPage.tsx`):** Responsive RTL right-hand sidebar (`bg-surface border-e`, `bg-primary-50 text-primary-700` active state) synced with `?tab=` search params, keeping persistent headers/stats/banners visible while separating concerns for Super Admin (`المؤسسات الصحية`, `مراقبة طلبات الدم`), Organizations (`نظرة عامة`, `مخزون الدم`, `طلبات الدم`, `التنبيهات`, and `ORG_MANAGER`-only `فريق العمل`), and Donors (`نظرة عامة`, `تنبيهات التبرع`, `الملف والخصوصية`).

---

## 5.1. Permanent Architecture Rules & Invariants

### 1) Four-State Organization Lifecycle (Decisions 11 & 12)
Derived via `getOrgStatus(org)`:
1. `pending`: `!isVerified && !suspendedAt && !archivedAt`
2. `verified`: `isVerified`
3. `suspended`: `!isVerified && suspendedAt != null && !archivedAt`
4. `archived`: `archivedAt != null`

* Hard deletion of organizations is strictly forbidden; sensitive org actions always enforce `isVerified && !archivedAt` (except suspended-org cancellation per Decision 20).

### 2) Forced Logout Architecture
* Centralized via `setForceLogoutHandler` with `ApiError.handled = true`, `ForceLogoutNotice` on `LoginPage`, and strict ban on `sessionStorage` or `window.location.href` hard reloads.

### 3) Design System Invariants (DS-01)
* Strict Tailwind token usage (`tailwind.config.js`), WCAG 2.1 AA contrast (`≥ 4.5:1`), zero emojis (`lucide-react` only), RTL-first logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), `<bdi dir="ltr">` around emails/phones/blood types, `44px` minimum touch targets, and shared formatters (`formatters.ts`, `wilayas.ts`, `errors.ts`).

### 4) Pending Assumptions & Known Limitations
* `90`-day donation interval, `RBC_COMPATIBILITY_MAP`, stock thresholds (`2`/`5`, stale `7` days), request units `[1, 50]`, round-1 radius `20 km`, round-3 fallback `100 km`, `25`-donor cap, and `20/15min` phone reveal limits are initial configurable defaults—not clinically certified norms.
* No external SMS/email/push channels exist yet; alerts are in-app only.
* Phone reveal rate limits currently scope per user rather than per organization; partial unique index on `OPEN` requests and file-upload org verification documents remain deferred enhancements.

---

## 6. Roadmap Summary (Steps 4–10 Completed)

```mermaid
flowchart TD
    S4["Step 4: Live Blood Stock Management (Done)"] --> S5["Step 5: Create & Cancel Blood Requests (Done)"]
    S5 --> S6["Step 6: Internal Geographic Matching Query (Done)"]
    S6 --> S7["Step 7: In-App Alerts & Responses (7A Donors + 7B Orgs Done)"]
    S7 --> S8["Step 8: Auto-Escalation Scheduler & Rounds 3-4 (Done)"]
    S8 --> S9["Step 9: Receipt & Donation Confirmation + Closing (Done)"]
    S9 --> S10["Step 10: Admin Monitoring & Full E2E Verification (Done)"]
```

---
*Maintained as the permanent engineering reference for Nabd (نبض).*
