# ELEVANTE — Local Panel Preview & Cloudflare Go-Live Checklist

ELEVANTE runs natively on **Cloudflare Workers** (`@opennextjs/cloudflare`), **Cloudflare D1** (serverless SQLite database, Free Tier ready), optional **Cloudflare R2** (object storage, 10 GB/mo free tier), and **Resend** (transactional emails).

---

## 1. Local Preview — Inspect Both Customer (`/dashboard`) & Admin (`/admin`) Panels Now

### Local Database Status (Already Applied & Seeded)
Local D1 (`elevante-db`) in `.wrangler/state/v3/d1` is migrated (`0001_init.sql`, `0002_seed.sql`) and seeded with test accounts:

| Portal | Email | Password |
| :--- | :--- | :--- |
| **Super Admin Panel (`/admin`)** | `admin@elevante.local` | `ElevanteAdmin#2026` |
| **Customer Portal (`/dashboard`)** | `client@elevante.local` | `ElevanteClient#2026` |

> [!NOTE]
> The Customer demo account (`client@elevante.local`) already has sample project **`ELV-1001`** and quotation **`QT-1001`** ready to inspect, and `/admin/enquiries` has a sample lead so every chart, list, quotation view, and messaging thread works right away.

### Run Locally on Next.js Dev (Port `3000`)
```bash
npm run dev
```
Open **[http://localhost:3000/login](http://localhost:3000/login)** and sign in with either account above.

### Or Run in Real Cloudflare Worker Simulation (`workerd`, Port `8787`)
```bash
npm run preview
```

If you ever reset `.wrangler/state`, re-initialize local D1 cleanly with:
```bash
npm run db:migrate:local
npm run db:seed:local
```

---

## 2. One-Time Cloudflare Account Setup & Live Deployment (Free Tier Compatible)

Your Cloudflare D1 database **`elevante-db`** (`database_id`: `30175cf9-14a8-4621-8d05-3b211b58a78f`, region `APAC`) is already provisioned and bound in [`wrangler.jsonc`](./wrangler.jsonc).

### Step A — Enable Your Free `workers.dev` Subdomain
1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/?to=/:account/workers/workers-and-pages).
2. Opening **Workers & Pages** for the first time automatically creates your `<subdomain>.workers.dev` preview domain.

### Step B — Authenticate Wrangler CLI
```bash
npx wrangler login
```

### Step C — Apply Production Migrations & Create Your Real Admin Account
```bash
npm run db:migrate:remote
```
Then create your real Founder Super Admin account on remote D1 (choose a strong password, never commit credentials):
```bash
SEED_ADMIN_EMAIL="pranavlamkhade21@gmail.com" SEED_ADMIN_PASSWORD="<your-strong-password>" node scripts/seed-local-d1.mjs --remote
```

### Step D — Configure Production Secrets on Cloudflare
Set your HMAC/session signing secret and optional Resend keys directly in Cloudflare Secrets (never commit real values):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npx wrangler secret put AUTH_SECRET
```
Optional email delivery via Resend:
```bash
npx wrangler secret put RESEND_API_KEY
```
When ready to go live on your custom domain, update `NEXT_PUBLIC_SITE_URL`, `RESEND_FROM_EMAIL`, and `CONTACT_NOTIFICATION_EMAIL` inside [`wrangler.jsonc`](./wrangler.jsonc) `"vars"`.

### Step E — Deploy to Cloudflare Workers
```bash
npm run deploy
```

---

## 3. Connect Your Custom Domain on Cloudflare

1. In [Cloudflare Dashboard](https://dash.cloudflare.com/), click **Add a domain** and enter your domain (e.g., `elevante.in`).
2. Update your domain registrar's nameservers to the two Cloudflare nameservers shown on screen.
3. Once the zone status becomes **Active**:
   - Go to **Workers & Pages -> `elevante` -> Settings -> Domains & Routes -> + Add -> Custom Domain**.
   - Add your root domain (`elevante.in`) and optionally `www.elevante.in` (Cloudflare provisions SSL/TLS and DNS records automatically).
4. Update `NEXT_PUBLIC_SITE_URL` in [`wrangler.jsonc`](./wrangler.jsonc) to `https://<your-domain>` and re-run `npm run deploy`.

---

## 4. Storage Mode (Option A Active) & Future R2 Upgrade (Option B)

- **Currently Active (Option A — D1 Fallback):** **ELEVANTE** stores uploaded media, client reference attachments, and deliverables securely inside Cloudflare D1 (`blob_objects` / `blob_chunks`), capped cleanly at **10 MB per file** (**25 MB** combined multi-file request) via [`src/lib/storage/limits.ts`](./src/lib/storage/limits.ts).
- **Future Business-Growth Upgrade (Option B — Cloudflare R2):** When clients need larger design/video/zip uploads (>10 MB):
  1. Enable **R2 Object Storage** in the [Cloudflare Dashboard](https://dash.cloudflare.com/) (includes **10 GB/month free**).
  2. Create the bucket:
     ```bash
     npx wrangler r2 bucket create elevante-storage
     ```
  3. Uncomment the `"r2_buckets"` block in [`wrangler.jsonc`](./wrangler.jsonc), run `npm run cf-typegen`, and re-run `npm run deploy`.
  4. `resolveUploadLimits(true)` automatically scales UI & API limits to **25 MB** (client attachments), **50 MB** (CMS media), and **90 MB** (deliverables, safely below Cloudflare Free's 100 MB request cap).

---

## 5. Verification Gate
```bash
npm run format:check
npm test
npm run typecheck
npm run lint
npx opennextjs-cloudflare build
```
Confirm **`GET /api/health`** returns HTTP `200`, `database.connected: true`, `database.tablesReady: true`, and `auth.configured: true`.
