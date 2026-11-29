import "server-only";
import { execRun, normalizeD1Error, queryOne } from "@/lib/db/d1";
import { deleteStoredObject, getStorageBackendInfo, putStoredObject } from "@/lib/storage/blobs";
import { AppError } from "@/lib/utils/errors";
import {
  buildProjectAttachmentPath,
  MAX_ATTACHMENTS_PER_REQUEST,
  validateAttachmentBatchTotal,
  validateAttachmentMeta,
} from "@/lib/validations/projects";
import type { Database } from "@/types/database";

export interface ValidatedAttachmentFile {
  file: File;
  safeName: string;
  fieldKey: string | null;
}

export async function parseAndValidateAttachmentFiles(
  formData: FormData,
  maxFiles = MAX_ATTACHMENTS_PER_REQUEST
): Promise<ValidatedAttachmentFile[]> {
  const entries = [...formData.getAll("files"), ...formData.getAll("file")].filter(
    (item): item is File => item instanceof File && item.size > 0
  );

  if (entries.length > maxFiles) {
    throw new AppError(
      "VALIDATION_ERROR",
      `You can upload at most ${maxFiles} files per submission.`,
      400
    );
  }

  const { limits } = await getStorageBackendInfo();
  const batchCheck = validateAttachmentBatchTotal(entries, limits.attachmentTotalMaxBytes);
  if (!batchCheck.ok) {
    throw new AppError("VALIDATION_ERROR", batchCheck.message, 413);
  }

  let fieldKeys: string[] = [];
  const rawKeys = formData.get("fileFieldKeys");
  if (typeof rawKeys === "string" && rawKeys.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawKeys) as unknown;
      if (Array.isArray(parsed)) {
        fieldKeys = parsed.map((k) => (typeof k === "string" ? k.trim() : ""));
      }
    } catch {
      throw new AppError("VALIDATION_ERROR", "Invalid file metadata mapping.", 400);
    }
  }

  return entries.map((file, idx) => {
    const check = validateAttachmentMeta({
      name: file.name,
      type: file.type,
      size: file.size,
      maxBytes: limits.attachmentMaxBytes,
    });

    if (!check.ok) {
      throw new AppError(
        "VALIDATION_ERROR",
        check.message,
        file.size > limits.attachmentMaxBytes ? 413 : 400
      );
    }

    const mappedKey = fieldKeys[idx];
    return {
      file,
      safeName: check.safeName,
      fieldKey: mappedKey && mappedKey !== "_reference" ? mappedKey : null,
    };
  });
}

export async function uploadProjectAttachments({
  projectId,
  uploaderUid,
  files,
}: {
  projectId: string;
  uploaderUid: string;
  files: ValidatedAttachmentFile[];
}): Promise<Database["public"]["Tables"]["project_files"]["Row"][]> {
  if (files.length === 0) return [];

  const uploadedPaths: string[] = [];
  const insertedRecords: Database["public"]["Tables"]["project_files"]["Row"][] = [];

  try {
    for (const item of files) {
      const storagePath = buildProjectAttachmentPath(
        projectId,
        uploaderUid,
        item.safeName,
        crypto.randomUUID()
      );

      await putStoredObject({
        bucket: "project-attachments",
        key: storagePath,
        file: item.file,
      });

      uploadedPaths.push(storagePath);

      const fileId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const safeOriginal = item.file.name.slice(0, 200);

      try {
        await execRun(
          `INSERT INTO project_files (
             id, project_id, message_id, uploaded_by, bucket, storage_path,
             original_filename, mime_type, file_size, purpose, created_at
           ) VALUES (?1, ?2, NULL, ?3, 'project-attachments', ?4, ?5, ?6, ?7, 'reference', ?8)`,
          [
            fileId,
            projectId,
            uploaderUid,
            storagePath,
            safeOriginal,
            item.file.type,
            item.file.size,
            nowIso,
          ]
        );
      } catch (dbErr) {
        throw normalizeD1Error(dbErr, `Failed to register file ${item.safeName}.`);
      }

      const row = await queryOne<Database["public"]["Tables"]["project_files"]["Row"]>(
        `SELECT * FROM project_files WHERE id = ?1`,
        [fileId]
      );
      if (!row) {
        throw new AppError(
          "DATABASE_ERROR",
          `Failed to verify registered file ${item.safeName}.`,
          500
        );
      }

      insertedRecords.push(row);
    }

    return insertedRecords;
  } catch (error) {
    for (const rec of insertedRecords) {
      await execRun(`DELETE FROM project_files WHERE id = ?1`, [rec.id]).catch(() => undefined);
    }
    for (const path of uploadedPaths) {
      await deleteStoredObject({ bucket: "project-attachments", key: path }).catch(() => undefined);
    }
    throw error;
  }
}
