import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "migrations");

test("Cloudflare D1 SQLite migrations exist, define all core tables, and seed RBAC + catalog", () => {
  const initSql = fs.readFileSync(path.join(MIGRATIONS_DIR, "0001_init.sql"), "utf8");
  const seedSql = fs.readFileSync(path.join(MIGRATIONS_DIR, "0002_seed.sql"), "utf8");

  const tableMatches = [...initSql.matchAll(/CREATE TABLE IF NOT EXISTS ([a-z0-9_]+)/g)].map(
    (m) => m[1]
  );

  assert.ok(tableMatches.length >= 28, `Expected >=28 tables, found ${tableMatches.length}`);

  for (const requiredTable of [
    "roles",
    "permissions",
    "role_permissions",
    "profiles",
    "auth_credentials",
    "auth_sessions",
    "auth_tokens",
    "blob_objects",
    "blob_chunks",
    "services",
    "project_requests",
    "quotations",
    "deliverables",
    "audit_logs",
    "rate_limits",
    "sequences",
  ]) {
    assert.ok(tableMatches.includes(requiredTable), `Missing D1 table ${requiredTable}`);
  }

  assert.equal(initSql.includes("uuid_generate_v4"), false, "Must use SQLite-compatible DDL");
  assert.equal(initSql.includes("public."), false, "Must not use Postgres schema prefixes");
  assert.ok(seedSql.includes("'super_admin'"));
  assert.ok(seedSql.includes("'customer'"));
  assert.ok(seedSql.includes("'services.manage'"));
});
