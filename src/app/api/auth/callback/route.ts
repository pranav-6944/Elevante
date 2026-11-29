import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { createUserSession } from "@/lib/auth/session";
import { sha256Hex } from "@/lib/db/crypto-auth";
import { execRun, isD1Configured, queryOne } from "@/lib/db/d1";
import { extractClientIp } from "@/lib/security/ip";

interface TokenLookupRow {
  id: string;
  user_id: string;
  purpose: "email_verification" | "password_reset";
  expires_at: string;
  used_at: string | null;
  is_active: number | boolean;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const rawToken = searchParams.get("token")?.trim();
  const next = sanitizeRedirectPath(searchParams.get("next"), "/dashboard");

  if (!(await isD1Configured())) {
    return NextResponse.redirect(`${origin}/login?error=database_not_configured`);
  }

  if (!rawToken || !/^[0-9a-f]{32,128}$/i.test(rawToken)) {
    return NextResponse.redirect(`${origin}/login?error=invalid_auth_link`);
  }

  try {
    const tokenHash = await sha256Hex(rawToken);
    const nowIso = new Date().toISOString();

    const record = await queryOne<TokenLookupRow>(
      `SELECT t.id, t.user_id, t.purpose, t.expires_at, t.used_at, p.is_active
       FROM auth_tokens t
       JOIN profiles p ON p.id = t.user_id
       WHERE t.token_hash = ?1`,
      [tokenHash]
    );

    if (!record || record.used_at !== null || record.expires_at <= nowIso || !record.is_active) {
      return NextResponse.redirect(`${origin}/login?error=verification_failed`);
    }

    await execRun(`UPDATE auth_tokens SET used_at = ?1 WHERE id = ?2`, [nowIso, record.id]);

    if (record.purpose === "email_verification") {
      await execRun(
        `UPDATE auth_credentials SET email_verified_at = ?1, updated_at = ?1 WHERE user_id = ?2`,
        [nowIso, record.user_id]
      );
    } else if (record.purpose === "password_reset") {
      // Completing a recovery/setup link proves inbox control for converted-enquiry accounts.
      await execRun(
        `UPDATE auth_credentials SET email_verified_at = COALESCE(email_verified_at, ?1), updated_at = ?1 WHERE user_id = ?2`,
        [nowIso, record.user_id]
      );
    }

    await createUserSession({
      userId: record.user_id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
    });

    const destination =
      record.purpose === "password_reset"
        ? "/reset-password"
        : sanitizeRedirectPath(next, "/dashboard");

    return NextResponse.redirect(`${origin}${destination}`);
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }
}
