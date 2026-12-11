"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPublicEnv } from "@/config/env";
import { requireAuth } from "@/lib/auth/guards";
import { getDefaultHomeForRole } from "@/lib/auth/rbac";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import {
  createUserSession,
  getRawSessionTokenFromCookies,
  revokeCurrentSession,
  revokeUserSessions,
} from "@/lib/auth/session";
import { generateOpaqueToken, hashPassword, sha256Hex, verifyPassword } from "@/lib/db/crypto-auth";
import {
  execRun,
  getD1Database,
  isD1Configured,
  normalizeD1Error,
  queryOne,
  resolveAuthSecret,
  toBool,
} from "@/lib/db/d1";
import {
  getEmailConfigStatus,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "@/lib/email/resend";
import { extractClientIp } from "@/lib/security/ip";
import { LEGAL_POLICY_VERSION, needsLegalPolicyAcceptance } from "@/lib/security/compliance";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { verifyTurnstileRequest } from "@/lib/security/turnstile";
import type { TurnstileAction } from "@/lib/security/turnstile-core";
import { recordAuditLog } from "@/lib/services/audit.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type UpdateProfileInput,
} from "@/lib/validations/auth";
import type { ActionResult, UserRole } from "@/types";
import type { Json } from "@/types/database";

async function ensureAuthConfigured(): Promise<ActionResult<never> | null> {
  if (!(await isD1Configured()) || !(await resolveAuthSecret())) {
    return fail(
      "CONFIGURATION_ERROR",
      "Authentication requires Cloudflare D1 binding and AUTH_SECRET to be configured."
    );
  }
  return null;
}

async function resolveRequestMeta() {
  try {
    const hdrs = await headers();
    return {
      ipAddress: extractClientIp(hdrs),
      userAgent: hdrs.get("user-agent"),
    };
  } catch {
    return { ipAddress: "unknown", userAgent: null };
  }
}

async function enforceTurnstileOrFail(
  token: string | undefined,
  expectedAction: TurnstileAction,
  ipAddress: string
): Promise<ActionResult<never> | null> {
  const verdict = await verifyTurnstileRequest({
    token,
    expectedAction,
    remoteIp: ipAddress,
  });
  if (!verdict.ok) {
    return fail("FORBIDDEN", verdict.message);
  }
  return null;
}

