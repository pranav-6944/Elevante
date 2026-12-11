<div align="center">

<img src="./public/logos/Horizontal-E-Logo.png" alt="ELEVANTE — Empowering Future-Ready Success" width="380" />

### Full-Stack Digital Engineering Agency Platform, Client Portal & Admin Operations Suite

Production-grade web platform engineered for **`https://elevantes.com`** on **Cloudflare Workers + D1 Edge SQLite** — spanning a 3D/motion marketing showcase, dynamic service catalog with tiered packages, isolated Customer Portal with verified 50/50 UPI billing, interactive analytics with charted `.xlsx` exports, and Indian/international legal compliance.

<p>
  <a href="https://elevantes.com"><img src="https://img.shields.io/badge/Live%20Platform-elevantes.com-319C78?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Live Platform" /></a>
  <img src="https://img.shields.io/badge/Source%20Code-35%2C895%20lines-17264F?style=for-the-badge" alt="Source Code Lines" />
  <img src="https://img.shields.io/badge/Automated%20Tests-61%20Passing-245B70?style=for-the-badge&logo=checkmarx&logoColor=white" alt="Automated Tests" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-0F172A?style=for-the-badge" alt="License" /></a>
</p>

</div>

---

## Tech Stack & Architecture

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.4.6-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19.3-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/shadcn%2Fui-Radix%20UI-18181B?style=flat-square&logo=shadcnui&logoColor=white" alt="shadcn/ui" />
  <img src="https://img.shields.io/badge/Three.js%20%2B%20R3F-0.187-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Motion-14.14-0055FF?style=flat-square&logo=framer&logoColor=white" alt="Motion" />
  <br />
  <img src="https://img.shields.io/badge/Cloudflare%20Workers-OpenNext-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/Cloudflare%20D1-Edge%20SQLite-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare D1" />
  <img src="https://img.shields.io/badge/Cloudflare%20Turnstile-Bot%20Shield-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Turnstile" />
  <img src="https://img.shields.io/badge/Zod-4.6-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod" />
  <img src="https://img.shields.io/badge/React%20Hook%20Form-7.92-EC5990?style=flat-square&logo=reacthookform&logoColor=white" alt="React Hook Form" />
  <img src="https://img.shields.io/badge/Resend-Verified%20Email-000000?style=flat-square&logo=resend&logoColor=white" alt="Resend" />
  <img src="https://img.shields.io/badge/OOXML%20Excel-Native%20Charts-217346?style=flat-square&logo=microsoftexcel&logoColor=white" alt="Native Excel" />
  <img src="https://img.shields.io/badge/ESLint%209%20%2B%20Prettier-Clean-4B32C3?style=flat-square&logo=eslint&logoColor=white" alt="ESLint and Prettier" />
</p>

| Layer | Technologies Used | Purpose |
| :--- | :--- | :--- |
| **Frontend & UI** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons | Mobile-first public pages, isolated portals, WCAG contrast, custom interactive SVG charts |
| **3D & Motion** | Three.js, React Three Fiber (`@react-three/fiber`), Motion (`motion`) | Depth-emergence hero showcase, `VelocityHighlight`, `ScrambleText`, smooth nav transitions |
| **Edge Runtime** | Cloudflare Workers via `@opennextjs/cloudflare`, Wrangler 4 | Global low-latency SSR, strict CSP/HSTS headers, edge request proxying (`src/proxy.ts`) |
| **Database & Storage** | Cloudflare D1 (SQLite across 8 SQL migrations), D1 blob store / Cloudflare R2 ready | Relational business data, immutable brief snapshots, private tenant-isolated file downloads |
| **Auth & Security** | Web Crypto PBKDF2-SHA256 (`100k`), HMAC-SHA256 cookies, RBAC, Cloudflare Turnstile | Signed sessions, 4-tier RBAC (`customer`, `staff`, `admin`, `super_admin`), anti-abuse filters |
| **Validation & Email** | Zod 4, React Hook Form, `@hookform/resolvers`, Resend (`elevantes.com`) | Schema-enforced actions/APIs, dynamic brief fields, live transactional notifications |
| **Billing & Reporting** | `qrcode` UPI generator, zero-dep OOXML `.xlsx` exporter (`xl/charts/chart1..3.xml`) | Private 50/50 milestone UPI settlement + receipts, styled multi-sheet Excel workbooks with native charts |

---

## Codebase Footprint (Verified)

> Hand-written application & database code totals **36,935 lines** across **232 files** (excluding auto-generated type definitions and static media):

