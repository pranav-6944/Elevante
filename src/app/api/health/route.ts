import { NextResponse } from "next/server";
import { getPublicEnv } from "@/config/env";
import { isD1Configured, queryOne, resolveAuthSecret } from "@/lib/db/d1";
import { getEmailConfigStatus } from "@/lib/email/resend";
import { getTurnstileConfigStatus } from "@/lib/security/turnstile";
import { getStorageBackendInfo } from "@/lib/storage/blobs";

export async function GET() {
  const pubEnv = getPublicEnv();
  const d1Bound = await isD1Configured();
  const authSecretConfigured = Boolean(await resolveAuthSecret());
  const storage = await getStorageBackendInfo();
  const email = await getEmailConfigStatus();
  const turnstile = await getTurnstileConfigStatus();

  let dbConnected = false;
  let tablesReady = false;

  if (d1Bound) {
    try {
      const row = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name = 'roles'`
      );
      dbConnected = true;
      tablesReady = (row?.cnt ?? 0) > 0;
    } catch {
      dbConnected = false;
    }
  }

  return NextResponse.json(
    {
      ok: true,
      service: "elevante",
      runtime: "cloudflare-workers",
      database: {
        provider: "cloudflare-d1",
        configured: d1Bound,
        connected: dbConnected,
        tablesReady,
      },
      storage,
      auth: {
        configured: authSecretConfigured,
      },
      email: {
        configured: email.apiKeyConfigured && email.fromEmailConfigured,
        readyForExternalRecipients: email.readyForExternalRecipients,
        usingSandboxSender: email.usingSandboxSender,
        fromDomain: email.fromDomain,
      },
      botProtection: {
        provider: "cloudflare-turnstile",
        configured: turnstile.configured,
        enforcing: turnstile.enforcing,
      },
      analytics: {
        webAnalyticsTokenConfigured: Boolean(pubEnv.NEXT_PUBLIC_CF_ANALYTICS_TOKEN),
        searchConsoleVerified: Boolean(pubEnv.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION),
      },
    },
    { status: 200 }
  );
}
