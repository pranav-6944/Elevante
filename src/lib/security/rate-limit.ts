import "server-only";
import { execRun, getD1Database, getOptionalCloudflareEnv, queryOne } from "@/lib/db/d1";
import { AppError } from "@/lib/utils/errors";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: string;
}

export async function enforceRateLimit({
  key,
  maxRequests,
  windowSeconds,
}: {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const env = await getOptionalCloudflareEnv();
  if (!env?.DB) {
    throw new AppError(
      "CONFIGURATION_ERROR",
      "Rate limiting requires Cloudflare D1 database binding.",
      503
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const windowCutoffIso = new Date(nowMs - windowSeconds * 1000).toISOString();

  await getD1Database();
  const row = await queryOne<{ window_start: string; request_count: number }>(
    `INSERT INTO rate_limits (key, window_start, request_count)
     VALUES (?1, ?2, 1)
     ON CONFLICT(key) DO UPDATE SET
       window_start = CASE
         WHEN rate_limits.window_start <= ?3 THEN ?2
         ELSE rate_limits.window_start
       END,
       request_count = CASE
         WHEN rate_limits.window_start <= ?3 THEN 1
         ELSE rate_limits.request_count + 1
       END
     RETURNING window_start, request_count`,
    [key, nowIso, windowCutoffIso]
  );

  if (!row) {
    throw new AppError("INTERNAL_ERROR", "Rate limit check returned empty response.", 500);
  }

  const windowStartMs = Date.parse(row.window_start);
  const resetAt = new Date(
    (Number.isFinite(windowStartMs) ? windowStartMs : nowMs) + windowSeconds * 1000
  ).toISOString();
  const allowed = row.request_count <= maxRequests;

  if (!allowed) {
    throw new AppError(
      "RATE_LIMITED",
      "Too many requests. Please wait a few minutes and try again.",
      429
    );
  }

  // Best-effort cleanup of stale buckets (~1% sampling avoids unnecessary writes).
  if (Math.random() < 0.02) {
    await execRun(`DELETE FROM rate_limits WHERE window_start < ?1`, [
      new Date(nowMs - 86_400_000).toISOString(),
    ]).catch(() => undefined);
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - row.request_count),
    resetAt,
  };
}
