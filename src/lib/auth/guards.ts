import "server-only";
import { redirect } from "next/navigation";
import { AppError } from "@/lib/utils/errors";
import type { UserRole } from "@/types";
import { getCurrentAuthProfile, type AuthProfile } from "./session";

export function profileHasPermission(profile: AuthProfile, permissionCode: string): boolean {
  if (profile.role === "super_admin") return true;
  return profile.permissions.includes("*") || profile.permissions.includes(permissionCode);
}

export async function requireAuth(): Promise<AuthProfile> {
  const profile = await getCurrentAuthProfile();
  if (!profile) {
    throw new AppError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }
  if (!profile.isActive) {
    throw new AppError("FORBIDDEN", "Your account has been deactivated.", 403);
  }
  return profile;
}

export async function requireRole(allowedRoles: readonly UserRole[]): Promise<AuthProfile> {
  const profile = await requireAuth();
  if (!allowedRoles.includes(profile.role)) {
    throw new AppError("FORBIDDEN", "You do not have permission for this action.", 403);
  }
  return profile;
}

export async function requirePermission(permissionCode: string): Promise<AuthProfile> {
  const profile = await requireAuth();
  if (!profileHasPermission(profile, permissionCode)) {
    throw new AppError("FORBIDDEN", "Insufficient permission for this operation.", 403);
  }
  return profile;
}

export async function requireAuthOrRedirect(nextPath = "/dashboard"): Promise<AuthProfile> {
  const profile = await getCurrentAuthProfile();
  if (!profile || !profile.isActive) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return profile;
}

export async function requireRoleOrRedirect(
  allowedRoles: readonly UserRole[],
  options?: { nextPath?: string; unauthorizedRedirect?: string }
): Promise<AuthProfile> {
  const profile = await requireAuthOrRedirect(options?.nextPath ?? "/admin");
  if (!allowedRoles.includes(profile.role)) {
    redirect(options?.unauthorizedRedirect ?? "/dashboard");
  }
  return profile;
}

export async function requirePermissionOrRedirect(
  permissionCode: string,
  options?: { nextPath?: string; unauthorizedRedirect?: string }
): Promise<AuthProfile> {
  const profile = await requireAuthOrRedirect(options?.nextPath ?? "/admin");
  if (!profileHasPermission(profile, permissionCode)) {
    redirect(options?.unauthorizedRedirect ?? "/admin");
  }
  return profile;
}
