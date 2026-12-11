"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, requirePermission } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import {
  execRun,
  fromBool,
  isD1Configured,
  nextSequenceCode,
  normalizeD1Error,
  queryAll,
  queryOne,
  toBool,
} from "@/lib/db/d1";
import {
  sendDeliverableReleasedEmail,
  sendProjectMessageEmail,
  sendQuotationResponseEmail,
  sendUpiSubmittedEmail,
  sendUpiVerifiedEmail,
} from "@/lib/email/resend";
import { getMilestoneLabel, resolveMilestoneSchedule } from "@/lib/payments/milestones";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/services/audit.service";
import { mapPaymentRecordRow } from "@/lib/services/portal.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import { formatMoneyMinor } from "@/lib/utils/format";
import {
  adminVerifyPaymentSchema,
  canClientReviewDelivery,
  canClientSubmitProjectReview,
  canCustomerRespondToQuotation,
  clientDeliveryReviewSchema,
  clientTestimonialSubmitSchema,
  customerQuotationResponseSchema,
  deliverableVisibilitySchema,
  getNextProjectStatusAfterMessage,
  projectMessageSchema,
  upiUtrSubmissionSchema,
  validateMessageAuthorization,
  type AdminVerifyPaymentInput,
  type ClientDeliveryReviewInput,
  type ClientTestimonialSubmitInput,
  type CustomerQuotationResponseInput,
  type ProjectMessageInput,
  type UpiUtrSubmissionInput,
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
      revision_limit: number;
    }>(
      `SELECT id, project_id, quote_number, status, revision_limit FROM quotations WHERE id = ?1`,
      [parsed.data.quotationId]
    );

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
      await execRun(
        parsed.data.decision === "accepted"
          ? `UPDATE project_requests
             SET status = ?1, revisions_included = ?2, updated_at = ?3
             WHERE id = ?4`
          : `UPDATE project_requests SET status = ?1, updated_at = ?2 WHERE id = ?3`,
        parsed.data.decision === "accepted"
          ? [
              nextProjectStatus,
              Math.max(0, Number(quotation.revision_limit ?? 2)),
              nowIso,
              project.id,
            ]
          : [nextProjectStatus, nowIso, project.id]
      );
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

