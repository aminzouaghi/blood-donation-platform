[العربية](./DESIGN_SYSTEM.md) | **English**

# Nabd Design System | نظام التصميم لمنصة نبض (DS-01)

> **Version:** 1.2.0 (Mathematically Audited — Updated for Nabd Branding)  
> **Last Updated:** December 2026  
> **Goal:** Unify visual identity and provide modern, clean, accessible design foundations inspired by medical interfaces and refined digital services, built RTL-first with Tailwind CSS tokens.  
> **Reference:** Exact W3C WCAG 2.1 relative luminance contrast audits, clean Bento Grid modularity, and accessibility guidelines.

---

## 1. Design Philosophy & Vibe

* **Character:** Medically trustworthy, warm and human-centered, modern, clean, and uncluttered.
* **Emotional Resonance:**
  * **For Donors:** Noble pride in helping save lives, with clarity, reassurance, and confidence in data privacy.
  * **For Medical Staff & Hospitals:** High scanning speed, highlighting critical data (blood type, shortage, urgency) without visual noise, enabling fast decisions under pressure.
* **Visual Geometry:** Bento-style modular cards with comfortable rounded corners (`rounded-2xl`), very soft shadows, crisp subtle borders, and generous breathing room.
* **RTL-First:** Designed natively for Arabic using CSS/Tailwind logical properties (`start`, `end`, `ms`, `me`, `ps`, `pe`).
* **Zero Emojis:** Exclusively uses clean, uniform outline icons from `lucide-react` to preserve medical seriousness and professionalism.

---

## 2. Color Palette Tokens

Contrast ratios were mathematically verified using the W3C WCAG 2.1 relative luminance formula:

### A. Primary Color: Warm Deep Crimson
* **Philosophy:** Inspired by pure living blood—carries human warmth and medical authority without harsh neon red or pink tones.
* **Primary Action Token (`primary-600`):** `#C8102E`
  * **Contrast on White:** **5.88:1** (passes **WCAG AA** for normal & bold text, **AAA** for large text).
* **Primary Hover Token (`primary-700`):** `#9F1239` (contrast on white: **8.02:1** — passes **AAA**).

| Token | HEX | Purpose & Usage | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `primary-50` | `#FFF1F2` | Alert backgrounds, soft blood-type badges, active sidebar item background | - |
| `primary-100` | `#FFE4E6` | Soft blood-type badge borders, light text on dark burgundy panels | **7.93:1** on `primary-800` |
| `primary-200` | `#FECDD3` | Subtle accent borders, muted numbers on dark burgundy panels | **6.77:1** on `primary-800` |
| `primary-500` | `#E11D48` | Interactive indicators & focus rings | - |
| `primary-600` **(Base)** | `#C8102E` | Primary buttons, solid blood badges, key highlights | 5.88:1 with White (AA) |
| `primary-700` | `#9F1239` | Primary hover, soft-badge text, auth inner panel surface | 8.02:1 with White (AAA) / 7.30:1 on `primary-50` |
| `primary-800` | `#881337` | Active button state, auth & CTA burgundy side panels | 8.71:1 on `primary-50` (AAA) |

---

### B. Secondary Color: Calm Medical Teal
* **Philosophy:** Represents clinical balance, healing, and reassurance; dedicated to verification, accreditation, and confirmed positive states.
* **Secondary Text & Button Token (`secondary-700`):** `#0F766E`
  * **Contrast with White:** **5.47:1** (passes **WCAG AA**; chosen over `600` to guarantee legal/WCAG compliance).
* **Icon & Decorative Accent Token (`secondary-600`):** `#0D9488`
  * Contrast with white is 3.74:1; **prohibited as a background for white text**—restricted strictly to standalone icons and decorative indicators without text.

| Token | HEX | Purpose & Usage | Verified Contrast |
| :--- | :--- | :--- | :--- |
| `secondary-50` | `#F0FDFA` | Verified organization badge backgrounds | - |
| `secondary-100` | `#CCFBF1` | Verification borders & cards | - |
| `secondary-600` | `#0D9488` | **Icons & decorative elements only (no text)** | 3.74:1 (not valid for white text) |
| `secondary-700` **(Buttons & Text)** | `#0F766E` | **Secondary button backgrounds & verification text** | 5.47:1 with White (AA) / 5.25:1 on `secondary-50` |
| `secondary-800` | `#115E59` | Secondary button hover & prominent verification text | 7.27:1 on `secondary-50` (AAA) |

