import "server-only";
import { cookies, headers } from "next/headers";
import {
  createSignedSessionCookieValue,
  generateOpaqueToken,
  sha256Hex,
  verifySignedSessionCookieValue,
} from "@/lib/db/crypto-auth";
import {
  execRun,
  isD1Configured,
  queryAll,
  queryOne,
  resolveAuthSecret,
  toBool,
} from "@/lib/db/d1";
import type { UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "elevante_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface AuthProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  companyName: string | null;
  jobTitle: string | null;
  role: UserRole;
  roleName: string;
  isActive: boolean;
  termsAcceptedAt: string | null;
  termsVersion: string | null;
  permissions: string[];
}

interface SessionProfileRow {
  session_id: string;
  user_id: string;
  expires_at: string;
  email: string;
  full_name: string;
  phone: string | null;
  company_name: string | null;
  job_title: string | null;
  is_active: number | boolean;
  terms_accepted_at: string | null;
  terms_version: string | null;
  role_id: string;
  role_slug: string;
  role_name: string;
}

async function shouldUseSecureCookie(): Promise<boolean> {
  try {
    const hdrs = await headers();
    const proto = hdrs.get("x-forwarded-proto");
    if (proto) {
      return proto.split(",")[0]?.trim() === "https";
    }
    const host = hdrs.get("host") ?? "";
    if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
      return false;
    }
  } catch {
    // Ignore when headers() is unavailable
  }
  return process.env.NODE_ENV === "production";
}

export async function getRawSessionTokenFromCookies(): Promise<{
  rawToken: string;
  tokenHash: string;
} | null> {
  // Read request cookies first so Next.js 16 Cache Components treats callers as dynamic before runtime env/time checks.
  const cookieStore = await cookies();
  const signedCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!signedCookie) return null;

  const secret = await resolveAuthSecret();
  if (!secret) return null;

  const rawToken = await verifySignedSessionCookieValue(signedCookie, secret);
  if (!rawToken) return null;

  return {
    rawToken,
    tokenHash: await sha256Hex(rawToken),
  };
}

export async function getCurrentAuthProfile(): Promise<AuthProfile | null> {
  const tokenInfo = await getRawSessionTokenFromCookies();
  if (!tokenInfo) return null;

  if (!(await isD1Configured())) return null;

  const nowIso = new Date().toISOString();
  const row = await queryOne<SessionProfileRow>(
    `SELECT
       s.id AS session_id,
       p.id AS user_id,
       s.expires_at,
       p.email,
       p.full_name,
       p.phone,
       p.company_name,
       p.job_title,
       p.is_active,
       p.terms_accepted_at,
       p.terms_version,
       p.role_id,
       r.slug AS role_slug,
       r.name AS role_name
     FROM auth_sessions s
     JOIN profiles p ON p.id = s.user_id
     JOIN roles r ON r.id = p.role_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND p.is_active = 1
     LIMIT 1`,
    [tokenInfo.tokenHash, nowIso]
  );

  if (!row) return null;

  const role = row.role_slug as UserRole;
  let permissions: string[] = [];

  if (role === "super_admin") {
    permissions = ["*"];
  } else {
    const permRows = await queryAll<{ code: string }>(
      `SELECT perm.code
       FROM role_permissions rp
       JOIN permissions perm ON perm.id = rp.permission_id
       WHERE rp.role_id = ?1`,
      [row.role_id]
    );
    permissions = permRows.map((p) => p.code);
  }

  return {
    id: row.user_id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    companyName: row.company_name,
    jobTitle: row.job_title,
    role,
    roleName: row.role_name,
    isActive: toBool(row.is_active),
    termsAcceptedAt: row.terms_accepted_at ?? null,
    termsVersion: row.terms_version ?? null,
    permissions,
  };
}

export async function createUserSession({
  userId,
  ipAddress,
  userAgent,
}: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  const secret = await resolveAuthSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET must be configured before issuing sessions.");
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const signedCookie = await createSignedSessionCookieValue(rawToken, secret);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();

  await execRun(
    `INSERT INTO auth_sessions (
       id, token_hash, user_id, expires_at, ip_address, user_agent, created_at, last_seen_at
     ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)`,
    [
      crypto.randomUUID(),
      tokenHash,
      userId,
      expiresAt,
      ipAddress ?? null,
      userAgent ? userAgent.slice(0, 300) : null,
      nowIso,
    ]
  );

  await execRun(`UPDATE profiles SET last_seen_at = ?1 WHERE id = ?2`, [nowIso, userId]).catch(
    () => undefined
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signedCookie, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: await shouldUseSecureCookie(),
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  try {
    const tokenInfo = await getRawSessionTokenFromCookies();
    if (tokenInfo && (await isD1Configured())) {
      await execRun(`DELETE FROM auth_sessions WHERE token_hash = ?1`, [tokenInfo.tokenHash]);
    }
  } finally {
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: await shouldUseSecureCookie(),
      maxAge: 0,
    });
  }
}

export async function revokeUserSessions({
  userId,
  exceptTokenHash,
}: {
  userId: string;
  exceptTokenHash?: string;
}): Promise<void> {
  if (!(await isD1Configured())) return;
  if (exceptTokenHash) {
    await execRun(`DELETE FROM auth_sessions WHERE user_id = ?1 AND token_hash != ?2`, [
      userId,
      exceptTokenHash,
    ]);
  } else {
    await execRun(`DELETE FROM auth_sessions WHERE user_id = ?1`, [userId]);
  }
}
