import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const isRemote = args.includes("--remote");
const targetFlag = isRemote ? "--remote" : "--local";

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@elevante.local";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "ElevanteAdmin#2026";
const CUSTOMER_EMAIL = process.env.SEED_CUSTOMER_EMAIL || "client@elevante.local";
const CUSTOMER_PASSWORD = process.env.SEED_CUSTOMER_PASSWORD || "ElevanteClient#2026";

function sqlEscape(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function hashPasswordNode(password) {
  const iterations = 100_000;
  const saltBytes = crypto.randomBytes(16);
  const derived = crypto.pbkdf2Sync(password, saltBytes, iterations, 32, "sha256");
  return {
    hash: derived.toString("hex"),
    salt: saltBytes.toString("hex"),
    iterations,
  };
}

const adminCreds = hashPasswordNode(ADMIN_PASSWORD);
const customerCreds = hashPasswordNode(CUSTOMER_PASSWORD);
const nowIso = new Date().toISOString();

const adminId = "90000000-0000-4000-8000-000000000001";
const customerId = "90000000-0000-4000-8000-000000000002";
const sampleProjectId = "91000000-0000-4000-8000-000000000001";
const sampleQuoteId = "92000000-0000-4000-8000-000000000001";
const sampleEnquiryId = "93000000-0000-4000-8000-000000000001";

const sqlParts = [
  `INSERT INTO profiles (id, role_id, full_name, email, company_name, job_title, is_active, created_at, updated_at)
   VALUES (
     ${sqlEscape(adminId)},
     '00000000-0000-4000-8000-000000000004',
     'Pranav Lamkhade',
     ${sqlEscape(ADMIN_EMAIL)},
     'ELEVANTE',
     'Founder & Super Admin',
     1,
     ${sqlEscape(nowIso)},
     ${sqlEscape(nowIso)}
   )
   ON CONFLICT(email) DO UPDATE SET
     role_id = excluded.role_id,
     is_active = 1,
     updated_at = excluded.updated_at;`,
  `INSERT INTO auth_credentials (user_id, password_hash, password_salt, iterations, email_verified_at, updated_at)
   VALUES (
     (SELECT id FROM profiles WHERE email = ${sqlEscape(ADMIN_EMAIL)}),
     ${sqlEscape(adminCreds.hash)},
     ${sqlEscape(adminCreds.salt)},
     ${adminCreds.iterations},
     ${sqlEscape(nowIso)},
     ${sqlEscape(nowIso)}
   )
   ON CONFLICT(user_id) DO UPDATE SET
     password_hash = excluded.password_hash,
     password_salt = excluded.password_salt,
     iterations = excluded.iterations,
     email_verified_at = COALESCE(auth_credentials.email_verified_at, excluded.email_verified_at),
     updated_at = excluded.updated_at;`,
];

if (!isRemote) {
  sqlParts.push(
    `INSERT OR IGNORE INTO profiles (id, role_id, full_name, email, company_name, job_title, is_active, created_at, updated_at)
     VALUES (
       ${sqlEscape(customerId)},
       '00000000-0000-4000-8000-000000000001',
       'Aarav Mehta',
       ${sqlEscape(CUSTOMER_EMAIL)},
       'Horizon Logistics Pvt Ltd',
       'Operations Director',
       1,
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)}
     );`,
    `INSERT OR IGNORE INTO auth_credentials (user_id, password_hash, password_salt, iterations, email_verified_at, updated_at)
     VALUES (
       ${sqlEscape(customerId)},
       ${sqlEscape(customerCreds.hash)},
       ${sqlEscape(customerCreds.salt)},
       ${customerCreds.iterations},
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)}
     );`,
    `INSERT OR IGNORE INTO project_requests (
       id, project_code, customer_id, service_id, assigned_to, title, summary, status, priority, budget_range, submitted_at, created_at, updated_at
     ) VALUES (
       ${sqlEscape(sampleProjectId)},
       'ELV-1001',
       ${sqlEscape(customerId)},
       '33333333-3333-4333-8333-333333333303',
       ${sqlEscape(adminId)},
       'Client Shipment Portal & KPI Dashboard',
       'Need a role-based customer shipment portal connected to internal CSV reporting and automated status notifications.',
       'quoted',
       'high',
       'INR 75,000 - 1,25,000',
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)}
     );`,
    `UPDATE sequences SET value = 1001 WHERE name = 'project_code' AND value < 1001;`,
    `INSERT OR IGNORE INTO quotations (
       id, project_id, quote_number, version, title, scope_summary, subtotal_minor, discount_minor, tax_minor, total_minor, currency, estimated_duration, terms, status, created_by, sent_at, created_at, updated_at
     ) VALUES (
       ${sqlEscape(sampleQuoteId)},
       ${sqlEscape(sampleProjectId)},
       'QT-1001',
       1,
       'Phase 1 Shipment Portal Architecture & MVP Build',
       'Full-stack Next.js + Cloudflare D1 customer portal with RBAC, automated CSV ingestion, and delivery milestone tracker.',
       8500000,
       500000,
       0,
       8000000,
       'INR',
       '4 weeks',
       '50% kickoff milestone, 50% on verified portal handoff.',
       'sent',
       ${sqlEscape(adminId)},
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)},
       ${sqlEscape(nowIso)}
     );`,
    `UPDATE sequences SET value = 1001 WHERE name = 'quote_number' AND value < 1001;`,
    `INSERT OR IGNORE INTO quotation_items (id, quotation_id, title, description, quantity, unit_price_minor, line_total_minor, display_order)
     VALUES
       ('92100000-0000-4000-8000-000000000001', ${sqlEscape(sampleQuoteId)}, 'Portal Architecture & D1 Schema', 'Auth, RBAC, and SQLite data modeling', 1, 3500000, 3500000, 0),
       ('92100000-0000-4000-8000-000000000002', ${sqlEscape(sampleQuoteId)}, 'Customer Dashboard & CSV Pipeline', 'UI views, ingestion validation, and notifications', 1, 5000000, 5000000, 1);`,
    `INSERT OR IGNORE INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
     VALUES
       ('94000000-0000-4000-8000-000000000001', ${sqlEscape(sampleProjectId)}, NULL, 'submitted', ${sqlEscape(customerId)}, 'Project brief submitted.', ${sqlEscape(nowIso)}),
       ('94000000-0000-4000-8000-000000000002', ${sqlEscape(sampleProjectId)}, 'submitted', 'quoted', ${sqlEscape(adminId)}, 'Structured quotation QT-1001 issued.', ${sqlEscape(nowIso)});`,
    `INSERT OR IGNORE INTO notifications (id, user_id, type, title, body, link_url, is_read, metadata, created_at)
     VALUES
       ('95000000-0000-4000-8000-000000000001', ${sqlEscape(customerId)}, 'quotation_sent', 'New Quotation Available (ELV-1001)', 'Formal quotation QT-1001 is ready for review in your portal.', '/dashboard/projects/${sampleProjectId}', 0, '{"project_code":"ELV-1001"}', ${sqlEscape(nowIso)});`,
    `INSERT OR IGNORE INTO enquiries (id, name, email, company, service_interest, subject, message, status, created_at, updated_at)
     VALUES
       (${sqlEscape(sampleEnquiryId)}, 'Rohan Deshmukh', 'rohan@meridianfintech.in', 'Meridian FinTech', 'AI Solutions', 'Internal Knowledge Retrieval Assistant', 'Looking to deploy a citation-backed internal Q&A assistant over compliance SOP documents.', 'new', ${sqlEscape(nowIso)}, ${sqlEscape(nowIso)});`
  );
}

const tempSqlPath = path.join(os.tmpdir(), `elevante-seed-${Date.now()}.sql`);
fs.writeFileSync(tempSqlPath, sqlParts.join("\n"), "utf8");

try {
  const wranglerBin = path.resolve(process.cwd(), "node_modules/wrangler/bin/wrangler.js");
  execFileSync(
    process.execPath,
    [wranglerBin, "d1", "execute", "elevante-db", targetFlag, `--file=${tempSqlPath}`],
    { stdio: "inherit" }
  );
  console.log(`\nSeeded elevante-db (${targetFlag}) successfully.`);
  console.log(`Super Admin email: ${ADMIN_EMAIL}`);
  if (!isRemote) {
    console.log(`Customer demo email: ${CUSTOMER_EMAIL}`);
  }
} finally {
  fs.unlinkSync(tempSqlPath);
}
