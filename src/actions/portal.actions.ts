"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { execRun, isD1Configured, normalizeD1Error, queryAll } from "@/lib/db/d1";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import type { ActionResult } from "@/types";

const uuidSchema = z.string().uuid("Invalid notification identifier.");

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 database is not configured.");
    }

    const parsed = uuidSchema.safeParse(notificationId);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    try {
      await execRun(
        `UPDATE notifications SET is_read = 1, read_at = ?1 WHERE id = ?2 AND user_id = ?3`,
        [new Date().toISOString(), parsed.data, actor.id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/notifications");
    return ok({ id: parsed.data });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult<{ count: number }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 database is not configured.");
    }

    let count = 0;
    try {
      const unread = await queryAll<{ id: string }>(
        `SELECT id FROM notifications WHERE user_id = ?1 AND is_read = 0`,
        [actor.id]
      );
      count = unread.length;
      if (count > 0) {
        await execRun(
          `UPDATE notifications SET is_read = 1, read_at = ?1 WHERE user_id = ?2 AND is_read = 0`,
          [new Date().toISOString(), actor.id]
        );
      }
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/notifications");
    return ok({ count });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
