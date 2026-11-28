"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, requirePermission } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import { revokeUserSessions } from "@/lib/auth/session";
import {
  execRun,
  fromBool,
  getD1Database,
  nextSequenceCode,
  normalizeD1Error,
  queryOne,
  toBool,
} from "@/lib/db/d1";
import { recordAuditLog } from "@/lib/services/audit.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  adminProjectUpdateSchema,
  calculateQuotationTotals,
  canActorToggleProfileStatus,
  enquiryUpdateSchema,
  quotationUpsertSchema,
  toggleCustomerActiveSchema,
  type AdminProjectUpdateInput,
  type EnquiryUpdateInput,
  type QuotationUpsertInput,
} from "@/lib/validations/admin";
import type { ActionResult, UserRole } from "@/types";
import type { Json } from "@/types/database";

export async function updateEnquiryAction(
  rawInput: EnquiryUpdateInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("enquiries.manage");
    const parsed = enquiryUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const existing = await queryOne<{ status: string; assigned_to: string | null }>(
      `SELECT status, assigned_to FROM enquiries WHERE id = ?1`,
      [parsed.data.id]
    );
    if (!existing) {
      return fail("NOT_FOUND", "Enquiry record not found.");
    }

    try {
      await execRun(
        `UPDATE enquiries SET status = ?1, assigned_to = ?2, internal_notes = ?3, updated_at = ?4 WHERE id = ?5`,
        [
          parsed.data.status,
          parsed.data.assignedTo || null,
          parsed.data.internalNotes || null,
          new Date().toISOString(),
          parsed.data.id,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "enquiry.updated",
      entityType: "enquiry",
      entityId: parsed.data.id,
      oldValues: existing as unknown as Json,
      newValues: {
        status: parsed.data.status,
        assigned_to: parsed.data.assignedTo || null,
      } as unknown as Json,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/enquiries");
    return ok({ id: parsed.data.id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function toggleCustomerActiveAction(
  userId: string,
  isActive: boolean
): Promise<ActionResult<{ userId: string }>> {
  try {
    const actor = await requirePermission("projects.read_all");
    const parsed = toggleCustomerActiveSchema.safeParse({ userId, isActive });
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const target = await queryOne<{
      id: string;
      role_id: string;
      is_active: number | boolean;
      role_slug: string;
    }>(
      `SELECT p.id, p.role_id, p.is_active, r.slug AS role_slug
       FROM profiles p
       JOIN roles r ON r.id = p.role_id
       WHERE p.id = ?1`,
      [parsed.data.userId]
    );

    if (!target) {
      return fail("NOT_FOUND", "Customer account not found.");
    }

    const targetRole = (target.role_slug || "customer") as UserRole;
    const check = canActorToggleProfileStatus({
      actorId: actor.id,
      actorRole: actor.role,
      targetUserId: target.id,
      targetCurrentRole: targetRole,
    });
    if (!check.ok) {
      return fail("FORBIDDEN", check.message);
    }

    try {
      await execRun(`UPDATE profiles SET is_active = ?1, updated_at = ?2 WHERE id = ?3`, [
        fromBool(parsed.data.isActive),
        new Date().toISOString(),
        target.id,
      ]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    if (!parsed.data.isActive) {
      await revokeUserSessions({ userId: target.id });
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: parsed.data.isActive ? "customer.activated" : "customer.deactivated",
      entityType: "profile",
      entityId: target.id,
      oldValues: { is_active: toBool(target.is_active) } as unknown as Json,
      newValues: { is_active: parsed.data.isActive } as unknown as Json,
    });

    revalidatePath("/admin/customers");
    revalidatePath("/admin");
    return ok({ userId: target.id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function updateAdminProjectAction(
  rawInput: AdminProjectUpdateInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const isFullAdmin = isAdminRole(actor.role);

    if (!isFullAdmin && actor.role !== "staff") {
      return fail("FORBIDDEN", "Only authorized team members can update project workflows.");
    }

    const parsed = adminProjectUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      status: string;
      priority: string;
      project_code: string;
      title: string;
    }>(
      `SELECT id, customer_id, assigned_to, status, priority, project_code, title
       FROM project_requests WHERE id = ?1`,
      [parsed.data.projectId]
    );

    if (!project) {
      return fail("NOT_FOUND", "Project not found.");
    }

    if (!isFullAdmin && project.assigned_to !== actor.id) {
      return fail("FORBIDDEN", "Staff can only update projects assigned to them.");
    }

    if (isFullAdmin) {
      await requirePermission("projects.manage");
    }

    const nowIso = new Date().toISOString();
    const completedAt = parsed.data.status === "completed" ? nowIso : null;
    const nextAssignee = isFullAdmin ? parsed.data.assignedTo || null : project.assigned_to;

    try {
      await execRun(
        `UPDATE project_requests
         SET status = ?1, priority = ?2, completed_at = ?3, assigned_to = ?4, updated_at = ?5
         WHERE id = ?6`,
        [parsed.data.status, parsed.data.priority, completedAt, nextAssignee, nowIso, project.id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const statusChanged = project.status !== parsed.data.status;
    if (statusChanged || parsed.data.note) {
      await execRun(
        `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        [
          crypto.randomUUID(),
          project.id,
          project.status,
          parsed.data.status,
          actor.id,
          parsed.data.note || null,
          nowIso,
        ]
      );

      if (statusChanged) {
        await execRun(
          `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
           VALUES (?1, ?2, 'project_status_updated', ?3, ?4, ?5, ?6, ?7)`,
          [
            crypto.randomUUID(),
            project.customer_id,
            `Project Status Updated (${project.project_code})`,
            `"${project.title}" moved to ${parsed.data.status.replaceAll("_", " ")}.`,
            `/dashboard/projects/${project.id}`,
            JSON.stringify({ project_id: project.id, status: parsed.data.status }),
            nowIso,
          ]
        );
      }
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "project_request.updated",
      entityType: "project_request",
      entityId: project.id,
      oldValues: {
        status: project.status,
        priority: project.priority,
        assigned_to: project.assigned_to,
      } as unknown as Json,
      newValues: {
        status: parsed.data.status,
        priority: parsed.data.priority,
        assigned_to: nextAssignee,
      } as unknown as Json,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/notifications");

    return ok({ id: project.id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertQuotationAction(
  rawInput: QuotationUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("quotations.manage");
    const parsed = quotationUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const totals = calculateQuotationTotals(
      parsed.data.items,
      parsed.data.discountMinor,
      parsed.data.taxMinor
    );
    if (!totals.ok) {
      return fail("VALIDATION_ERROR", totals.message);
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      project_code: string;
      title: string;
      status: string;
    }>(`SELECT id, customer_id, project_code, title, status FROM project_requests WHERE id = ?1`, [
      parsed.data.projectId,
    ]);

    if (!project) {
      return fail("NOT_FOUND", "Target project not found.");
    }

    let quotationId = parsed.data.id || "";
    const targetStatus = parsed.data.dispatchNow ? "sent" : "draft";
    const nowIso = new Date().toISOString();
    const sentAt = parsed.data.dispatchNow ? nowIso : null;

    if (quotationId) {
      const existingQuote = await queryOne<{ id: string; status: string; sent_at: string | null }>(
        `SELECT id, status, sent_at FROM quotations WHERE id = ?1`,
        [quotationId]
      );

      if (!existingQuote) {
        return fail("NOT_FOUND", "Quotation not found.");
      }
      if (existingQuote.status === "accepted") {
        return fail("CONFLICT", "Accepted quotations are locked; create a new version instead.");
      }

      try {
        await execRun(
          `UPDATE quotations
           SET title = ?1, scope_summary = ?2, subtotal_minor = ?3, discount_minor = ?4,
               tax_minor = ?5, total_minor = ?6, currency = ?7, estimated_duration = ?8,
               valid_until = ?9, terms = ?10, status = ?11, sent_at = COALESCE(?12, sent_at),
               updated_at = ?13
           WHERE id = ?14`,
          [
            parsed.data.title,
            parsed.data.scopeSummary,
            totals.subtotalMinor,
            totals.discountMinor,
            totals.taxMinor,
            totals.totalMinor,
            parsed.data.currency,
            parsed.data.estimatedDuration || null,
            parsed.data.validUntil || null,
            parsed.data.terms || null,
            targetStatus,
            sentAt,
            nowIso,
            quotationId,
          ]
        );
      } catch (dbErr) {
        return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
      }

      await execRun(`DELETE FROM quotation_items WHERE quotation_id = ?1`, [quotationId]);
    } else {
      const latest = await queryOne<{ version: number }>(
        `SELECT version FROM quotations WHERE project_id = ?1 ORDER BY version DESC LIMIT 1`,
        [project.id]
      );
      const nextVersion = (latest?.version ?? 0) + 1;
      const quoteNumber = await nextSequenceCode("quote_number", "QT");
      quotationId = crypto.randomUUID();

      try {
        await execRun(
          `INSERT INTO quotations (
             id, project_id, quote_number, version, title, scope_summary, subtotal_minor,
             discount_minor, tax_minor, total_minor, currency, estimated_duration, valid_until,
             terms, status, created_by, sent_at, created_at, updated_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?18)`,
          [
            quotationId,
            project.id,
            quoteNumber,
            nextVersion,
            parsed.data.title,
            parsed.data.scopeSummary,
            totals.subtotalMinor,
            totals.discountMinor,
            totals.taxMinor,
            totals.totalMinor,
            parsed.data.currency,
            parsed.data.estimatedDuration || null,
            parsed.data.validUntil || null,
            parsed.data.terms || null,
            targetStatus,
            actor.id,
            sentAt,
            nowIso,
          ]
        );
      } catch (dbErr) {
        return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
      }
    }

    const db = await getD1Database();
    if (totals.computedItems.length > 0) {
      await db.batch(
        totals.computedItems.map((item, idx) =>
          db
            .prepare(
              `INSERT INTO quotation_items (
                 id, quotation_id, title, description, quantity, unit_price_minor, line_total_minor, display_order
               ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
            )
            .bind(
              crypto.randomUUID(),
              quotationId,
              item.title,
              item.description || null,
              item.quantity,
              item.unitPriceMinor,
              item.lineTotalMinor,
              idx
            )
        )
      );
    }

    if (parsed.data.dispatchNow) {
      if (["submitted", "under_review", "clarification_needed"].includes(project.status)) {
        await execRun(
          `UPDATE project_requests SET status = 'quoted', updated_at = ?1 WHERE id = ?2`,
          [nowIso, project.id]
        );
      }

      await Promise.allSettled([
        execRun(
          `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
           VALUES (?1, ?2, ?3, 'quoted', ?4, ?5, ?6)`,
          [
            crypto.randomUUID(),
            project.id,
            project.status,
            actor.id,
            `Quotation "${parsed.data.title}" dispatched to customer.`,
            nowIso,
          ]
        ),
        execRun(
          `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
           VALUES (?1, ?2, 'quotation_sent', ?3, ?4, ?5, ?6, ?7)`,
          [
            crypto.randomUUID(),
            project.customer_id,
            `New Quotation Available (${project.project_code})`,
            `A formal quotation for "${project.title}" has been issued in your Customer Portal.`,
            `/dashboard/projects/${project.id}`,
            JSON.stringify({ project_id: project.id, quotation_id: quotationId }),
            nowIso,
          ]
        ),
      ]);
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: parsed.data.dispatchNow ? "quotation.dispatched" : "quotation.saved",
      entityType: "quotation",
      entityId: quotationId,
      newValues: {
        project_id: project.id,
        status: targetStatus,
        total_minor: totals.totalMinor,
        currency: parsed.data.currency,
      } as unknown as Json,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/quotations");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/notifications");

    return ok({ id: quotationId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