---

### C. Surfaces & Backgrounds
* **App Background (`bg-app`):** `#F8FAFC` (Slate 50—eliminates harsh pure-white screen glare).
* **Card & Container Surface (`bg-surface`):** `#FFFFFF` (crisp white lifting cards over the app background).
* **Muted & Interactive Surface (`bg-surface-muted`):** `#F1F5F9` (Slate 100 for muted containers and table headers).
* **Translucent Glass (`bg-glass`):** `rgba(255, 255, 255, 0.90)` with `backdrop-blur-md` for the sticky top Navbar.

---

### D. Typography & Ink Neutrals
* **Primary Ink (`text-ink`):** `#0F172A` (Slate 900—17.85:1 on white, 17.06:1 on app bg — AAA).
* **Muted Ink (`text-ink-muted`):** `#475569` (Slate 600 for subtitles and descriptions—7.58:1 on white — AAA).
* **Helper Ink (`text-ink-helper`):** `#64748B` (Slate 500 for helper captions & timestamps—4.76:1 on white, 4.55:1 on app bg — passes AA).
* **Decorative Placeholder (`placeholder`):** `#94A3B8` (Slate 400—2.56:1; **strictly for decorative input placeholders, never for readable UI copy**).
* **Subtle Border (`border-border-subtle`):** `#E2E8F0` (Slate 200).
* **Divider Border (`border-border-divider`):** `#F1F5F9` (Slate 100).

---

### E. Semantic Status Colors

Darker shades are enforced for text to guarantee contrast ≥ 4.5:1 over tinted backgrounds, while lighter shades are reserved for icons, dots, and borders:

| Status | Text Color | Contrast on Tint | Icon & Dot | Light Tint Bg | Border |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Success** | `#047857` (Emerald 700) | **5.21:1 (AA)** | `#10B981` (Emerald 500) | `#ECFDF5` (Emerald 50) | `#A7F3D0` (Emerald 200) |
| **Warning / Pending** | `#92400E` (Amber 800) | **6.84:1 (AA)** | `#F59E0B` (Amber 500) | `#FFFBEB` (Amber 50) | `#FDE68A` (Amber 200) |
| **Danger / Critical** | `#B91C1C` (Red 700) | **5.91:1 (AA)** | `#EF4444` (Red 500) | `#FEF2F2` (Red 50) | `#FECACA` (Red 200) |
| **Info** | `#0369A1` (Sky 700) | **5.57:1 (AA)** | `#0EA5E9` (Sky 500) | `#F0F9FF` (Sky 50) | `#BAE6FD` (Sky 200) |
| **Verified** | `#0F766E` (Teal 700) | **5.25:1 (AA)** | `#14B8A6` (Teal 500) | `#F0FDFA` (Teal 50) | `#CCFBF1` (Teal 100) |

---

### F. Blood Type Badges
* **Solid Badge:** `#C8102E` background, `#FFFFFF` text (5.88:1 — AA), bold prominent typography.
* **Soft Badge:** `#FFF1F2` background, `#FECDD3` border, `#9F1239` text (7.30:1 — AAA).

---

## 3. WCAG 2.1 Contrast Audit Table

$$\text{Contrast Ratio} = \frac{L_1 + 0.05}{L_2 + 0.05}$$

