# AI_NOTES.md — Elevante Project Memory & Quick Index

> Maintained per project rules for rapid, accurate future context without unnecessary repo re-scans.

---

## 1. Environment & Repository Snapshot (Verified 2026-11-25)
- **Root Path:** `c:\Users\prana_b2roblq\Downloads\Main Projects\Elevante`
- **Toolchain:** Node `v22.18.0`, npm `10.9.3`, Git `2.49.0.windows.1`, Python `3.13.6`
- **Git Remote:** `origin` -> `https://github.com/pranav-6944/Elevante.git` (`main` branch, rebased over initial `LICENSE` commit `81d3c74`)
- **Installed Stack Versions (Phase 1):**
  - `next`: `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
  - `react` / `react-dom`: `19.3.0`
  - `tailwindcss`: `4.3.3` + `@tailwindcss/turbopack` `4.3.3`
  - `shadcn`: `4.23.0` (`radix-nova` preset, `radix-ui` `1.8.1`, `lucide-react` `1.79.0`)
  - `@opennextjs/cloudflare`: `1.20.19`, `wrangler`: `4.168.0` (Cloudflare Workers + D1 SQLite + optional R2; `@supabase/*` removed)
  - `zod`: `4.6.7`, `server-only`: `0.0.1`
  - Phase 2 Packages: `motion` `14.14.0`, `react-hook-form` `7.92.0`, `@hookform/resolvers` `7.0.9`, `three` `0.187.0`, `@react-three/fiber` `9.8.2`
  - Phase 3 Packages: `resend` `^6.39.0`
- **Cloudflare Runtime Notes (Verified):**
  - Target account: `Pranavlamkhade21@gmail.com's Account` (`abc7901cf62015dbe5cff1e28e2fccb2`), remote D1 database **`elevante-db`** (`uuid`: `30175cf9-14a8-4621-8d05-3b211b58a78f`, region `APAC`).
  - **Live Custom Domain (2026-11-29):** Worker `elevante` connected to `elevantes.com` and `www.elevantes.com` (`routes` with `custom_domain: true`, `NEXT_PUBLIC_SITE_URL: "https://elevantes.com"`), Cloudflare SSL hardened (`always_use_https: "on"`, `min_tls_version: "1.2"`), plus edge `301` Redirect Rule (`www.elevantes.com` → `https://elevantes.com`). Note: `.prettierrc.json` overrides `*.jsonc` (`trailingComma: "none"`) and `.vscode/settings.json` maps `wrangler.jsonc` schema locally to prevent `jsonc(519)` and `jetski-diff://` schema errors.
  - **Public Branding, Email & UPI Settlement (2026-11-29):** Customer/public email is `elevante529@gmail.com`; public founder/co-founder sections replaced by `AgencyStandardsSection.tsx` (`AGENCY_STANDARDS`); verified UPI digital billing (`7822099005-2@ybl`, Cash on Delivery excluded) implemented in `src/lib/payments/upi.ts` + `src/components/payments/UpiPaymentCard.tsx` (used on `/contact`, `/about`, and Customer Portal `/dashboard/projects/[id]` Quotations tab) + D1 migration `migrations/0003_update_agency_contact_and_standards.sql`.
  - **Email & Password Recovery Hardening (2026-11-29):** `src/lib/email/status.ts` + `getEmailConfigStatus()` differentiate unconfigured / `@resend.dev` sandbox vs live verified custom domain (`readyForExternalRecipients`); `elevantes.com` verified in Resend (`noreply@elevantes.com` sender, `RESEND_API_KEY` secret set on `elevante` Worker); `registerAction`/`forgotPasswordAction`/`resendVerificationAction` check dispatch status; `/admin/settings` exposes email diagnostics + `testEmailDeliveryAction`, and `/admin/customers` offers `super_admin`-only single-use `generateCustomerRecoveryLinkAction`.
  - Keep `cacheComponents` disabled in `next.config.ts` on Cloudflare Workers (`workerd` hangs on Next 16 `setTimeout` PPR scheduling; DB-backed pages use `export const dynamic = "force-dynamic"`).
  - Auth uses Web Crypto PBKDF2-SHA256 (`100_000` iterations max for Workers!) + HMAC-SHA256 signed `elevante_session` cookie + D1 `auth_sessions`/`auth_credentials`/`auth_tokens`.
  - Storage uses `env.STORAGE` R2 when bound, cleanly falling back to chunked D1 `blob_objects`/`blob_chunks` (`<= 10 MB`) when R2 is not yet enabled on Free tier.
  - Local dev/preview seeded accounts in `.wrangler/state/v3/d1`: `admin@elevante.local` (`super_admin`) & `client@elevante.local` (`customer`) via `scripts/seed-local-d1.mjs`.
- **Preserved Brand Assets & Runtime Paths:**
  - `Logo.png` (`818×613`) -> `/logos/Logo.png`
  - `Horizontal-E-Logo.png` (`2110×527`) -> `/logos/Horizontal-E-Logo.png`
  - `Vertical-E-Logo.png` (`1296×929`) -> `/logos/Vertical-E-Logo.png`
  - `Hero_image1.png`, `Hero_image2.png`, `Hero_image3.png` (`2400×1792`) -> optimized `public/images/hero-studio-{1,2,3}.webp` (`1800×1344`) rendered as a continuous depth-emergence loop (`1 -> 2 -> 3`) in `HeroVisual.tsx` + `src/lib/motion/{hero-slides.ts,hero-slides.test.ts}`
  - `favicon_io/*` -> `public/` (`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, updated `site.webmanifest`)

---

## 2. Next.js 16.4.6 Specific Gotchas (`node_modules/next/dist/docs/`)
- **`src/proxy.ts` replaces `src/middleware.ts`:** Export `proxy(request: NextRequest)`. Do not create both files.
- **`error.tsx` & `global-error.tsx`:** Props signature in Next.js 16 docs is `{ error: unknown; retry: () => void }` (not `reset`).
- **`cacheComponents: true` & `partialPrefetching: true`:** Components reading `cookies()`, `headers()`, or dynamic runtime data must sit inside `<Suspense>` (or use `'use cache: private'` / `'use cache'` + `cacheTag()`).
- **Stateless Public Reads & Cache Invalidation (Next.js 16):** `'use cache'` + `cacheTag()` functions must NOT touch `cookies()`, so use `src/lib/supabase/public.ts` (`createPublicDataClient()`). Invalidate tags with `updateTag(tag)` inside Server Actions and `revalidateTag(tag, "max")` inside Route Handlers.
- **Client/Server Shared Utilities:** Keep pure helpers (like `formatMoneyMinor` in `src/lib/utils/format.ts`) outside `server-only` / `next/cache` files so Client Components never pull server internals into the client bundle.
- **`turbopack.root: process.cwd()`:** Explicitly set in `next.config.ts` to prevent Next.js from picking up parent lockfiles outside the repository.
- **`tsconfig.json`:** `"allowImportingTsExtensions": true` enabled alongside `"noEmit": true` so `node --test --experimental-strip-types src/**/*.test.ts` works with zero extra test runner packages.

---

## 3. `ProjectBrief.md` Key Reference Map (405 Lines)
- **Lines 1–8:** Agency intro, founders (**Pranav Lamkhade**, **Omkar Sable**), 9 core service domains, production scale goal.
- **Lines 10–26:** Tech stack (Next.js, Tailwind, shadcn/ui, Motion for React, Three.js/R3F selective, Server Actions/Route Handlers, Supabase PG/Auth/Storage, Zod+RHF, Resend, Lucide+custom SVG, Vercel).
- **Lines 28–43:** Brand colors (`linear-gradient(100deg, #17264F 0%, #245B70 52%, #319C78 100%)`, `#17264F`, `#245B70`, `#319C78`, `#F5F6F2`, `#FFFFFF`).
- **Lines 45–77:** Public website sections & 9 public page types.
- **Lines 79–94:** Dynamic Service Catalog & Service-Specific Form Builder.
- **Lines 95–111:** Customer Accounts & Portal (strict record/file isolation).
- **Lines 112–138:** Admin Dashboard (17 modules, server-side RBAC, CMS editing).
- **Lines 139–161:** 14-step Agency Quotation Workflow; NO fake payments; future payment-ready.
- **Lines 162–194:** Supabase PostgreSQL schema entities & Storage rules.
- **Lines 195–227:** SEO, AEO, GEO requirements (no misleading schema/fake reviews).
- **Lines 228–270:** Security, Reliability, Scalability, Performance rules.
- **Lines 271–379:** Target `src/`, `supabase/`, and `public/` folder architecture.

---

## 4. Key Code Locations (Phases 1–4)
- **Important User Reminder (Phase 10 Go-Live):** Before moving from dev to live production, remind Pranav of all external details & credentials needed (Supabase URL/keys, Resend API key + verified domain DNS/SMTP, production domain URL, initial `super_admin` promotion email, official agency support email/phone/address, Omkar Sable bio/photo, final legal review, Vercel env vars, error monitoring DSN).
- Env & Cloudflare Config: `wrangler.jsonc`, `open-next.config.ts`, `cloudflare-env.d.ts`, `src/config/env.ts`, `src/config/site.ts`, `.env.example`, `.dev.vars.example`
- D1 Schema, Auth Crypto, Storage & Seed: `migrations/{0001_init.sql,0002_seed.sql}`, `scripts/seed-local-d1.mjs`, `src/lib/db/{d1.ts,crypto-auth.ts}`, `src/lib/storage/blobs.ts`, `src/app/api/media/[...key]/route.ts`, `src/types/database.ts`
- Security, Rate Limit & Email: `src/lib/security/{ip.ts,rate-limit.ts}`, `src/lib/email/{templates.ts,resend.ts}`, `src/lib/services/enquiry.service.ts`
- Auth & RBAC: `src/proxy.ts`, `src/app/api/auth/callback/route.ts`, `src/actions/auth.actions.ts`, `src/lib/auth/{session.ts,guards.ts,rbac.ts,redirects.ts}`, `src/lib/validations/auth.ts`, `src/app/(auth)/`, `src/components/auth/`, `src/app/dashboard/`, `src/app/admin/`
- Error & Action Envelope: `src/types/action.ts`, `src/lib/utils/errors.ts`
- Global Boundaries & APIs: `src/app/{not-found.tsx,error.tsx,global-error.tsx,loading.tsx}`, `src/app/api/{health,contact}/route.ts`
- Brand UI Primitives: `src/components/common/{BrandLogo.tsx,StatusIllustration.tsx,EmptyState.tsx}`
- Public Marketing Shell & Pages: `src/app/(marketing)/`, `src/components/layout/{Navbar.tsx,Footer.tsx}`, `src/components/marketing/` (`AboutElevanteSection.tsx`, `CapabilitiesCarousel.tsx`, `ContactForm.tsx`, `CopyEmailButton.tsx`, `FaqAccordion.tsx`, `HeroVisual.tsx`, `HomeFaqSection.tsx`, `ProcessWorkflowSection.tsx`, `ServiceAreaDropdown.tsx`, `WhyChooseElevanteSection.tsx`, etc.) + `src/lib/motion/{capabilities-carousel.ts,capabilities-carousel.test.ts}`
- Content & SEO: `src/lib/content/public-defaults.ts`, `src/lib/validations/enquiry.ts`, `src/lib/seo/metadata.ts`, `src/app/{sitemap.ts,robots.ts}`
- Phase 5 Catalog, Form Builder & CMS: `src/lib/supabase/public.ts`, `src/lib/utils/format.ts`, `src/lib/validations/{services.ts,dynamic-form.ts}`, `src/lib/services/{audit.service.ts,catalog.service.ts}`, `src/actions/{catalog.actions.ts,cms.actions.ts}`, `src/app/api/admin/media/route.ts`, `src/components/services/{DynamicServiceForm,ServiceCatalogExplorer}.tsx`, `src/components/admin/`, `src/app/admin/{categories,services,content,media}/`
- Phase 6 Customer Portal: `src/lib/validations/{projects.ts,projects.test.ts}`, `src/lib/services/{portal.service.ts,attachment-upload.service.ts}`, `src/actions/portal.actions.ts`, `src/app/api/projects/{route.ts,[id]/files/route.ts,files/[fileId]/download/route.ts}`, `src/components/portal/`, `src/app/dashboard/{layout.tsx,page.tsx,files/page.tsx,notifications/page.tsx,projects/{page.tsx,new/page.tsx,[id]/page.tsx}}`
- Phase 7 Admin Dashboard & Portfolio: `src/lib/validations/{admin.ts,admin.test.ts}`, `src/lib/services/admin.service.ts`, `src/actions/{admin-ops.actions.ts,portfolio.actions.ts,admin-gov.actions.ts}`, `src/app/admin/{customers,enquiries,projects,quotations,portfolio,team,analytics,audit-logs,settings}/`, `src/app/(marketing)/portfolio/{page.tsx,[slug]/page.tsx}`
- Phase 8 Workflow & Deliverables: `.vscode/settings.json`, `src/lib/validations/{workflow.ts,workflow.test.ts}`, `src/actions/workflow.actions.ts`, `src/app/api/admin/projects/[id]/deliverables/route.ts`, `src/components/portal/QuotationResponseActions.tsx`, `src/components/workflow/ProjectMessagesPanel.tsx`, `src/components/admin/AdminDeliverablesManager.tsx`
- Phase 9 SEO, CSP & Monitoring: `next.config.ts` (CSP + COOP + `/api/*` no-store + AVIF/WebP), `src/lib/seo/{metadata.ts,metadata.test.ts}`, `src/lib/observability/error-monitor.ts`, `src/app/{error.tsx,global-error.tsx,api/health/route.ts}`, `src/app/(marketing)/` JSON-LD Breadcrumb/Organization/Person/Service/CreativeWork/FAQPage/ContactPage graphs
- Phase 10 Readiness & Deployment: `src/lib/readiness/production-readiness.test.ts`, `DEPLOYMENT_CHECKLIST.md`, `README.md`
- Velocity Highlight & Scramble Text: `src/lib/motion/{velocity-highlight.ts,velocity-highlight.test.ts,scramble-text.ts,scramble-text.test.ts}`, `src/components/common/{VelocityHighlight.tsx,ScrambleText.tsx}`, `src/components/layout/RouteVelocityNav.tsx`, wired across `Navbar.tsx`, `ServiceCatalogExplorer.tsx`, `src/app/(marketing)/page.tsx`, `ProjectStatusBadge.tsx`, `ContactForm.tsx`, `src/app/dashboard/layout.tsx`, and `src/app/admin/layout.tsx`

---

## 5. Production Status & Future Upgrade Reminders (Nov 2026)
- **Live Domain & Email:** Deployed to `https://elevantes.com` (`www.elevantes.com` 301-redirects to apex). Contact email updated to `elevante529@gmail.com`; Resend verified sending domain `ELEVANTE <noreply@elevantes.com>` with rotated `RESEND_API_KEY` stored in Worker secrets and `.dev.vars`. UPI settlement set to `7822099005-2@ybl` (`Cash on Delivery` removed; founders details removed per `migrations/0003_update_agency_contact_and_standards.sql`).
- **Storage Upload Limits (Option A Active):** `src/lib/storage/limits.ts` (`resolveUploadLimits(r2Bound)` + `limits.test.ts`) is the single source of truth shared across `src/lib/storage/blobs.ts`, `src/lib/services/attachment-upload.service.ts`, `src/app/api/admin/media/route.ts`, `src/app/api/admin/projects/[id]/deliverables/route.ts`, `/api/health`, `migrations/0004_align_d1_upload_limits.sql`, Server Pages (`dashboard/projects/new`, `dashboard/projects/[id]`, `admin/media`, `admin/projects/[id]`), and Client upload components (`StartProjectForm`, `ProjectAttachmentUploader`, `AdminDeliverablesManager`, `MediaManagerClient`). Active D1 limits: **10 MB per file**, **25 MB combined batch** per request.
- **REMINDER — Switch to Option B (Cloudflare R2) As Business Grows:** Right now `r2_buckets` in `wrangler.jsonc` is intentionally commented out (Option A). Whenever ELEVANTE needs >10 MB uploads or high file volume, enable Cloudflare R2 in Dashboard, run `npx wrangler r2 bucket create elevante-storage`, uncomment `r2_buckets` in `wrangler.jsonc`, run `npm run cf-typegen`, optionally update `platform_settings.upload_limits`, and redeploy — `resolveUploadLimits(true)` will automatically unlock **25 MB** (client attachments), **50 MB** (public media), and **90 MB** (deliverables).
- **Private 50/50 UPI Payments, Receipts, Enquiry Conversion & Pre-Signup Contact:**
  - UPI ID (`7822099005-2@ybl`) & `UpiPaymentCard` are strictly private inside `/dashboard/projects/[id]` (`MilestonePaymentsPanel.tsx` + `src/lib/payments/milestones.ts`) — guarded against public leakage in `production-readiness.test.ts` and `migrations/0005_payment_milestones_and_private_upi.sql`.
  - Stage 1 (50% advance) QR unlocks on quotation acceptance; Stage 2 (remaining 50%) unlocks when project status reaches `review_ready` or `completed` (after advance is verified). Customers submit UTRs (`submitUpiUtrAction`), Admin verifies/rejects (`AdminPaymentsReview.tsx` + `verifyUpiPaymentAction`, generating sequential `RCP-xxxx` receipts), and verified payments provide printable `/dashboard/projects/[id]/receipts/[paymentId]` + downloadable `/api/projects/payments/[paymentId]/receipt?download=1`.
  - Admin 1-click converts contact enquiries into projects via `convertEnquiryToProjectAction` (`EnquiriesManager.tsx`), auto-provisioning customer profile + password-setup token when needed (`callback/route.ts` verifies inbox on setup link completion).
  - Pre-signup visitors can contact directly via `/contact?service=...` (linked from `/services`, `/services/[slug]`, `/login`, and `/register`).
- **UX Friction & Spam Protection:**
  - `SessionNavbar.tsx` wraps `Navbar.tsx` inside `(marketing)/layout.tsx` `<Suspense>` using `resolveNavbarSessionActions()` (`src/lib/auth/rbac.ts`) so signed-in customers see **`Dashboard`** (`/dashboard`) + **`Start a Project`** and signed-in admins see **`Client Dashboard`** + **`Admin Dashboard`** (`/admin`) across all public pages. Both `src/app/dashboard/layout.tsx` and `src/app/admin/layout.tsx` route the ELEVANTE logo to `/` plus provide a dedicated **`Home`** button so signed-in users switch freely between website & portals without logging out.
  - Pre-auth brief drafting via `src/lib/services/brief-draft.ts` (`ServiceBriefDraftCard.tsx` on `/services/[slug]` -> `sessionStorage` -> restored in `StartProjectForm.tsx` after sign-in/sign-up).
  - Canonical Cloudflare Turnstile verification (`src/lib/security/turnstile.ts`, `turnstile-core.ts`, `TurnstileWidget.tsx`, CSP in `next.config.ts`, `/api/health` `botProtection`) protecting `/contact`, `/register`, `/login`, `/forgot-password`, and `/verify-email` (`export const dynamic = "force-dynamic"` on auth pages so runtime keys take effect immediately without stale static caching). Widget **"Elevante Website"** (`0x4AAAAAAGYOMI7Db4i5kDp2`, `managed` mode) is created for `elevantes.com`, `www.elevantes.com`, `localhost`, `127.0.0.1`, with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_HOSTNAMES` (`elevantes.com,www.elevantes.com`) in `wrangler.jsonc` and `TURNSTILE_SECRET_KEY` bound as a Worker secret.
- **Launch Polish, Web Analytics & SEO (Nov 2026):**
  - Generated `public/images/og-cover.png` (`1200×630`) OpenGraph/Twitter card (`BRAND.ogImage`), fixed `/` duplicate title via `absoluteTitle: true` in `buildMetadata()`, trimmed `BRAND.description` to `153` chars, added `lastModified` to `sitemap.ts`, disallowed auth routes in `robots.ts`, and added `BreadcrumbList` JSON-LD to `/privacy-policy` and `/terms`.
  - Allowed Cloudflare Web Analytics (`https://static.cloudflareinsights.com` + `https://cloudflareinsights.com`) in `next.config.ts` CSP, added optional `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` & `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in `src/app/layout.tsx` / `src/config/env.ts` / `/api/health`, and upgraded `/admin/analytics` via `src/lib/analytics/summary.ts` with verified/pending UPI collections and lead-to-project conversion funnel metrics.
  - Added `migrations/0006_design_brief_fields_and_seo.sql` so all 9/9 services have custom intake form fields and SEO titles/descriptions, and refined customer-facing copy on `/` and `/portfolio` while waiting for real case studies and testimonials.
- **7-Part Admin Workspace & Marketplace Upgrade (Dec 2026):**
  - **Analytics & Native Charted Excel (`migrations/0007_admin_and_marketplace_upgrades.sql`):** Added `AnalyticsCharts.tsx` (responsive SVG monthly volume/revenue trend bars, conversion funnel bars, service demand bars, clickable status ring), `AnalyticsDashboardClient.tsx` (time/service/status/currency filters + drilldowns), `computeFilteredAnalytics` (`src/lib/analytics/summary.ts`), and zero-dep OOXML `.xlsx` generator (`src/lib/analytics/excel-export.ts` -> 5 styled worksheets + 3 native XML bar charts + formula-injection sanitization).
  - **Unified Staff & Role Governance (`/admin/team`):** Merged Agency Showcase + RBAC access governance into `TeamManagerClient.tsx`, adding `inviteOrCreateTeamMemberAction` & `resendTeamInviteAction` (`src/actions/admin-gov.actions.ts`), Role Title / Department `<Select>` dropdowns + skill preset chips (`src/lib/admin/presets.ts`), and strictly excluding Customers at both query (`getAdminTeamAndRolesData`) and schema/action levels (`userRoleChangeSchema` restricted to `staff | admin | super_admin`).
  - **Smart Portfolio & Testimonials (`/admin/portfolio`):** Added `getAdminPortfolioClientSources()` auto-filling Case Study & Testimonial fields from existing client projects, 1-click Case Study & Testimonial narrative templates (`CASE_STUDY_TEMPLATES`, `TESTIMONIAL_TEMPLATES`), strict `3.0–5.0` (`0.5` step) rating `<Select>` (`GOOD_TESTIMONIAL_RATINGS`), and client-submitted draft review moderation queue.
  - **Catalog Presets & Zero Unstyled Selects:** Replaced all 7 raw `<select>` elements across `ServiceEditor.tsx`, `FormBuilderClient.tsx`, `CmsManagerClient.tsx`, and `DynamicServiceForm.tsx` with polished `<Select>` (`h-9` + `bg-background`), and added `SERVICE_BLUEPRINTS`, `TIMELINE_PRESETS`, `FORM_FIELD_PRESETS`, `FORM_OPTION_SET_PRESETS`, Auto-Fill SEO, and `QUOTATION_SCOPE_TEMPLATES` (`QuotationsManager.tsx`).
  - **Customer Intelligence (`/admin/customers`):** Upgraded `getAdminCustomers()` & `CustomersManager.tsx` with segment analytics (`classifyCustomerSegment`, `summarizeAndFilterCustomers`), filter/sort controls, `.xlsx` export (`buildCustomersExcelWorkbook`), scrollable directory table, mobile cards, and slide-over Customer Dossier panel.
  - **Marketplace Client Flows (Fiverr/Upwork-inspired):** Added 3-tier Scope Packages (`Starter Scope`, `Growth Standard`, `Custom Scale` via `packages_json` & `resolveServicePackages`) across `ServiceEditor`, `/services/[slug]`, and `StartProjectForm`, plus `QuotationsManager` `revision_limit`, 5-stage project milestone stepper + Revision Tracker (`revisions_used / revisions_included`) + Approve Final Delivery / Request Revision (`DeliveryReviewPanel.tsx`, `submitProjectDeliveryReviewAction`), Verified Client Star Rating (`submitClientTestimonialAction`), and `"Order Similar Project"` quick-brief link on `/dashboard/projects/[id]`.
- **Password Visibility, Legal Consent & Indian/International Compliance (Dec 2026):**
  - **Password Visibility Toggle (`PasswordInput`):** Created `src/components/ui/password-input.tsx` (`Eye` / `EyeOff`) and wired it across all password fields (`RegisterForm.tsx`, `LoginForm.tsx`, `ResetPasswordForm.tsx`, and `/dashboard/settings`).
  - **Account Creation & First-Time Sign-In Legal Consent (`migrations/0008_legal_consent_and_compliance.sql`):** Added `terms_accepted_at` & `terms_version` (`LEGAL_POLICY_VERSION = "2026-12-v1"`) on `profiles`, `Checkbox` (`src/components/ui/checkbox.tsx`), shared `LegalConsentCheckbox.tsx`, mandatory consent on `registerAction` & `StartProjectForm`, and server-enforced first-time sign-in / password-activation gating (`needsLegalPolicyAcceptance` in `loginAction`, `resetPasswordAction`, `/reset-password`) with `audit_logs` (`legal.terms_accepted`).
  - **Legal Framework & Anti-Abuse Protections:** Strengthened `/privacy-policy` & `/terms#acceptable-use` (`src/lib/content/public-defaults.ts`, `Footer.tsx`) under India's IT Act 2000, IT Rules 2021 (Rule 3(1)(b) & 3(2) Grievance Officer `elevante529@gmail.com`), DPDP Act 2023, BNS, Copyright Act 1957, GDPR, CCPA/CPRA, and DMCA — including an explicit zero-liability shield, user indemnification, termination & CERT-In/cybercrime law-enforcement cooperation clauses, Pune jurisdiction, server-side prohibited-abuse screening (`assessProhibitedContentRisk` in `src/lib/security/compliance.ts`), and disguised-executable upload blocking (`hasDisguisedExecutableExtension` in `src/lib/validations/projects.ts`).
