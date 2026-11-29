-- ELEVANTE Migration 0004: Align platform upload_limits setting with Option A (D1 fallback 10 MB/file, 25 MB total)
-- Option B upgrade reminder: once Cloudflare R2 (`elevante-storage`) is bound in wrangler.jsonc,
-- storage limits scale automatically via `resolveUploadLimits(true)` in src/lib/storage/limits.ts (25 / 50 / 90 MB),
-- and this setting row can be updated to reflect R2 limits if displayed in /admin/settings.

INSERT OR REPLACE INTO platform_settings (key, value, description, is_public)
VALUES (
  'upload_limits',
  '{"referenceMaxBytes":10485760,"deliverableMaxBytes":10485760,"publicMediaMaxBytes":10485760,"maxTotalRequestBytes":26214400,"mode":"d1_fallback"}',
  'File upload size caps in bytes (Option A D1 fallback: 10 MB/file, 25 MB batch)',
  0
);