| # | Element & Color Pair | Foreground | Background | Ratio | WCAG AA (≥ 4.5:1) | WCAG AAA (≥ 7.0:1) |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Primary button white text | `#FFFFFF` | `#C8102E` (Primary 600) | **5.88:1** | **PASS** | Large text only |
| **2** | Primary button hover white text | `#FFFFFF` | `#9F1239` (Primary 700) | **8.02:1** | **PASS** | **PASS** |
| **3** | Secondary button white text | `#FFFFFF` | `#0F766E` (Secondary 700) | **5.47:1** | **PASS** | Large text only |
| **4** | Primary ink on card surface | `#0F172A` | `#FFFFFF` (Card Surface) | **17.85:1** | **PASS** | **PASS** |
| **5** | Primary ink on app background | `#0F172A` | `#F8FAFC` (App Background) | **17.06:1** | **PASS** | **PASS** |
| **6** | Muted ink on card surface | `#475569` | `#FFFFFF` (Card Surface) | **7.58:1** | **PASS** | **PASS** |
| **7** | Muted ink on app background | `#475569` | `#F8FAFC` (App Background) | **7.24:1** | **PASS** | **PASS** |
| **8** | Helper ink on card surface | `#64748B` | `#FFFFFF` (Card Surface) | **4.76:1** | **PASS** | Fail |
| **9** | Helper ink on app background | `#64748B` | `#F8FAFC` (App Background) | **4.55:1** | **PASS** | Fail |
| **10** | Success badge text | `#047857` | `#ECFDF5` (Emerald 50) | **5.21:1** | **PASS** | Fail |
| **11** | Warning badge text | `#92400E` | `#FFFBEB` (Amber 50) | **6.84:1** | **PASS** | Near AAA |
| **12** | Danger badge text | `#B91C1C` | `#FEF2F2` (Red 50) | **5.91:1** | **PASS** | Fail |
| **13** | Info badge text | `#0369A1` | `#F0F9FF` (Sky 50) | **5.57:1** | **PASS** | Fail |
| **14** | Verified badge text | `#0F766E` | `#F0FDFA` (Teal 50) | **5.25:1** | **PASS** | Fail |
| **15** | Soft blood badge & active sidebar item | `#9F1239` | `#FFF1F2` (Rose 50) | **7.30:1** | **PASS** | **PASS** |
| **16** | Input placeholder (decorative only) | `#94A3B8` | `#FFFFFF` (Card Surface) | **2.56:1** | *Exempt (decorative)* | - |

---

## 4. Typography Scale

* **Primary Font Stack:** `'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif`
* **Supported Weights:**
  * `400 (Regular)`: Longer explanatory copy.
  * `500 (Medium)`: Default UI copy, inputs, and list items.
  * `600 (Semi-Bold)`: Subheadings, button labels, and stat cards.
  * `700 (Bold)` / `800 (ExtraBold)`: Main titles, blood types, and critical metrics.

| Level | Size (rem/px) | Weight | Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Hero** | `2.25rem (36px)` | 700 / 800 | `1.25` | Hero headlines on Landing & Auth pages |
| **Heading 1 (H1)** | `1.75rem (28px)` | 700 (Bold) | `1.3` | Dashboard & section page titles |
| **Heading 2 (H2)** | `1.25rem (20px)` | 600 (SemiBold) | `1.4` | Major section & large card headers |
| **Heading 3 (H3)** | `1.00rem (16px)` | 600 (SemiBold) | `1.4` | Small card titles & table labels |
| **Body (Default)** | `0.9375rem (15px)` | 400 / 500 | `1.6` | Paragraphs, general content, and inputs |
| **Caption / Helper** | `0.8125rem (13px)` | 500 (Medium) | `1.5` | Helper notes, timestamps, small badges (`#64748B` or darker) |

---

## 5. Spacing & Layout Grid

* 8-point spacing scale:
  * `space-1` = `4px`
  * `space-2` = `8px`
  * `space-3` = `12px`
  * `space-4` = `16px`
  * `space-6` = `24px`
  * `space-8` = `32px`
  * `space-12` = `48px`
* **Information Density:** Balanced spacing enabling medical teams to scan critical numbers rapidly in emergencies without clutter.

---

## 6. Border Radii & Elevation

### A. Border Radii
* **Cards & Containers (`rounded-2xl`):** `1rem (16px)`
* **Major Split Panels & Banners (`rounded-3xl`):** `1.5rem (24px)`
* **Buttons, Inputs, Alerts & Dropdowns (`rounded-xl`):** `0.75rem (12px)`
* **Badges & Pills (`rounded-full`):** `9999px`

### B. Shadow Elevation
* **Default Card Shadow (`shadow-card`):**  
  `0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.05)` paired with `border border-slate-200/80`.
* **Elevated Shadow (`shadow-elevated`):**  
  `0 10px 15px -3px rgba(15, 23, 42, 0.06), 0 4px 6px -4px rgba(15, 23, 42, 0.04)`.
* **Primary Button Shadow (`shadow-primary`):**  
  `0 4px 12px rgba(200, 16, 46, 0.25)`.

---

## 7. Component Specifications

