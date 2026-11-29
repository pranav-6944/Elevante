import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/guards";
import { execRun, isD1Configured, normalizeD1Error, queryOne } from "@/lib/db/d1";
import { recordAuditLog } from "@/lib/services/audit.service";
import { deleteStoredObject, getStorageBackendInfo, putStoredObject } from "@/lib/storage/blobs";
import { AppError, normalizeActionError } from "@/lib/utils/errors";
import type { MediaType } from "@/types/database";

const ALLOWED_MIME_TYPES = new Map<string, MediaType>([
  ["image/png", "image"],
  ["image/jpeg", "image"],
  ["image/webp", "image"],
  ["image/avif", "image"],
  ["video/mp4", "video"],
  ["video/webm", "video"],
  ["application/pdf", "document"],
]);

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("media.manage");

    if (!(await isD1Configured())) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CONFIGURATION_ERROR",
            message: "Cloudflare D1 binding is required for media uploads.",
          },
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const altText = String(formData.get("altText") ?? "")
      .trim()
      .slice(0, 240);
    const caption = String(formData.get("caption") ?? "")
      .trim()
      .slice(0, 400);

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "No file uploaded." } },
        { status: 400 }
      );
    }

    const mediaType = ALLOWED_MIME_TYPES.get(file.type);
    if (!mediaType) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Unsupported file type. Allowed: PNG, JPG, WebP, AVIF, MP4, WebM, PDF.",
          },
        },
        { status: 400 }
      );
    }

    const { limits } = await getStorageBackendInfo();
    if (file.size <= 0 || file.size > limits.publicMediaMaxBytes) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: `File must be larger than 0 bytes and at most ${limits.publicMediaMaxLabel}.`,
          },
        },
        { status: 413 }
      );
    }

    const safeName = sanitizeFilename(file.name) || "upload";
    const storagePath = `cms/${crypto.randomUUID()}-${safeName}`;

    await putStoredObject({
      bucket: "public-media",
      key: storagePath,
      file,
    });

    const assetId = crypto.randomUUID();
    const publicUrl = `/api/media/${storagePath}`;
    const nowIso = new Date().toISOString();

    try {
      await execRun(
        `INSERT INTO media_assets (
           id, bucket, storage_path, public_url, file_name, mime_type, file_size,
           media_type, alt_text, caption, uploaded_by, created_at
         ) VALUES (?1, 'public-media', ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
        [
          assetId,
          storagePath,
          publicUrl,
          file.name,
          file.type,
          file.size,
          mediaType,
          altText || null,
          caption || null,
          actor.id,
          nowIso,
        ]
      );
    } catch (dbError) {
      await deleteStoredObject({ bucket: "public-media", key: storagePath });
      throw normalizeD1Error(dbError);
    }

    const record = await queryOne<Record<string, unknown>>(
      `SELECT * FROM media_assets WHERE id = ?1`,
      [assetId]
    );

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "media_asset.uploaded",
      entityType: "media_asset",
      entityId: assetId,
      newValues: { storage_path: storagePath, mime_type: file.type, file_size: file.size },
    });

    revalidateTag("cms", "max");
    return NextResponse.json({ ok: true, data: record }, { status: 201 });
  } catch (error) {
    const normalized = normalizeActionError(error);
    const status = error instanceof AppError ? error.statusCode : 500;
    return NextResponse.json({ ok: false, error: normalized }, { status });
  }
}
