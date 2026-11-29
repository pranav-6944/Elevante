"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPublicEnv } from "@/config/env";
import { requirePermission, requireRole } from "@/lib/auth/guards";
import { revokeUserSessions } from "@/lib/auth/session";
import { generateOpaqueToken, sha256Hex } from "@/lib/db/crypto-auth";
import { execRun, fromBool, normalizeD1Error, queryOne, toBool } from "@/lib/db/d1";
import { getEmailConfigStatus, sendEmail } from "@/lib/email/resend";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/services/audit.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  canActorManageRoleChange,
  platformSettingUpsertSchema,
  teamMemberUpsertSchema,
  userRoleChangeSchema,
  type PlatformSettingUpsertInput,
  type TeamMemberUpsertInput,
  type UserRoleChangeInput,
} from "@/lib/validations/admin";
import type { ActionResult } from "@/types";
import type { Json } from "@/types/database";

export async function upsertTeamMemberAction(
  rawInput: TeamMemberUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("team.manage");
    const parsed = teamMemberUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const socialLinks = {
      ...(parsed.data.linkedinUrl ? { linkedin: parsed.data.linkedinUrl } : {}),
      ...(parsed.data.githubUrl ? { github: parsed.data.githubUrl } : {}),
      ...(parsed.data.websiteUrl ? { website: parsed.data.websiteUrl } : {}),
    };
    const nowIso = new Date().toISOString();

    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE team_members
           SET profile_id = ?1, full_name = ?2, role_title = ?3, is_founder = ?4, bio = ?5,
               avatar_media_id = ?6, social_links = ?7, display_order = ?8, is_public = ?9,
               is_active = ?10, updated_at = ?11
           WHERE id = ?12`,
          [
            parsed.data.profileId || null,
            parsed.data.fullName,
            parsed.data.roleTitle,
            fromBool(parsed.data.isFounder),
            parsed.data.bio || null,
            parsed.data.avatarMediaId || null,
            JSON.stringify(socialLinks),
            parsed.data.displayOrder,
            fromBool(parsed.data.isPublic),
            fromBool(parsed.data.isActive),
            nowIso,
            parsed.data.id,
          ]
        );
      } catch (dbErr) {
        return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
      }

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "team_member.updated",
        entityType: "team_member",
        entityId: parsed.data.id,
      });

      revalidatePath("/admin/team");
      revalidatePath("/about");
      revalidatePath("/");
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO team_members (
           id, profile_id, full_name, role_title, is_founder, bio, avatar_media_id,
           social_links, display_order, is_public, is_active, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12)`,
        [
          id,
          parsed.data.profileId || null,
          parsed.data.fullName,
          parsed.data.roleTitle,
          fromBool(parsed.data.isFounder),
          parsed.data.bio || null,
          parsed.data.avatarMediaId || null,
          JSON.stringify(socialLinks),
          parsed.data.displayOrder,
          fromBool(parsed.data.isPublic),
          fromBool(parsed.data.isActive),
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "team_member.created",
      entityType: "team_member",
      entityId: id,
    });

    revalidatePath("/admin/team");
    revalidatePath("/about");
    revalidatePath("/");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteTeamMemberAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("team.manage");
    try {
      await execRun(`DELETE FROM team_members WHERE id = ?1`, [id]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "team_member.deleted",
      entityType: "team_member",
      entityId: id,
    });

    revalidatePath("/admin/team");
    revalidatePath("/about");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function updateUserRoleAction(
  rawInput: UserRoleChangeInput
): Promise<ActionResult<{ userId: string }>> {
  try {
    await requirePermission("team.manage");
    const actor = await requireRole(["super_admin"]);

    const parsed = userRoleChangeSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const guard = canActorManageRoleChange({
      actorId: actor.id,
      actorRole: actor.role,
      targetUserId: parsed.data.targetUserId,
    });
    if (!guard.ok) {
      return fail("FORBIDDEN", guard.message);
    }

    const [target, nextRole] = await Promise.all([
      queryOne<{ id: string; role_id: string; is_active: number | boolean }>(
        `SELECT id, role_id, is_active FROM profiles WHERE id = ?1`,
        [parsed.data.targetUserId]
      ),
      queryOne<{ id: string; slug: string }>(`SELECT id, slug FROM roles WHERE slug = ?1`, [
        parsed.data.roleSlug,
      ]),
    ]);

    if (!target || !nextRole) {
      return fail("NOT_FOUND", "Target account or role does not exist.");
    }

    try {
      await execRun(
        `UPDATE profiles SET role_id = ?1, is_active = ?2, updated_at = ?3 WHERE id = ?4`,
        [nextRole.id, fromBool(parsed.data.isActive), new Date().toISOString(), target.id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    if (!parsed.data.isActive) {
      await revokeUserSessions({ userId: target.id });
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "profile.role_updated",
      entityType: "profile",
      entityId: target.id,
      oldValues: {
        role_id: target.role_id,
        is_active: toBool(target.is_active),
      } as unknown as Json,
      newValues: { role_slug: nextRole.slug, is_active: parsed.data.isActive } as unknown as Json,
    });

    revalidatePath("/admin/team");
    revalidatePath("/admin/customers");
    revalidatePath("/admin");
    return ok({ userId: target.id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertPlatformSettingAction(
  rawInput: PlatformSettingUpsertInput
): Promise<ActionResult<{ key: string }>> {
  try {
    await requirePermission("settings.manage");
    const actor = await requireRole(["super_admin"]);

    const parsed = platformSettingUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    let decodedJson: Json;
    try {
      decodedJson = JSON.parse(parsed.data.valueJson) as Json;
    } catch {
      return fail("VALIDATION_ERROR", "Setting value must be valid JSON.");
    }

    const nowIso = new Date().toISOString();
    try {
      await execRun(
        `INSERT INTO platform_settings (key, value, description, is_public, updated_by, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           description = excluded.description,
           is_public = excluded.is_public,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`,
        [
          parsed.data.key,
          JSON.stringify(decodedJson),
          parsed.data.description || null,
          fromBool(parsed.data.isPublic),
          actor.id,
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "platform_setting.updated",
      entityType: "platform_setting",
      newValues: { key: parsed.data.key, is_public: parsed.data.isPublic } as unknown as Json,
    });

    revalidatePath("/");
    revalidatePath("/admin/settings");
    return ok({ key: parsed.data.key });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

const testEmailSchema = z.object({
  recipientEmail: z
    .string()
    .trim()
    .email("Enter a valid recipient email address.")
    .max(254)
    .optional()
    .or(z.literal("")),
});

export async function testEmailDeliveryAction(rawInput?: {
  recipientEmail?: string;
}): Promise<ActionResult<{ id: string | null; recipientEmail: string }>> {
  try {
    await requirePermission("settings.manage");
    const actor = await requireRole(["super_admin"]);

    const parsed = testEmailSchema.safeParse(rawInput ?? {});
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    await enforceRateLimit({
      key: `admin_test_email:${actor.id}`,
      maxRequests: 5,
      windowSeconds: 600,
    });

    const emailStatus = await getEmailConfigStatus();
    if (!emailStatus.apiKeyConfigured || !emailStatus.fromEmailConfigured) {
      return fail(
        "CONFIGURATION_ERROR",
        "RESEND_API_KEY and RESEND_FROM_EMAIL must both be configured before sending a test email."
      );
    }

    const recipientEmail =
      parsed.data.recipientEmail?.trim() || emailStatus.contactNotificationEmail || actor.email;

    const result = await sendEmail({
      to: recipientEmail,
      subject: "[ELEVANTE] Live Email Delivery Verification",
      html: `<p>Live email delivery from <strong>ELEVANTE</strong> is working properly (${emailStatus.fromDomain ?? "configured sender"}).</p>`,
      text: `Live email delivery from ELEVANTE is working properly (${emailStatus.fromDomain ?? "configured sender"}).`,
    });

    if (!result.sent) {
      return fail(
        "INTERNAL_ERROR",
        result.error || "Resend did not accept the test email. Check domain verification & key."
      );
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "email_delivery.tested",
      entityType: "platform_setting",
      newValues: { recipientEmail, messageId: result.id ?? null } as unknown as Json,
    });

    return ok({ id: result.id ?? null, recipientEmail });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function generateCustomerRecoveryLinkAction(
  targetUserId: string
): Promise<ActionResult<{ recoveryUrl: string; expiresAt: string; email: string }>> {
  try {
    await requirePermission("projects.read_all");
    const actor = await requireRole(["super_admin"]);

    const idCheck = z.string().uuid("Invalid customer identifier.").safeParse(targetUserId);
    if (!idCheck.success) {
      return { ok: false, error: normalizeActionError(idCheck.error) };
    }

    const target = await queryOne<{
      id: string;
      email: string;
      is_active: number | boolean;
      role_slug: string;
    }>(
      `SELECT p.id, p.email, p.is_active, r.slug AS role_slug
       FROM profiles p
       JOIN roles r ON r.id = p.role_id
       WHERE p.id = ?1
       LIMIT 1`,
      [idCheck.data]
    );

    if (!target || target.role_slug !== "customer") {
      return fail("NOT_FOUND", "Customer account not found.");
    }
    if (!toBool(target.is_active)) {
      return fail(
        "FORBIDDEN",
        "Reactivate the customer account before generating a recovery link."
      );
    }

    const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
    const rawToken = generateOpaqueToken(32);
    const tokenHash = await sha256Hex(rawToken);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 3_600_000).toISOString();

    await execRun(
      `INSERT INTO auth_tokens (id, token_hash, user_id, purpose, expires_at, created_at)
       VALUES (?1, ?2, ?3, 'password_reset', ?4, ?5)`,
      [crypto.randomUUID(), tokenHash, target.id, expiresAt, nowIso]
    );

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "user.recovery_link_generated",
      entityType: "profile",
      entityId: target.id,
      newValues: { customer_email: target.email, expires_at: expiresAt } as unknown as Json,
    });

    return ok({
      recoveryUrl: `${NEXT_PUBLIC_SITE_URL}/api/auth/callback?token=${encodeURIComponent(rawToken)}&next=/reset-password`,
      expiresAt,
      email: target.email,
    });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
