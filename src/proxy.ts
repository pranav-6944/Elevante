import { NextResponse, type NextRequest } from "next/server";
import { getDefaultHomeForRole, isAdminPanelRole } from "@/lib/auth/rbac";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { sha256Hex, verifySignedSessionCookieValue } from "@/lib/db/crypto-auth";
import { isD1Configured, queryOne, resolveAuthSecret } from "@/lib/db/d1";
import type { UserRole } from "@/types";

const AUTH_ROUTES = new Set(["/login", "/register", "/forgot-password", "/verify-email"]);

function startsWithSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

async function resolveMiddlewareSession(request: NextRequest): Promise<{
  userId: string;
  role: UserRole;
} | null> {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieValue) return null;

  const secret = await resolveAuthSecret();
  if (!secret || !(await isD1Configured())) return null;

  const rawToken = await verifySignedSessionCookieValue(cookieValue, secret);
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await queryOne<{ user_id: string; role_slug: string }>(
    `SELECT p.id AS user_id, r.slug AS role_slug
     FROM auth_sessions s
     JOIN profiles p ON p.id = s.user_id
     JOIN roles r ON r.id = p.role_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND p.is_active = 1
     LIMIT 1`,
    [tokenHash, nowIso]
  );

  if (!row) return null;
  return {
    userId: row.user_id,
    role: row.role_slug as UserRole,
  };
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtectedDashboard = startsWithSegment(pathname, "/dashboard");
  const isProtectedAdmin = startsWithSegment(pathname, "/admin");
  const isAuthPage = AUTH_ROUTES.has(pathname);

  if (!isProtectedDashboard && !isProtectedAdmin && !isAuthPage) {
    return NextResponse.next();
  }

  const session = await resolveMiddlewareSession(request);

  if (isProtectedDashboard || isProtectedAdmin) {
    if (!session) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (isProtectedAdmin && !isAdminPanelRole(session.role)) {
      const portalUrl = request.nextUrl.clone();
      portalUrl.pathname = "/dashboard";
      portalUrl.search = "";
      return NextResponse.redirect(portalUrl);
    }
  }

  if (isAuthPage && session) {
    const destUrl = request.nextUrl.clone();
    destUrl.pathname = getDefaultHomeForRole(session.role);
    destUrl.search = "";
    return NextResponse.redirect(destUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/verify-email",
  ],
};