export async function submitUpiUtrAction(
  rawInput: UpiUtrSubmissionInput
): Promise<ActionResult<{ paymentId: string }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 binding is required for payment records.");
    }

    const parsed = upiUtrSubmissionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    await enforceRateLimit({
      key: `upi-utr:${actor.id}`,
      maxRequests: 15,
      windowSeconds: 3600,
    });

    const [project, quotation, rawPayments] = await Promise.all([
      queryOne<{
        id: string;
        customer_id: string;
        assigned_to: string | null;
        project_code: string;
        title: string;
        status: ProjectStatus;
      }>(
        `SELECT id, customer_id, assigned_to, project_code, title, status
         FROM project_requests WHERE id = ?1 AND customer_id = ?2`,
        [parsed.data.projectId, actor.id]
      ),
      queryOne<{
        id: string;
        project_id: string;
        quote_number: string;
        total_minor: number;
        currency: string;
        status: QuotationStatus;
      }>(
        `SELECT id, project_id, quote_number, total_minor, currency, status
         FROM quotations WHERE id = ?1 AND project_id = ?2`,
        [parsed.data.quotationId, parsed.data.projectId]
      ),
      queryAll<Record<string, unknown>>(
        `SELECT * FROM payment_records WHERE project_id = ?1 ORDER BY created_at DESC`,
        [parsed.data.projectId]
      ),
    ]);

    if (!project) {
      return fail("FORBIDDEN", "You can only submit payment references for your own projects.");
    }

    if (!quotation || quotation.status !== "accepted") {
      return fail("CONFLICT", "Quotation must be accepted before submitting UPI payment.");
    }

    const schedule = resolveMilestoneSchedule({
      projectStatus: project.status,
      acceptedQuotation: quotation,
      payments: rawPayments.map(mapPaymentRecordRow),
    });

    const slot = parsed.data.milestone === "advance_50" ? schedule.advance : schedule.final;
    if (!slot.canSubmitUtr) {
      return fail(
        "CONFLICT",
        slot.state === "locked"
          ? "This milestone is not unlocked yet."
          : "A payment reference for this milestone is already submitted or verified."
      );
    }

    const duplicateUtr = await queryOne<{ id: string }>(
      `SELECT id FROM payment_records
       WHERE project_id = ?1 AND provider_payment_id = ?2 AND status IN ('pending', 'paid')
       LIMIT 1`,
      [project.id, parsed.data.utrReference]
    );
    if (duplicateUtr) {
      return fail("CONFLICT", "This UTR reference has already been submitted for this project.");
    }

    const paymentId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const milestoneLabel = getMilestoneLabel(parsed.data.milestone);
    const metadataJson = JSON.stringify({
      milestone: parsed.data.milestone,
      milestoneLabel,
      receiptNumber: null,
      payerUpiApp: parsed.data.payerUpiApp,
      customerNote: parsed.data.note || null,
      submittedAt: nowIso,
    });

    try {
      await execRun(
        `INSERT INTO payment_records (
           id, project_id, quotation_id, customer_id, provider, provider_payment_id,
           amount_minor, currency, status, metadata, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, 'upi', ?5, ?6, ?7, 'pending', ?8, ?9, ?9)`,
        [
          paymentId,
          project.id,
          quotation.id,
          actor.id,
          parsed.data.utrReference,
          slot.amountMinor,
          quotation.currency,
          metadataJson,
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const amountLabel =
      formatMoneyMinor(slot.amountMinor, quotation.currency) ??
      `${quotation.currency} ${slot.amountMinor}`;
    await Promise.allSettled([
      ...(project.assigned_to
        ? [
            execRun(
              `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
               VALUES (?1, ?2, 'payment_submitted', ?3, ?4, ?5, ?6, ?7)`,
              [
                crypto.randomUUID(),
                project.assigned_to,
                `UPI UTR Submitted (${project.project_code})`,
                `${milestoneLabel}: ${amountLabel} · UTR ${parsed.data.utrReference}`,
                `/admin/projects/${project.id}`,
                JSON.stringify({ project_id: project.id, payment_id: paymentId }),
                nowIso,
              ]
            ),
          ]
        : []),
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "payment.utr_submitted",
        entityType: "payment_record",
        entityId: paymentId,
        newValues: {
          project_id: project.id,
          milestone: parsed.data.milestone,
          utr: parsed.data.utrReference,
          amount_minor: slot.amountMinor,
        } as unknown as Json,
      }),
      sendUpiSubmittedEmail({
        projectCode: project.project_code,
        projectTitle: project.title,
        customerName: actor.fullName,
        customerEmail: actor.email,
        milestoneLabel,
        utrReference: parsed.data.utrReference,
        amountLabel,
        payerUpiApp: parsed.data.payerUpiApp,
      }),
    ]);

    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/admin/quotations");
    revalidatePath("/admin");

    return ok({ paymentId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function verifyUpiPaymentAction(
  rawInput: AdminVerifyPaymentInput
): Promise<ActionResult<{ paymentId: string; status: "paid" | "failed"; receiptNumber?: string }>> {
  try {
    const actor = await requirePermission("quotations.manage");
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 binding is required.");
    }

    const parsed = adminVerifyPaymentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const rawPayment = await queryOne<Record<string, unknown>>(
      `SELECT * FROM payment_records WHERE id = ?1`,
      [parsed.data.paymentId]
    );
    if (!rawPayment) {
      return fail("NOT_FOUND", "Payment record not found.");
    }

    const payment = mapPaymentRecordRow(rawPayment);
    if (payment.status !== "pending") {
      return fail("CONFLICT", "Only pending UPI UTR submissions can be verified or rejected.");
    }

    const [project, customer] = await Promise.all([
      queryOne<{
        id: string;
        project_code: string;
        title: string;
        status: ProjectStatus;
      }>(`SELECT id, project_code, title, status FROM project_requests WHERE id = ?1`, [
        payment.project_id,
      ]),
      queryOne<{ id: string; full_name: string; email: string }>(
        `SELECT id, full_name, email FROM profiles WHERE id = ?1`,
        [payment.customer_id]
      ),
    ]);

    if (!project) {
      return fail("NOT_FOUND", "Associated project not found.");
    }

    const nowIso = new Date().toISOString();
    const isPaid = parsed.data.decision === "paid";
    const receiptNumber = isPaid ? await nextSequenceCode("receipt_number", "RCP") : null;
    const nextMetadata = {
      ...payment.metadata,
      receiptNumber,
      verifiedAt: nowIso,
      verifiedBy: actor.id,
      verifiedByName: actor.fullName,
      adminNote: isPaid ? parsed.data.note || null : null,
      rejectionReason: isPaid ? null : parsed.data.note || "UTR did not match bank statement.",
    };

    try {
      await execRun(
        `UPDATE payment_records
         SET status = ?1, metadata = ?2, updated_at = ?3
         WHERE id = ?4 AND status = 'pending'`,
        [parsed.data.decision, JSON.stringify(nextMetadata), nowIso, payment.id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const amountLabel =
      formatMoneyMinor(payment.amount_minor, payment.currency) ??
      `${payment.currency} ${payment.amount_minor}`;
    const shouldMoveInProgress =
      isPaid && payment.metadata.milestone === "advance_50" && project.status === "quote_accepted";

    const tasks: Array<Promise<unknown>> = [
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: isPaid ? "payment.verified" : "payment.rejected",
        entityType: "payment_record",
        entityId: payment.id,
        newValues: {
          status: parsed.data.decision,
          receipt_number: receiptNumber,
          utr: payment.provider_payment_id,
        } as unknown as Json,
      }),
      execRun(
        `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
        [
          crypto.randomUUID(),
          payment.customer_id,
          isPaid ? "payment_verified" : "payment_rejected",
          isPaid
            ? `Payment Verified · ${receiptNumber} (${project.project_code})`
            : `UPI Reference Rejected (${project.project_code})`,
          isPaid
            ? `${payment.metadata.milestoneLabel} (${amountLabel}) confirmed. Download your receipt inside the project.`
            : `${payment.metadata.milestoneLabel}: ${nextMetadata.rejectionReason}`,
          `/dashboard/projects/${project.id}`,
          JSON.stringify({
            project_id: project.id,
            payment_id: payment.id,
            receipt_number: receiptNumber,
          }),
          nowIso,
        ]
      ),
    ];

    if (shouldMoveInProgress) {
      tasks.push(
        execRun(
          `UPDATE project_requests SET status = 'in_progress', updated_at = ?1 WHERE id = ?2`,
          [nowIso, project.id]
        ),
        execRun(
          `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
           VALUES (?1, ?2, ?3, 'in_progress', ?4, ?5, ?6)`,
          [
            crypto.randomUUID(),
            project.id,
            project.status,
            actor.id,
            `50% advance UPI payment verified (${receiptNumber}). Work started.`,
            nowIso,
          ]
        )
      );
    }

    if (customer?.email) {
      tasks.push(
        sendUpiVerifiedEmail({
          recipientEmail: customer.email,
          recipientName: customer.full_name,
          projectCode: project.project_code,
          projectTitle: project.title,
          milestoneLabel: payment.metadata.milestoneLabel,
          amountLabel,
          utrReference: payment.provider_payment_id ?? "",
          verified: isPaid,
          receiptNumber,
          note: parsed.data.note,
        })
      );
    }

    await Promise.allSettled(tasks);

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/notifications");
    revalidatePath("/admin");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/admin/quotations");
    revalidatePath("/admin/analytics");

    return ok({
      paymentId: payment.id,
      status: parsed.data.decision,
      ...(receiptNumber ? { receiptNumber } : {}),
    });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function submitProjectDeliveryReviewAction(
  rawInput: ClientDeliveryReviewInput
): Promise<ActionResult<{ projectStatus: ProjectStatus; revisionsUsed: number }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 binding is required.");
    }

    const parsed = clientDeliveryReviewSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    await enforceRateLimit({
      key: `delivery_review:${actor.id}`,
      maxRequests: 20,
      windowSeconds: 600,
    });

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      project_code: string;
      title: string;
      status: ProjectStatus;
      revisions_included: number;
      revisions_used: number;
    }>(
      `SELECT id, customer_id, assigned_to, project_code, title, status, revisions_included, revisions_used
       FROM project_requests WHERE id = ?1 AND customer_id = ?2 LIMIT 1`,
      [parsed.data.projectId, actor.id]
    );

    if (!project) {
      return fail("FORBIDDEN", "Only the project owner can review delivery.");
    }

    const revisionsIncluded = Number(project.revisions_included ?? 2);
    const currentRevisionsUsed = Number(project.revisions_used ?? 0);
    const guard = canClientReviewDelivery({
      status: project.status,
      decision: parsed.data.decision,
      revisionsUsed: currentRevisionsUsed,
      revisionsIncluded,
    });
    if (!guard.ok) {
      return fail("CONFLICT", guard.message);
    }

    const nowIso = new Date().toISOString();
    const isApproved = parsed.data.decision === "approved";
    const nextStatus: ProjectStatus = isApproved ? "completed" : "in_progress";
    const nextRevisionsUsed = isApproved ? currentRevisionsUsed : currentRevisionsUsed + 1;

    try {
      if (isApproved) {
        await execRun(
          `UPDATE project_requests
           SET status = 'completed', completed_at = ?1, updated_at = ?1
           WHERE id = ?2`,
          [nowIso, project.id]
        );
      } else {
        await execRun(
          `UPDATE project_requests
           SET status = 'in_progress', revisions_used = ?1, updated_at = ?2
           WHERE id = ?3`,
          [nextRevisionsUsed, nowIso, project.id]
        );
      }
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    const noteText =
      parsed.data.note?.trim() ||
      (isApproved
        ? "Client approved final delivery and closed the project."
        : `Client requested revision round ${nextRevisionsUsed} of ${revisionsIncluded}.`);

    const sideEffects: Promise<unknown>[] = [
      execRun(
        `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        [crypto.randomUUID(), project.id, project.status, nextStatus, actor.id, noteText, nowIso]
      ),
      execRun(
        `INSERT INTO project_messages (id, project_id, sender_id, message_type, body, is_internal_note, created_at)
         VALUES (?1, ?2, ?3, 'message', ?4, 0, ?5)`,
        [
          crypto.randomUUID(),
          project.id,
          actor.id,
          isApproved
            ? `[Delivery Approved] ${noteText}`
            : `[Revision Request #${nextRevisionsUsed}/${revisionsIncluded}] ${noteText}`,
          nowIso,
        ]
      ),
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: isApproved ? "project.delivery_approved" : "project.revision_requested",
        entityType: "project_request",
        entityId: project.id,
        oldValues: {
          status: project.status,
          revisions_used: currentRevisionsUsed,
        } as unknown as Json,
        newValues: { status: nextStatus, revisions_used: nextRevisionsUsed } as unknown as Json,
      }),
    ];

    if (project.assigned_to) {
      sideEffects.push(
        execRun(
          `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
          [
            crypto.randomUUID(),
            project.assigned_to,
            isApproved ? "delivery_approved" : "revision_requested",
            isApproved
              ? `Delivery Approved (${project.project_code})`
              : `Revision Requested #${nextRevisionsUsed} (${project.project_code})`,
            noteText,
            `/admin/projects/${project.id}`,
            JSON.stringify({ project_id: project.id, decision: parsed.data.decision }),
            nowIso,
          ]
        )
      );
    }

    await Promise.allSettled(sideEffects);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/admin");
    revalidatePath("/admin/projects");
    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath("/admin/analytics");

    return ok({ projectStatus: nextStatus, revisionsUsed: nextRevisionsUsed });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function submitClientTestimonialAction(
  rawInput: ClientTestimonialSubmitInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return fail("CONFIGURATION_ERROR", "Cloudflare D1 binding is required.");
    }

    const parsed = clientTestimonialSubmitSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    await enforceRateLimit({
      key: `client_testimonial:${actor.id}`,
      maxRequests: 10,
      windowSeconds: 600,
    });

    const [project, profile, existing] = await Promise.all([
      queryOne<{ id: string; status: ProjectStatus; title: string }>(
        `SELECT id, status, title FROM project_requests WHERE id = ?1 AND customer_id = ?2 LIMIT 1`,
        [parsed.data.projectId, actor.id]
      ),
      queryOne<{ full_name: string; company_name: string | null; job_title: string | null }>(
        `SELECT full_name, company_name, job_title FROM profiles WHERE id = ?1 LIMIT 1`,
        [actor.id]
      ),
      queryOne<{ id: string; is_published: number | boolean }>(
        `SELECT id, is_published FROM testimonials WHERE source_project_id = ?1 LIMIT 1`,
        [parsed.data.projectId]
      ),
    ]);

    if (!project) {
      return fail("FORBIDDEN", "Only the project owner can submit a verified review.");
    }

    const eligibility = canClientSubmitProjectReview(project.status);
    if (!eligibility.ok) {
      return fail("CONFLICT", eligibility.message);
    }

    if (existing && toBool(existing.is_published)) {
      return fail("CONFLICT", "Your published testimonial is already verified and locked.");
    }

    const nowIso = new Date().toISOString();
    const authorName = profile?.full_name?.trim() || "Verified Client";
    const authorRole = parsed.data.authorRole?.trim() || profile?.job_title || "Client";
    const company = parsed.data.company?.trim() || profile?.company_name || null;
    const testimonialId = existing?.id ?? crypto.randomUUID();

    try {
      if (existing) {
        await execRun(
          `UPDATE testimonials
           SET author_name = ?1, author_role = ?2, company = ?3, quote = ?4, rating = ?5, updated_at = ?6
           WHERE id = ?7`,
          [
            authorName,
            authorRole,
            company,
            parsed.data.quote,
            parsed.data.rating,
            nowIso,
            testimonialId,
          ]
        );
      } else {
        await execRun(
          `INSERT INTO testimonials (
             id, source_project_id, customer_id, author_name, author_role, company,
             quote, rating, display_order, is_featured, is_published, created_at, updated_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 50, 0, 0, ?9, ?9)`,
          [
            testimonialId,
            project.id,
            actor.id,
            authorName,
            authorRole,
            company,
            parsed.data.quote,
            parsed.data.rating,
            nowIso,
          ]
        );
      }
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "testimonial.client_submitted",
      entityType: "testimonial",
      entityId: testimonialId,
      newValues: { project_id: project.id, rating: parsed.data.rating } as unknown as Json,
    });

    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/admin/portfolio");

    return ok({ id: testimonialId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