| Codebase Layer | Files | Lines of Code | Highlights |
| :--- | ---: | ---: | :--- |
| **UI Components** (`src/components/`) | 80 | 15,720 | Public showcase, Client Portal, Admin CRM/CMS/Analytics/Team builders, accessible forms |
| **Backend, Auth, Security & Analytics** (`src/lib/`, `src/actions/`, `src/config/`, `src/types/`) | 61 | 14,092 | Server Actions, D1 queries, RBAC guards, OOXML charted Excel engine, compliance filters |
| **App Router Pages & APIs** (`src/app/`) | 51 | 3,969 | Public SSR + JSON-LD routes, Customer Portal, Admin Dashboard, file & receipt API routes |
| **Automated Test Suites** (`src/**/*.test.ts`) | 31 | 2,114 | **61 passing unit & readiness tests** covering RBAC, workflows, compliance, analytics & Excel ZIP |
| **SQL Migrations & Seeding** (`migrations/*.sql`, `scripts/seed-local-d1.mjs`) | 9 | 1,040 | **8 versioned D1 migrations** (`0001`–`0008`) + deterministic local seed |
| **Total (`src/` + Migrations + Seed)** | **232** | **36,935** | **100% TypeScript strict, 0 ESLint errors** |

---

## Key Platform Capabilities

### Public Experience & SEO
- Responsive hero showcase, interactive capabilities carousel, public case-study & service detail pages with **3-tier scope packages** (`Starter Scope`, `Growth Standard`, `Custom Scale`), and pre-signup brief persistence.
- Technical SEO (`robots.txt`, dynamic `sitemap.xml`, OpenGraph cover, Schema.org JSON-LD graphs) and Turnstile-protected `/contact` intake even prior to registration.

### Isolated Customer Portal (`/dashboard`)
- Registration & first-time sign-in with **password visibility toggles (`Eye` / `EyeOff`)**, mandatory **Privacy Policy, Terms & Acceptable Use consent tracking**, and Resend email verification.
- Structured dynamic project briefs with attachment scanning (blocking disguised executables & prohibited payloads), immutable brief snapshots, **5-stage milestone progress stepper**, live **Revision Tracker (`used / included`)**, **Approve Delivery / Request Revision**, **Verified Client Star Rating**, and 1-click **"Order Similar Project"**.
- Strictly private **50% advance / 50% balance UPI settlement** inside accepted quotations with UTR submission, verification status, and printable/downloadable HTML receipts.

### Admin Operations Dashboard (`/admin`)
- **Business Analytics (`/admin/analytics`):** Interactive SVG trend, funnel, service demand, and clickable status charts + filters + formatted 5-sheet `.xlsx` export with **3 native Excel charts**.
- **Unified Team & RBAC Governance (`/admin/team`):** Staff & Admin onboarding with Role Title / Department dropdowns, skill chips, 7-day invite links, permission matrix, and strict customer isolation.
- **Customer Intelligence (`/admin/customers`):** Spend & engagement analytics, segment filters, `.xlsx` export, recovery links, and Customer Dossier inspection.
- **Smart Catalog, Forms & Portfolio (`/admin/services`, `/admin/portfolio`, `/admin/quotations`):** One-click service blueprints, field presets, auto-filled case studies & testimonials (`3.0★–5.0★` in `0.5` steps), and quotation scope templates.

### Legal Compliance & Security Boundaries
- Aligned with **India's IT Act, 2000**, **IT Rules, 2021** (Rule 3(1)(b) & Rule 3(2) Grievance Officer `elevante529@gmail.com`), **DPDP Act 2023**, **Copyright Act 1957**, **GDPR**, **CCPA/CPRA**, and **DMCA**.
- Includes explicit zero-liability protection for user-initiated illegal acts, client indemnification, audit-logged legal acceptance (`terms_accepted_at`, `terms_version`), and server-side anti-abuse content/upload screening.

---

## Local Development & Verification

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Apply local D1 schema & seed sample data:**
   ```bash
   npm run db:migrate:local
   npm run db:seed:local
   ```
3. **Run the development server:**
   ```bash
   npm run dev
   ```
4. **Verify formatting, tests, types, and linting:**
   ```bash
   npm run format:check
   npm test
   npm run typecheck
   npm run lint
   ```

## Scripts

- `npm run dev` — Run local Next.js development server
- `npm run build` — Build production Next.js app
- `npm run preview` — Build & preview locally on Cloudflare OpenNext runtime
- `npm run deploy` — Build & deploy Worker and assets to Cloudflare (`elevantes.com`)
- `npm test` — Execute all unit, security, analytics & readiness tests (`node --test --experimental-strip-types`)
- `npm run typecheck` — Generate Next route types & run `tsc --noEmit`
- `npm run lint` — Run ESLint 9 across the workspace
- `npm run format:check` — Verify Prettier code formatting
- `npm run db:migrate:local` / `npm run db:migrate:remote` — Apply D1 SQL migrations

## Documentation Index

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — System design, security boundaries & deployment topology
- [`AI_NOTES.md`](./AI_NOTES.md) — Runtime engineering reference & changelog
- [`DEPLOYMENT_CHECKLIST.md`](./DEPLOYMENT_CHECKLIST.md) — Production environment, Cloudflare Secrets, DNS & D1 setup