export async function registerAction(
  rawInput: RegisterInput
): Promise<ActionResult<{ email: string; requiresEmailVerification: boolean }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const { ipAddress, userAgent } = await resolveRequestMeta();

    const turnstileError = await enforceTurnstileOrFail(
      parsed.data.turnstileToken,
      "register",
      ipAddress
    );
    if (turnstileError) return turnstileError;

    await enforceRateLimit({
      key: `register:${ipAddress}`,
      maxRequests: 10,
      windowSeconds: 3600,
    });

    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM profiles WHERE email = ?1 LIMIT 1`,
      [emailNormalized]
    );
    if (existing) {
      return fail("CONFLICT", "An account with this email address already exists.");
    }

    const customerRole = await queryOne<{ id: string }>(
      `SELECT id FROM roles WHERE slug = 'customer' LIMIT 1`
    );
    if (!customerRole) {
      return fail("DATABASE_ERROR", "System customer role is missing from D1 seed.");
    }

    const userId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const { hash, salt, iterations } = await hashPassword(parsed.data.password);
    const emailStatus = await getEmailConfigStatus();
    const requiresEmailVerification = emailStatus.readyForExternalRecipients;
    const emailVerifiedAt = requiresEmailVerification ? null : nowIso;

    const db = await getD1Database();
    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO profiles (
             id, role_id, full_name, email, company_name, is_active, terms_accepted_at, terms_version, created_at, updated_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?7, ?6, ?6)`
        )
        .bind(
          userId,
          customerRole.id,
          parsed.data.fullName.trim(),
          emailNormalized,
          parsed.data.companyName?.trim() || null,
          nowIso,
          LEGAL_POLICY_VERSION
        ),
      db
        .prepare(
          `INSERT INTO auth_credentials (
             user_id, password_hash, password_salt, iterations, email_verified_at, updated_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
        )
        .bind(userId, hash, salt, iterations, emailVerifiedAt, nowIso),
    ];

    let verifyUrl: string | null = null;
    if (requiresEmailVerification) {
      const rawToken = generateOpaqueToken(32);
      const tokenHash = await sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 86_400_000).toISOString();

      statements.push(
        db
          .prepare(
            `INSERT INTO auth_tokens (id, token_hash, user_id, purpose, expires_at, created_at)
             VALUES (?1, ?2, ?3, 'email_verification', ?4, ?5)`
          )
          .bind(crypto.randomUUID(), tokenHash, userId, expiresAt, nowIso)
      );

      verifyUrl = `${NEXT_PUBLIC_SITE_URL}/api/auth/callback?token=${encodeURIComponent(rawToken)}&next=/dashboard`;
    }

    await db.batch(statements);

    if (verifyUrl) {
      const delivery = await sendVerificationEmail({
        recipientEmail: emailNormalized,
        recipientName: parsed.data.fullName.trim(),
        verifyUrl,
      });

      if (!delivery.sent) {
        // Avoid locking out customers behind an unconfirmed row when email delivery fails.
        await execRun(`DELETE FROM profiles WHERE id = ?1`, [userId]).catch(() => {});
        return fail(
          "INTERNAL_ERROR",
          "We could not send your verification email right now. Please try again shortly or contact elevante529@gmail.com."
        );
      }

      await recordAuditLog({
        actorId: userId,
        actorEmail: emailNormalized,
        action: "legal.terms_accepted",
        entityType: "profile",
        entityId: userId,
        newValues: {
          version: LEGAL_POLICY_VERSION,
          flow: "register",
          ip: ipAddress,
        } as unknown as Json,
      });

      return ok({
        email: emailNormalized,
        requiresEmailVerification: true,
      });
    }

    await recordAuditLog({
      actorId: userId,
      actorEmail: emailNormalized,
      action: "legal.terms_accepted",
      entityType: "profile",
      entityId: userId,
      newValues: {
        version: LEGAL_POLICY_VERSION,
        flow: "register",
        ip: ipAddress,
      } as unknown as Json,
    });

    await createUserSession({ userId, ipAddress, userAgent });
    return ok({
      email: emailNormalized,
      requiresEmailVerification: false,
    });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function loginAction(
  rawInput: LoginInput,
  requestedNext?: string | null
): Promise<ActionResult<{ redirectTo: string }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const { ipAddress, userAgent } = await resolveRequestMeta();

    const turnstileError = await enforceTurnstileOrFail(
      parsed.data.turnstileToken,
      "login",
      ipAddress
    );
    if (turnstileError) return turnstileError;

    await enforceRateLimit({
      key: `login:${ipAddress}:${emailNormalized}`,
      maxRequests: 15,
      windowSeconds: 900,
    });

    const userRow = await queryOne<{
      id: string;
      is_active: number | boolean;
      terms_accepted_at: string | null;
      terms_version: string | null;
      role_slug: string;
      password_hash: string;
      password_salt: string;
      iterations: number;
      email_verified_at: string | null;
    }>(
      `SELECT
         p.id,
         p.is_active,
         p.terms_accepted_at,
         p.terms_version,
         r.slug AS role_slug,
         c.password_hash,
         c.password_salt,
         c.iterations,
         c.email_verified_at
       FROM profiles p
       JOIN roles r ON r.id = p.role_id
       JOIN auth_credentials c ON c.user_id = p.id
       WHERE p.email = ?1
       LIMIT 1`,
      [emailNormalized]
    );

    if (!userRow) {
      return fail("UNAUTHORIZED", "Invalid email or password.");
    }

    const passwordValid = await verifyPassword(
      parsed.data.password,
      userRow.password_hash,
      userRow.password_salt,
      userRow.iterations
    );

    if (!passwordValid) {
      return fail("UNAUTHORIZED", "Invalid email or password.");
    }

    if (!toBool(userRow.is_active)) {
      return fail("FORBIDDEN", "This account has been deactivated. Contact support.");
    }

    if (!userRow.email_verified_at && (await getEmailConfigStatus()).readyForExternalRecipients) {
      return fail(
        "FORBIDDEN",
        "Please verify your email address before signing in. Check your inbox or request a new link."
      );
    }

    const requiresConsent = needsLegalPolicyAcceptance({
      termsAcceptedAt: userRow.terms_accepted_at,
      termsVersion: userRow.terms_version,
    });
    if (requiresConsent && parsed.data.acceptLegalTerms !== true) {
      return fail(
        "FORBIDDEN",
        "First-time sign-in requires accepting ELEVANTE's Privacy Policy, Terms & Conditions, and Acceptable Use Policy below.",
        {
          acceptLegalTerms: [
            "Please tick the agreement checkbox below to complete your first-time sign-in.",
          ],
        }
      );
    }

    if (requiresConsent) {
      const consentNowIso = new Date().toISOString();
      await execRun(
        `UPDATE profiles SET terms_accepted_at = ?1, terms_version = ?2, updated_at = ?1 WHERE id = ?3`,
        [consentNowIso, LEGAL_POLICY_VERSION, userRow.id]
      );
      await recordAuditLog({
        actorId: userRow.id,
        actorEmail: emailNormalized,
        action: "legal.terms_accepted",
        entityType: "profile",
        entityId: userRow.id,
        newValues: {
          version: LEGAL_POLICY_VERSION,
          flow: "first_login",
          ip: ipAddress,
        } as unknown as Json,
      });
    }

    await createUserSession({
      userId: userRow.id,
      ipAddress,
      userAgent,
    });

    const role = (userRow.role_slug as UserRole) || "customer";
    const defaultHome = getDefaultHomeForRole(role);
    const safeNext = requestedNext ? sanitizeRedirectPath(requestedNext, defaultHome) : defaultHome;
    const redirectTo =
      safeNext.startsWith("/admin") && role === "customer" ? "/dashboard" : safeNext;

    return ok({ redirectTo });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function forgotPasswordAction(
  rawInput: ForgotPasswordInput
): Promise<ActionResult<{ submitted: true }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const { ipAddress } = await resolveRequestMeta();
    const turnstileError = await enforceTurnstileOrFail(
      parsed.data.turnstileToken,
      "forgot_password",
      ipAddress
    );
    if (turnstileError) return turnstileError;

    await enforceRateLimit({
      key: `forgot_password:${ipAddress}`,
      maxRequests: 8,
      windowSeconds: 900,
    });

    const emailStatus = await getEmailConfigStatus();
    if (!emailStatus.readyForExternalRecipients) {
      return fail(
        "CONFIGURATION_ERROR",
        "Automated password recovery emails are not active yet. Email elevante529@gmail.com from your registered address for manual recovery."
      );
    }

    const user = await queryOne<{ id: string; full_name: string; is_active: number | boolean }>(
      `SELECT id, full_name, is_active FROM profiles WHERE email = ?1 LIMIT 1`,
      [emailNormalized]
    );

    if (user && toBool(user.is_active)) {
      const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
      const rawToken = generateOpaqueToken(32);
      const tokenHash = await sha256Hex(rawToken);
      const tokenId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();

      await execRun(
        `INSERT INTO auth_tokens (id, token_hash, user_id, purpose, expires_at, created_at)
         VALUES (?1, ?2, ?3, 'password_reset', ?4, ?5)`,
        [tokenId, tokenHash, user.id, expiresAt, nowIso]
      );

      const delivery = await sendPasswordResetEmail({
        recipientEmail: emailNormalized,
        recipientName: user.full_name,
        resetUrl: `${NEXT_PUBLIC_SITE_URL}/api/auth/callback?token=${encodeURIComponent(rawToken)}&next=/reset-password`,
      });

      if (!delivery.sent) {
        await execRun(`DELETE FROM auth_tokens WHERE id = ?1`, [tokenId]).catch(() => {});
        return fail(
          "INTERNAL_ERROR",
          "We could not deliver the password recovery email right now. Please try again shortly or email elevante529@gmail.com."
        );
      }
    }

    // Always return generic success to prevent account email enumeration.
    return ok({ submitted: true });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function resetPasswordAction(
  rawInput: ResetPasswordInput
): Promise<ActionResult<{ updated: true }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const user = await requireAuth();
    const requiresConsent = needsLegalPolicyAcceptance(user);
    if (requiresConsent && parsed.data.acceptLegalTerms !== true) {
      return fail(
        "VALIDATION_ERROR",
        "Please tick the Privacy Policy & Terms agreement to finish setting your password.",
        {
          acceptLegalTerms: [
            "Please accept the Privacy Policy, Terms & Conditions, and Acceptable Use Policy.",
          ],
        }
      );
    }

    const { hash, salt, iterations } = await hashPassword(parsed.data.password);
    const nowIso = new Date().toISOString();
    const { ipAddress } = await resolveRequestMeta();

    await execRun(
      `UPDATE auth_credentials
       SET password_hash = ?1, password_salt = ?2, iterations = ?3, updated_at = ?4
       WHERE user_id = ?5`,
      [hash, salt, iterations, nowIso, user.id]
    );

    if (requiresConsent) {
      await execRun(
        `UPDATE profiles SET terms_accepted_at = ?1, terms_version = ?2, updated_at = ?1 WHERE id = ?3`,
        [nowIso, LEGAL_POLICY_VERSION, user.id]
      );
      await recordAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: "legal.terms_accepted",
        entityType: "profile",
        entityId: user.id,
        newValues: {
          version: LEGAL_POLICY_VERSION,
          flow: "password_setup",
          ip: ipAddress,
        } as unknown as Json,
      });
    }

    const currentToken = await getRawSessionTokenFromCookies();
    await revokeUserSessions({
      userId: user.id,
      exceptTokenHash: currentToken?.tokenHash,
    });

    return ok({ updated: true });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function resendVerificationAction(
  email: string,
  turnstileToken?: string
): Promise<ActionResult<{ sent: true }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = forgotPasswordSchema.safeParse({ email, turnstileToken });
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const { ipAddress } = await resolveRequestMeta();
    const turnstileError = await enforceTurnstileOrFail(
      parsed.data.turnstileToken,
      "verify_email",
      ipAddress
    );
    if (turnstileError) return turnstileError;

    await enforceRateLimit({
      key: `resend_verify:${ipAddress}`,
      maxRequests: 6,
      windowSeconds: 900,
    });

    const emailStatus = await getEmailConfigStatus();
    if (!emailStatus.readyForExternalRecipients) {
      return fail(
        "CONFIGURATION_ERROR",
        "Automated verification emails are not enabled yet. You can sign in directly or contact elevante529@gmail.com."
      );
    }

    const user = await queryOne<{
      id: string;
      full_name: string;
      is_active: number | boolean;
      email_verified_at: string | null;
    }>(
      `SELECT p.id, p.full_name, p.is_active, c.email_verified_at
       FROM profiles p
       JOIN auth_credentials c ON c.user_id = p.id
       WHERE p.email = ?1
       LIMIT 1`,
      [emailNormalized]
    );

    if (user && toBool(user.is_active) && !user.email_verified_at) {
      const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
      const rawToken = generateOpaqueToken(32);
      const tokenHash = await sha256Hex(rawToken);
      const tokenId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 86_400_000).toISOString();

      await execRun(
        `INSERT INTO auth_tokens (id, token_hash, user_id, purpose, expires_at, created_at)
         VALUES (?1, ?2, ?3, 'email_verification', ?4, ?5)`,
        [tokenId, tokenHash, user.id, expiresAt, nowIso]
      );

      const delivery = await sendVerificationEmail({
        recipientEmail: emailNormalized,
        recipientName: user.full_name,
        verifyUrl: `${NEXT_PUBLIC_SITE_URL}/api/auth/callback?token=${encodeURIComponent(rawToken)}&next=/dashboard`,
      });

      if (!delivery.sent) {
        await execRun(`DELETE FROM auth_tokens WHERE id = ?1`, [tokenId]).catch(() => {});
        return fail(
          "INTERNAL_ERROR",
          "Could not dispatch the verification email right now. Please try again shortly."
        );
      }
    }

    return ok({ sent: true });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function updateProfileAction(
  rawInput: UpdateProfileInput
): Promise<ActionResult<{ updated: true }>> {
  const unconfigured = await ensureAuthConfigured();
  if (unconfigured) return unconfigured;

  const parsed = updateProfileSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: normalizeActionError(parsed.error) };
  }

  try {
    const user = await requireAuth();
    const nowIso = new Date().toISOString();

    try {
      await execRun(
        `UPDATE profiles
         SET full_name = ?1, phone = ?2, company_name = ?3, job_title = ?4, updated_at = ?5
         WHERE id = ?6`,
        [
          parsed.data.fullName.trim(),
          parsed.data.phone || null,
          parsed.data.companyName || null,
          parsed.data.jobTitle || null,
          nowIso,
          user.id,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/settings");
    return ok({ updated: true });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function signOutAction(): Promise<void> {
  await revokeCurrentSession();
  redirect("/login");
}
