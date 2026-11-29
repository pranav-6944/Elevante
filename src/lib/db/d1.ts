import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AppError } from "@/lib/utils/errors";

export interface RuntimeCloudflareEnv {
  DB?: D1Database;
  STORAGE?: R2Bucket;
  AUTH_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  CONTACT_NOTIFICATION_EMAIL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  NEXT_PUBLIC_TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  NEXT_PUBLIC_CF_ANALYTICS_TOKEN?: string;
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?: string;
}

export async function getOptionalCloudflareEnv(): Promise<RuntimeCloudflareEnv | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx?.env ?? null) as unknown as RuntimeCloudflareEnv | null;
  } catch {
    return null;
  }
}

export async function isD1Configured(): Promise<boolean> {
  const env = await getOptionalCloudflareEnv();
  return Boolean(env?.DB);
}

export async function getD1Database(): Promise<D1Database> {
  const env = await getOptionalCloudflareEnv();
  if (!env?.DB) {
    throw new AppError(
      "CONFIGURATION_ERROR",
      "Cloudflare D1 database binding (DB) is not available in this runtime.",
      503
    );
  }
  return env.DB;
}

export async function resolveAuthSecret(): Promise<string | null> {
  const env = await getOptionalCloudflareEnv();
  const candidate = env?.AUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (!candidate || candidate.length < 16) return null;
  return candidate;
}

export async function queryAll<T>(sql: string, params: ReadonlyArray<unknown> = []): Promise<T[]> {
  const db = await getD1Database();
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const { results } = await stmt.all<T>();
  return results ?? [];
}

export async function queryOne<T>(
  sql: string,
  params: ReadonlyArray<unknown> = []
): Promise<T | null> {
  const db = await getD1Database();
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  const row = await stmt.first<T>();
  return row ?? null;
}

export async function execRun(sql: string, params: ReadonlyArray<unknown> = []): Promise<D1Result> {
  const db = await getD1Database();
  const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
  return stmt.run();
}

export async function nextSequenceCode(
  sequenceName: "project_code" | "quote_number" | "receipt_number",
  prefix: "ELV" | "QT" | "RCP"
): Promise<string> {
  const db = await getD1Database();
  const row = await db
    .prepare(
      `INSERT INTO sequences (name, value)
       VALUES (?1, 1001)
       ON CONFLICT(name) DO UPDATE SET value = sequences.value + 1
       RETURNING value`
    )
    .bind(sequenceName)
    .first<{ value: number }>();

  const nextVal = row?.value ?? 1001;
  return `${prefix}-${nextVal}`;
}

export function toBool(value: unknown): boolean {
  return value === true || value === 1 || value === "1";
}

export function fromBool(value: boolean): number {
  return value ? 1 : 0;
}

export function parseJsonValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== "string") return raw as T;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

export function normalizeD1Error(
  error: unknown,
  fallback = "Unable to complete database operation."
): AppError {
  if (error instanceof AppError) return error;
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (message.includes("UNIQUE constraint failed")) {
    return new AppError("CONFLICT", "A record with this identifier already exists.", 409);
  }
  if (message.includes("FOREIGN KEY constraint failed")) {
    return new AppError("VALIDATION_ERROR", "Referenced resource does not exist.", 400);
  }
  if (message.includes("CHECK constraint failed")) {
    return new AppError("VALIDATION_ERROR", "Submitted value violates data constraints.", 400);
  }
  return new AppError("DATABASE_ERROR", fallback, 500);
}
