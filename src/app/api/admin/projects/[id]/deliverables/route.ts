import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import { execRun, fromBool, isD1Configured, normalizeD1Error, queryOne } from "@/lib/db/d1";
import { sendDeliverableReleasedEmail } from "@/lib/email/resend";
import { recordAuditLog } from "@/lib/services/audit.service";
import { deleteStoredObject, getStorageBackendInfo, putStoredObject } from "@/lib/storage/blobs";
import { AppError, normalizeActionError } from "@/lib/utils/errors";
import {
  buildDeliverableStoragePath,
  deliverableMetaSchema,
  validateDeliverableFileMeta,
} from "@/lib/validations/workflow";
import type { Json } from "@/types/database";

const projectIdSchema = z.string().uuid("Invalid project ID.");

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAuth();

    if (!isAdminRole(actor.role) && actor.role !== "staff") {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Only agency team members can upload deliverables.",
          },
        },
        { status: 403 }
      );
    }

    if (!(await isD1Configured())) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CONFIGURATION_ERROR",
            message: "Cloudflare D1 binding is not configured.",
          },
        },
        { status: 503 }
      );
    }

    const { id: rawProjectId } = await context.params;
    const parsedId = projectIdSchema.safeParse(rawProjectId);
    if (!parsedId.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid project ID." } },
        { status: 400 }
      );
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
      project_code: string;
      title: string;
    }>(
      `SELECT id, customer_id, assigned_to, project_code, title FROM project_requests WHERE id = ?1`,
      [parsedId.data]
    );

    if (!project) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Project not found." } },
        { status: 404 }
      );
    }

    if (!isAdminRole(actor.role) && project.assigned_to !== actor.id) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Staff can only upload deliverables on assigned projects.",
          },
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "VALIDATION_ERROR", message: "No deliverable file uploaded." },
        },
        { status: 400 }
      );
    }

    const metaCheck = deliverableMetaSchema.safeParse({
      projectId: project.id,
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      versionLabel: String(formData.get("versionLabel") ?? "v1.0") || "v1.0",
      isCustomerAccessible: String(formData.get("isCustomerAccessible") ?? "true") !== "false",
    });

    if (!metaCheck.success) {
      return NextResponse.json(
        { ok: false, error: normalizeActionError(metaCheck.error) },
        { status: 400 }
      );
    }

    const { limits } = await getStorageBackendInfo();
    const fileCheck = validateDeliverableFileMeta({
      name: file.name,
      type: file.type,
      size: file.size,
      maxBytes: limits.deliverableMaxBytes,
    });

    if (!fileCheck.ok) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: fileCheck.message } },
        { status: file.size > limits.deliverableMaxBytes ? 413 : 400 }
      );
    }

    const storagePath = buildDeliverableStoragePath(
      project.id,
      fileCheck.safeName,
      crypto.randomUUID()
    );

    await putStoredObject({
      bucket: "project-deliverables",
      key: storagePath,
      file,
    });

    const deliverableId = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    try {
      await execRun(
        `INSERT INTO deliverables (
           id, project_id, uploaded_by, title, description, version_label, bucket,
           storage_path, original_filename, mime_type, file_size, is_customer_accessible,
           download_count, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'project-deliverables', ?7, ?8, ?9, ?10, ?11, 0, ?12)`,
        [
          deliverableId,
          project.id,
          actor.id,
          metaCheck.data.title,
          metaCheck.data.description || null,
          metaCheck.data.versionLabel,
          storagePath,
          file.name.slice(0, 200),
          file.type,
          file.size,
          fromBool(metaCheck.data.isCustomerAccessible),
          nowIso,
        ]
      );
    } catch (dbErr) {
      await deleteStoredObject({ bucket: "project-deliverables", key: storagePath });
      throw normalizeD1Error(dbErr, "Could not save deliverable record.");
    }

    const deliverable = await queryOne<Record<string, unknown>>(
      `SELECT * FROM deliverables WHERE id = ?1`,
      [deliverableId]
    );

    const tasks: Array<Promise<unknown>> = [
      recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "deliverable.uploaded",
        entityType: "deliverable",
        entityId: deliverableId,
        newValues: {
          project_id: project.id,
          title: metaCheck.data.title,
          version_label: metaCheck.data.versionLabel,
          is_customer_accessible: metaCheck.data.isCustomerAccessible,
        } as unknown as Json,
      }),
    ];

    if (metaCheck.data.isCustomerAccessible) {
      tasks.push(
        execRun(
          `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata, created_at)
           VALUES (?1, ?2, 'deliverable_released', ?3, ?4, ?5, ?6, ?7)`,
          [
            crypto.randomUUID(),
            project.customer_id,
            `Deliverable Ready (${project.project_code})`,
            `"${metaCheck.data.title}" (${metaCheck.data.versionLabel}) is ready for download.`,
            `/dashboard/projects/${project.id}`,
            JSON.stringify({ project_id: project.id, deliverable_id: deliverableId }),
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
            deliverableTitle: metaCheck.data.title,
            versionLabel: metaCheck.data.versionLabel,
          })
        );
      }
    }

    await Promise.allSettled(tasks);

    revalidatePath(`/admin/projects/${project.id}`);
    revalidatePath(`/dashboard/projects/${project.id}`);
    revalidatePath("/dashboard/files");
    revalidatePath("/dashboard/notifications");

    return NextResponse.json({ ok: true, data: deliverable }, { status: 201 });
  } catch (error) {
    const normalized = normalizeActionError(error);
    const status = error instanceof AppError ? error.statusCode : 500;
    return NextResponse.json({ ok: false, error: normalized }, { status });
  }
}