### 1) Buttons
* **Minimum Height:** `44px`.
* **Transition:** `transition-all duration-150 ease-in-out`.
* **Variants:**
  * **Primary:** `#C8102E` bg, `#FFFFFF` text, `font-semibold`, `shadow-primary`, hover `#9F1239`, focus `ring-2 ring-primary-500 ring-offset-2`.
  * **Secondary:** `#0F766E` bg, `#FFFFFF` text, hover `#115E59`, focus `ring-2 ring-secondary-500 ring-offset-2`.
  * **Outline:** `#FFFFFF` bg, `#E2E8F0` border, `#0F172A` text, hover `#F8FAFC` bg and `#C8102E` text.
  * **Ghost:** transparent bg, `#475569` text, hover `#F1F5F9` bg and `#0F172A` text.
  * **Destructive:** `#B91C1C` bg, `#FFFFFF` text, hover `#991B1B`.
* **Disabled:** `opacity-50 cursor-not-allowed` with hover/shadow disabled.

### 2) Form Inputs (`Input`, `Select`, `Textarea`)
* **Structure:** height `44px`+, padding `px-4 py-2.5`, `rounded-xl`, `#FFFFFF` bg, `border border-slate-200`, `#0F172A` text.
* **Focus State:** `focus:border-primary-600 focus:ring-2 focus:ring-primary-500/20 outline-none`.
* **Labels:** `text-sm font-semibold text-slate-700 mb-1.5 block` with red `*` for required fields.
* **Helper Texts:** `text-xs font-medium text-slate-500 (#64748B)` ensuring ≥ 4.5:1 readability.
* **Placeholders:** `text-slate-400 (#94A3B8)` for non-essential illustrative hints only.

### 3) Cards & Containers
* Pure `#FFFFFF` surface, `rounded-2xl` corners, subtle `#F1F5F9` or `#E2E8F0` borders, soft `shadow-card`.

### 4) Badges & Chips
* **Organization Statuses:** `موثقة رسمياً` (`#F0FDFA` / `#0F766E`), `قيد التدقيق` (`#FFFBEB` / `#92400E`), `مرفوضة / مجمدة` (`#FEF2F2` / `#B91C1C`).
* **Donor Readiness:** green capsule when available; neutral/amber indicator when temporarily ineligible during recovery interval.

### 5) Data Tables
* **Header:** `#F8FAFC` bg, `#475569` `font-semibold` text, `py-3.5 px-4`.
* **Rows:** minimum height `56px`, `#F1F5F9` bottom divider, soft `hover:bg-slate-50/80`, right-aligned for Arabic RTL.

### 6) Alerts
* `rounded-xl` box, `p-4` padding, 20px `lucide-react` outline icon, semantic high-contrast colors, zero emojis.

### 7) Dashboard Navigation Sidebar (`DashboardLayout`)
* **Desktop (`lg+`):** Sticky right-side rail (`w-64`/`w-72`) with `#FFFFFF` (`bg-surface`) and left divider (`border-e border-border-subtle`), labeled `مساحة العمل`.
* **Active Item:** `bg-primary-50` (`#FFF1F2`), `text-primary-700` (`#9F1239`) `font-bold` (**7.30:1 AAA**), `text-primary-600` icon, `rounded-xl`.
* **Inactive Item:** `text-ink-muted` with subtle `hover:bg-app hover:text-ink` and `min-h-[44px]` touch target.
* **Mobile / Tablet (`< lg`):** Sticky/top horizontal scrollable navigation bar with `min-h-[44px]` pills.

### 8) Auth Split Layout & Brand Identity
* **Outer Shell:** Unified split container (`bg-surface rounded-3xl border border-border-subtle/80 shadow-card`).
* **Burgundy Side Panel (`primary-800`):** Solid `#881337` surface, lighter `#9F1239` (`primary-700`) inner highlight card (`rounded-2xl`), `primary-100`/`primary-200` muted text and numbered items (`≥ 6.5:1` AA/AAA), and decorative semi-transparent bottom-left circular SVG arcs (`aria-hidden="true"`).
* **Official Brand Assets:** **Nabd (نبض)** wordmark & emblem (`nabd-logo.png`) and browser tab icon (`favicon.svg`).

---

## 8. Accessibility & RTL Specifications

1. **Logical Properties:** Strictly use `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-` instead of `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`.
2. **Touch Targets:** All interactive buttons and inputs must be at least `44px × 44px`.
3. **Focus Visibility:** Every focusable control provides a clear high-contrast focus ring for keyboard navigation.
4. **Reduced Motion:** Respect `prefers-reduced-motion: reduce`.
5. **Future Dark Mode Readiness:** Semantic token naming (`ink`, `app`, `surface`, `border-subtle`) enables future CSS variable theming.

---
*Mathematically audited against W3C WCAG 2.1 relative luminance standards.*
