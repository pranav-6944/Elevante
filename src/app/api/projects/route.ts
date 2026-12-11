import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/guards";
import {
  execRun,
  getD1Database,
  isD1Configured,
  nextSequenceCode,
  normalizeD1Error,
  parseJsonValue,
  queryAll,
  queryOne,
  toBool,
} from "@/lib/db/d1";
import { sendProjectSubmittedEmails } from "@/lib/email/resend";
import { assessProhibitedContentRisk } from "@/lib/security/compliance";
import { extractClientIp } from "@/lib/security/ip";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  parseAndValidateAttachmentFiles,
  uploadProjectAttachments,
} from "@/lib/services/attachment-upload.service";
import { recordAuditLog } from "@/lib/services/audit.service";
import { AppError, normalizeActionError } from "@/lib/utils/errors";
import {
  parseFieldOptions,
  parseValidationRules,
  validateDynamicBriefSubmission,
  type DynamicFieldSpec,
} from "@/lib/validations/dynamic-form";
import { createProjectRequestSchema } from "@/lib/validations/projects";
import type { FormFieldType, Json } from "@/types/database";

export async function POST(request: Request) {
  try {
    const actor = await requireAuth();

    if (!(await isD1Configured())) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CONFIGURATION_ERROR",
            message: "Cloudflare D1 database binding is not configured.",
          },
        },
        { status: 503 }
      );
    }

    await enforceRateLimit({
      key: `project-submit:${actor.id}`,
      maxRequests: 10,
      windowSeconds: 3600,
    });

    const formData = await request.formData();
    const rawPayload = formData.get("payload");
    if (typeof rawPayload !== "string") {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Missing project payload." } },
        { status: 400 }
      );
    }

    let decodedPayload: unknown;
    try {
      decodedPayload = JSON.parse(rawPayload);
    } catch {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Malformed JSON payload." } },
        { status: 400 }
      );
    }

    const parsed = createProjectRequestSchema.safeParse(decodedPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: normalizeActionError(parsed.error) },
        { status: 400 }
      );
    }

    const dynamicTextValues = Object.values(parsed.data.dynamicResponses ?? {}).flatMap((val) =>
      typeof val === "string"
        ? [val]
        : Array.isArray(val)
          ? val.filter((item): item is string => typeof item === "string")
          : []
    );
    const riskVerdict = assessProhibitedContentRisk([
      parsed.data.title,
      parsed.data.summary,
      ...dynamicTextValues,
    ]);
    if (!riskVerdict.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "FORBIDDEN", message: riskVerdict.message },
        },
        { status: 403 }
      );
    }

    const validatedFiles = await parseAndValidateAttachmentFiles(formData);

    const service = await queryOne<{
      id: string;
      category_id: string;
      title: string;
      slug: string;
      pricing_mode: string;
      starting_price_minor: number | null;
      estimated_timeline: string | null;
      deliverables: string;
      packages_json: string;
    }>(
      `SELECT id, category_id, title, slug, pricing_mode, starting_price_minor, estimated_timeline, deliverables, packages_json
       FROM services
       WHERE id = ?1 AND is_published = 1 AND deleted_at IS NULL`,
      [parsed.data.serviceId]
    );

    if (!service) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Selected service is unavailable." },
        },
        { status: 404 }
      );
    }

    const [category, rawFields] = await Promise.all([
      queryOne<{ id: string }>(
        `SELECT id FROM service_categories
         WHERE id = ?1 AND is_published = 1 AND deleted_at IS NULL`,
        [service.category_id]
      ),
      queryAll<Record<string, unknown>>(
        `SELECT * FROM service_form_fields
         WHERE service_id = ?1 AND is_active = 1
         ORDER BY display_order ASC`,
        [service.id]
      ),
    ]);

    if (!category) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "NOT_FOUND", message: "Selected service category is unavailable." },
        },
        { status: 404 }
      );
    }

    const fieldSpecs: DynamicFieldSpec[] = rawFields.map((f) => ({
      id: String(f.id),
      fieldKey: String(f.field_key),
      label: String(f.label),
      fieldType: String(f.field_type) as FormFieldType,
      placeholder: (f.placeholder as string | null) ?? null,
      helpText: (f.help_text as string | null) ?? null,
      options: parseFieldOptions(parseJsonValue<Json>(f.options, [])),
      validationRules: parseValidationRules(parseJsonValue<Json>(f.validation_rules, {})),
      isRequired: toBool(f.is_required),
      displayOrder: Number(f.display_order ?? 0),
      isActive: toBool(f.is_active),
    }));

    const dynamicInput: Record<string, unknown> = { ...parsed.data.dynamicResponses };
    for (const spec of fieldSpecs) {
      if (spec.fieldType === "file") {
        const matchedNames = validatedFiles
          .filter((f) => f.fieldKey === spec.fieldKey)
          .map((f) => f.safeName);
        if (matchedNames.length > 0) {
          dynamicInput[spec.fieldKey] = matchedNames;
        } else if (!Array.isArray(dynamicInput[spec.fieldKey])) {
          dynamicInput[spec.fieldKey] = [];
        }
      }
    }

    const briefValidation = validateDynamicBriefSubmission(fieldSpecs, dynamicInput);
    if (!briefValidation.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Please review the service brief fields and fix highlighted errors.",
            fieldErrors: briefValidation.fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const projectId = crypto.randomUUID();
    const projectCode = await nextSequenceCode("project_code", "ELV");
    const nowIso = new Date().toISOString();
    const requestedTier = parsed.data.serviceTier?.trim() || null;
    const tierRevisions = requestedTier === "growth" ? 3 : requestedTier === "enterprise" ? 5 : 2;

    try {
      await execRun(
        `INSERT INTO project_requests (
           id, project_code, customer_id, service_id, title, summary, status, priority,
           desired_deadline, budget_range, form_schema_snapshot, service_tier,
           revisions_included, revisions_used, submitted_at, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'submitted', ?7, ?8, ?9, ?10, ?11, ?12, 0, ?13, ?13, ?13)`,
        [
          projectId,
          projectCode,
          actor.id,
          service.id,
          parsed.data.title,
          parsed.data.summary,
          parsed.data.priority,
          parsed.data.desiredDeadline || null,
          parsed.data.budgetRange || null,
          JSON.stringify(briefValidation.schemaSnapshot),
          requestedTier,
          tierRevisions,
          nowIso,
        ]
      );
    } catch (projectErr) {
      throw normalizeD1Error(projectErr, "Could not submit your project request.");
    }

    if (briefValidation.responses.length > 0) {
      const db = await getD1Database();
      try {
        await db.batch(
          briefValidation.responses.map((resp) =>
            db
              .prepare(
                `INSERT INTO project_form_responses (
                   id, project_id, field_id, field_key, field_label, field_type, response_value, display_order, created_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
              )
              .bind(
                crypto.randomUUID(),
                projectId,
                resp.fieldId,
                resp.fieldKey,
                resp.fieldLabel,
                resp.fieldType,
                JSON.stringify(resp.responseValue),
                resp.displayOrder,
                nowIso
              )
          )
        );
      } catch (responsesError) {
        await execRun(`DELETE FROM project_requests WHERE id = ?1`, [projectId]).catch(
          () => undefined
        );
        throw normalizeD1Error(responsesError, "Could not store brief responses.");
      }
    }

    if (validatedFiles.length > 0) {
      try {
        await uploadProjectAttachments({
          projectId,
          uploaderUid: actor.id,
          files: validatedFiles,
        });
      } catch (uploadError) {
        await execRun(`DELETE FROM project_requests WHERE id = ?1`, [projectId]).catch(
          () => undefined
        );
        throw uploadError;
      }
    }

    const clientIp = extractClientIp(request.headers);

    await Promise.allSettled([
      execRun(
        `INSERT INTO project_status_history (id, project_id, from_status, to_status, changed_by, note, created_at)
         VALUES (?1, ?2, NULL, 'submitted', ?3, ?4, ?5)`,
        [
          crypto.randomUUID(),
          projectId,
          actor.id,
          "Project request submitted through Customer Portal.",
          nowIso,
        ]
      ),
      execRun(
        `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
         VALUES (?1, ?2, 'project_submitted', ?3, ?4, ?5, ?6, ?7)`,
        [
          crypto.randomUUID(),
          actor.id,
          `Project Request Submitted (${projectCode})`,
          `Your brief for "${parsed.data.title}" (${service.title}) is now under review.`,
          `/dashboard/projects/${projectId}`,
          JSON.stringify({ project_id: projectId, project_code: projectCode }),
          nowIso,
        ]
      ),
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "project_request.created",
        entityType: "project_request",
        entityId: projectId,
        newValues: {
          project_code: projectCode,
          service_id: service.id,
          title: parsed.data.title,
          attachment_count: validatedFiles.length,
        } as unknown as Json,
        ipAddress: clientIp,
        userAgent: request.headers.get("user-agent"),
      }),
      sendProjectSubmittedEmails({
        projectCode,
        projectTitle: parsed.data.title,
        serviceTitle: service.title,
        customerName: actor.fullName,
        customerEmail: actor.email,
      }),
    ]);

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/projects");
    revalidatePath("/dashboard/files");
    revalidatePath("/dashboard/notifications");

    return NextResponse.json({ ok: true, data: { id: projectId, projectCode } }, { status: 201 });
  } catch (error) {
    const normalized = normalizeActionError(error);
    const status = error instanceof AppError ? error.statusCode : 500;
    return NextResponse.json({ ok: false, error: normalized }, { status });
  }
}
