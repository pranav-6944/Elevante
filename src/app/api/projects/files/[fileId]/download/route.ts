import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/guards";
import { execRun, isD1Configured, queryOne, toBool } from "@/lib/db/d1";
import { getStoredObject, type StorageBucketName } from "@/lib/storage/blobs";
import { AppError, normalizeActionError } from "@/lib/utils/errors";
import { canUserDownloadFile, isValidStoragePrefixForProject } from "@/lib/validations/projects";

const fileIdSchema = z.string().uuid("Invalid file ID.");
const kindSchema = z.enum(["reference", "deliverable"]).default("reference");

export async function GET(request: Request, context: { params: Promise<{ fileId: string }> }) {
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

    const { fileId: rawFileId } = await context.params;
    const parsedId = fileIdSchema.safeParse(rawFileId);

    if (!parsedId.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid file ID." } },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    const parsedKind = kindSchema.safeParse(url.searchParams.get("kind") ?? "reference");
    const kind = parsedKind.success ? parsedKind.data : "reference";
    const jsonMode = url.searchParams.get("mode") === "json";

    let projectId = "";
    let bucket = "";
    let storagePath = "";
    let originalFilename = "download";
    let mimeType = "application/octet-stream";
    let isCustomerAccessible = true;

    if (kind === "deliverable") {
      const deliverable = await queryOne<{
        project_id: string;
        bucket: string;
        storage_path: string;
        original_filename: string;
        mime_type: string;
        is_customer_accessible: number | boolean;
      }>(
        `SELECT project_id, bucket, storage_path, original_filename, mime_type, is_customer_accessible
         FROM deliverables WHERE id = ?1`,
        [parsedId.data]
      );

      if (!deliverable) {
        return NextResponse.json(
          { ok: false, error: { code: "NOT_FOUND", message: "File not found." } },
          { status: 404 }
        );
      }

      projectId = deliverable.project_id;
      bucket = deliverable.bucket;
      storagePath = deliverable.storage_path;
      originalFilename = deliverable.original_filename;
      mimeType = deliverable.mime_type;
      isCustomerAccessible = toBool(deliverable.is_customer_accessible);
    } else {
      const projectFile = await queryOne<{
        project_id: string;
        bucket: string;
        storage_path: string;
        original_filename: string;
        mime_type: string;
      }>(
        `SELECT project_id, bucket, storage_path, original_filename, mime_type
         FROM project_files WHERE id = ?1`,
        [parsedId.data]
      );

      if (!projectFile) {
        return NextResponse.json(
          { ok: false, error: { code: "NOT_FOUND", message: "File not found." } },
          { status: 404 }
        );
      }

      projectId = projectFile.project_id;
      bucket = projectFile.bucket;
      storagePath = projectFile.storage_path;
      originalFilename = projectFile.original_filename;
      mimeType = projectFile.mime_type;
    }

    const project = await queryOne<{
      id: string;
      customer_id: string;
      assigned_to: string | null;
    }>(`SELECT id, customer_id, assigned_to FROM project_requests WHERE id = ?1`, [projectId]);

    if (!project) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Associated project not found." } },
        { status: 404 }
      );
    }

    if (
      !canUserDownloadFile({
        actorId: actor.id,
        actorRole: actor.role,
        customerId: project.customer_id,
        assignedTo: project.assigned_to,
        kind,
        isCustomerAccessible,
      })
    ) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Access denied for this file." } },
        { status: 403 }
      );
    }

    if (!isValidStoragePrefixForProject(storagePath, project.id)) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid file storage path." } },
        { status: 403 }
      );
    }

    if (jsonMode) {
      return NextResponse.json(
        {
          ok: true,
          data: {
            signedUrl: `/api/projects/files/${parsedId.data}/download?kind=${kind}`,
          },
        },
        { status: 200, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const blob = await getStoredObject({
      bucket: bucket as StorageBucketName,
      key: storagePath,
    });

    if (!blob) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Stored file object not found." } },
        { status: 404 }
      );
    }

    if (kind === "deliverable" && actor.role === "customer") {
      await execRun(`UPDATE deliverables SET download_count = download_count + 1 WHERE id = ?1`, [
        parsedId.data,
      ]);
    }

    const safeName = originalFilename.replace(/["\r\n]/g, "") || "download";

    return new NextResponse(blob.stream, {
      status: 200,
      headers: {
        "Content-Type": mimeType || blob.contentType,
        "Content-Length": String(blob.sizeBytes),
        "Content-Disposition": `attachment; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const normalized = normalizeActionError(error);
    const status = error instanceof AppError ? error.statusCode : 500;
    return NextResponse.json({ ok: false, error: normalized }, { status });
  }
}
