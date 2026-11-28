"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import { execRun, fromBool, isD1Configured, normalizeD1Error, queryOne, toBool } from "@/lib/db/d1";
import {
  sendDeliverableReleasedEmail,
  sendProjectMessageEmail,
  sendQuotationResponseEmail,
} from "@/lib/email/resend";
import { recordAuditLog } from "@/lib/services/audit.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  canCustomerRespondToQuotation,
  customerQuotationResponseSchema,
  deliverableVisibilitySchema,
  getNextProjectStatusAfterMessage,
  projectMessageSchema,
  validateMessageAuthorization,
  type CustomerQuotationResponseInput,
  type ProjectMessageInput,
} from "@/lib/validations/workflow";
import type { ActionResult } from "@/types";
import type { Json, ProjectStatus, QuotationStatus } from "@/types/database";

export async function respondToQuotationAction(
  rawInput: CustomerQuotationResponseInput
): Promise<ActionResult<{ quotationId: string; projectStatus: ProjectStatus }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail(
        "CONFIGURATION_ERROR",
        "Cloudflare D1 binding is required to process quotation responses."
      );
    }

    const parsed = customerQuotationResponseSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const quotation = await queryOne<{
      id: string;
      project_id: string;
      quote_number: string;
      status: QuotationStatus;
    }>(`SELECT id, project_id, quote_number, status FROM quotations WHERE id = ?1`, [
      parsed.data.quotationId,
    ]);

    if (!quotation) {
      return fail("NOT_FOUND", "Quotation not found.");
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      project_code: string;
      title: string;
      status: ProjectStatus;
    }>(
      `SELECT id, customer_id, assigned_to, project_code, title, status
       FROM project_requests WHERE id = ?1 AND customer_id = ?2`,
      [quotation.project_id, actor.id]
    );

    if (!project) {
      return fail("FORBIDDEN", "You can only respond to quotations for your own projects.");
    }

    const stateCheck = canCustomerRespondToQuotation(quotation.status);
    if (!stateCheck.ok) {
      return fail("CONFLICT", stateCheck.message);
    }

    const nowIso = new Date().toISOString();
    const nextProjectStatus: ProjectStatus =
      parsed.data.decision === "accepted" ? "quote_accepted" : "under_review";

    try {
      await execRun(
        `UPDATE quotations
         SET status = ?1, customer_response_note = ?2, responded_at = ?3, updated_at = ?3
         WHERE id = ?4`,
        [parsed.data.decision, parsed.data.note || null, nowIso, quotation.id]
      );
      await execRun(`UPDATE project_requests SET status = ?1, updated_at = ?2 WHERE id = ?3`, [
        nextProjectStatus,
        nowIso,
        project.id,
      ]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const statusNote =
      parsed.data.decision === "accepted"
        ? `Customer accepted quotation ${quotation.quote_number}.`
        : parsed.data.decision === "revision_requested"
          ? `Customer requested revision on ${quotation.quote_number}: ${parsed.data.note}`
          : `Customer declined quotation ${quotation.quote_number}.`;

    await Promise.allSettled([
      execRun(
        `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        [
          crypto.randomUUID(),
          project.id,
          project.status,
          nextProjectStatus,
          actor.id,
          statusNote,
          nowIso,
        ]
      ),
      ...(project.assigned_to
        ? [
            execRun(
              `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
               VALUES (?1, ?2, 'quotation_response', ?3, ?4, ?5, ?6, ?7)`,
              [
                crypto.randomUUID(),
                project.assigned_to,
                `Quotation ${parsed.data.decision.replaceAll("_", " ")} (${project.project_code})`,
                statusNote,
                `/admin/projects/${project.id}`,
                JSON.stringify({
                  project_id: project.id,
                  quotation_id: quotation.id,
                  decision: parsed.data.decision,
                }),
                nowIso,
              ]
            ),
          ]
        : []),
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: `quotation.${parsed.data.decision}`,
        entityType: "quotation",
        entityId: quotation.id,
        oldValues: { status: quotation.status } as unknown as Json,
        newValues: {
          status: parsed.data.decision,
          project_status: nextProjectStatus,
        } as unknown as Json,
      }),
      sendQuotationResponseEmail({
        recipientEmail: actor.email,
        projectCode: project.project_code,
        quoteNumber: quotation.quote_number,
        projectTitle: project.title,
        decision: parsed.data.decision,
        note: parsed.data.note,
      }),
    ]);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/admin");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/admin/quotations");

    return ok({ quotationId: quotation.id, projectStatus: nextProjectStatus });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function postProjectMessageAction(
  rawInput: ProjectMessageInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 binding is not configured.");
    }

    const parsed = projectMessageSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      project_code: string;
      title: string;
      status: ProjectStatus;
    }>(
      `SELECT id, customer_id, assigned_to, project_code, title, status
       FROM project_requests WHERE id = ?1`,
      [parsed.data.projectId]
    );

    if (!project) {
      return fail("NOT_FOUND", "Project not found.");
    }

    const authCheck = validateMessageAuthorization({
      actorId: actor.id,
      actorRole: actor.role,
      customerId: project.customer_id,
      assignedTo: project.assigned_to,
      projectStatus: project.status,
      messageType: parsed.data.messageType,
      isInternalNote: parsed.data.isInternalNote,
    });

    if (!authCheck.ok) {
      return fail("FORBIDDEN", authCheck.message);
    }

    const messageId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    try {
      await execRun(
        `INSERT INTO project_messages (id, project_id, sender_id, message_type, body, is_internal_note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        [
          messageId,
          project.id,
          actor.id,
          parsed.data.messageType,
          parsed.data.body,
          fromBool(parsed.data.isInternalNote),
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const nextStatus = getNextProjectStatusAfterMessage({
      currentStatus: project.status,
      messageType: parsed.data.messageType,
      isInternalNote: parsed.data.isInternalNote,
      actorRole: actor.role,
    });

    const tasks: Array<Promise<unknown>> = [
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: parsed.data.isInternalNote
          ? "project_message.internal_note"
          : "project_message.posted",
        entityType: "project_request",
        entityId: project.id,
        newValues: {
          message_id: messageId,
          message_type: parsed.data.messageType,
          is_internal_note: parsed.data.isInternalNote,
        } as unknown as Json,
      }),
    ];

    if (nextStatus && nextStatus !== project.status) {
      tasks.push(
        execRun(`UPDATE project_requests SET status = ?1, updated_at = ?2 WHERE id = ?3`, [
          nextStatus,
          nowIso,
          project.id,
        ]),
        execRun(
          `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
          [
            crypto.randomUUID(),
            project.id,
            project.status,
            nextStatus,
            actor.id,
            nextStatus === "clarification_needed"
              ? "Team requested clarification from client."
              : "Client responded to clarification request.",
            nowIso,
          ]
        )
      );
    }

    if (!parsed.data.isInternalNote) {
      if (actor.role !== "customer") {
        const custProfile = await queryOne<{ email: string }>(
          `SELECT email FROM profiles WHERE id = ?1`,
          [project.customer_id]
        );

        tasks.push(
          execRun(
            `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
            [
              crypto.randomUUID(),
              project.customer_id,
              parsed.data.messageType,
              parsed.data.messageType === "clarification_request"
                ? `Clarification Requested (${project.project_code})`
                : `New Message on ${project.project_code}`,
              parsed.data.body.slice(0, 180),
              `/dashboard/projects/${project.id}`,
              JSON.stringify({ project_id: project.id, message_id: messageId }),
              nowIso,
            ]
          )
        );

        if (custProfile?.email) {
          tasks.push(
            sendProjectMessageEmail({
              recipientEmail: custProfile.email,
              projectCode: project.project_code,
              projectTitle: project.title,
              senderName: actor.fullName,
              messageType: parsed.data.messageType,
              body: parsed.data.body,
            })
          );
        }
      } else if (project.assigned_to) {
        tasks.push(
          execRun(
            `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
            [
              crypto.randomUUID(),
              project.assigned_to,
              parsed.data.messageType,
              `Client Reply on ${project.project_code}`,
              parsed.data.body.slice(0, 180),
              `/admin/projects/${project.id}`,
              JSON.stringify({ project_id: project.id, message_id: messageId }),
              nowIso,
            ]
          )
        );
      }
    }

    await Promise.allSettled(tasks);

    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/notifications");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/admin/projects");
    revalidatePath("/dashboard/projects");

    return ok({ id: messageId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function toggleDeliverableVisibilityAction(
  deliverableId: string,
  isCustomerAccessible: boolean
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!isAdminRole(actor.role) && actor.role !== "staff") {
      return fail("FORBIDDEN", "Only agency team members can manage deliverable releases.");
    }

    const parsed = deliverableVisibilitySchema.safeParse({ deliverableId, isCustomerAccessible });
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const deliverable = await queryOne<{
      id: string;
      project_id: string;
      title: string;
      version_label: string;
      is_customer_accessible: number | boolean;
    }>(
      `SELECT id, project_id, title, version_label, is_customer_accessible FROM deliverables WHERE id = ?1`,
      [parsed.data.deliverableId]
    );

    if (!deliverable) {
      return fail("NOT_FOUND", "Deliverable not found.");
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      project_code: string;
      title: string;
    }>(
      `SELECT id, customer_id, assigned_to, project_code, title FROM project_requests WHERE id = ?1`,
      [deliverable.project_id]
    );

    if (!project) {
      return fail("NOT_FOUND", "Associated project not found.");
    }

    if (!isAdminRole(actor.role) && project.assigned_to !== actor.id) {
      return fail("FORBIDDEN", "Staff can only manage deliverables on assigned projects.");
    }

    try {
      await execRun(`UPDATE deliverables SET is_customer_accessible = ?1 WHERE id = ?2`, [
        fromBool(parsed.data.isCustomerAccessible),
        deliverable.id,
      ]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const wasAccessible = toBool(deliverable.is_customer_accessible);
    const nowIso = new Date().toISOString();
    const tasks: Array<Promise<unknown>> = [
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: parsed.data.isCustomerAccessible ? "deliverable.released" : "deliverable.hidden",
        entityType: "deliverable",
        entityId: deliverable.id,
      }),
    ];

    if (!wasAccessible && parsed.data.isCustomerAccessible) {
      tasks.push(
        execRun(
          `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
           VALUES (?1, ?2, 'deliverable_released', ?3, ?4, ?5, ?6, ?7)`,
          [
            crypto.randomUUID(),
            project.customer_id,
            `Deliverable Ready (${project.project_code})`,
            `"${deliverable.title}" (${deliverable.version_label}) is ready for download in your portal.`,
            `/dashboard/projects/${project.id}`,
            JSON.stringify({ project_id: project.id, deliverable_id: deliverable.id }),
            nowIso,
          ]
        )
      );

      const custProfile = await queryOne<{ email: string }>(
        `SELECT email FROM profiles WHERE id = ?1`,
        [project.customer_id]
      );

      if (custProfile?.email) {
        tasks.push(
          sendDeliverableReleasedEmail({
            recipientEmail: custProfile.email,
            projectCode: project.project_code,
            projectTitle: project.title,
            deliverableTitle: deliverable.title,
            versionLabel: deliverable.version_label,
          })
        );
      }
    }

    await Promise.allSettled(tasks);

    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/files");
    revalidatePath("/dashboard/notifications");

    return ok({ id: deliverable.id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
