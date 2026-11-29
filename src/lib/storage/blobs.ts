import "server-only";
import { execRun, getD1Database, getOptionalCloudflareEnv, queryAll, queryOne } from "@/lib/db/d1";
import { D1_MAX_FILE_BYTES, formatMegabyteLimit, resolveUploadLimits } from "@/lib/storage/limits";
import { AppError } from "@/lib/utils/errors";

export type StorageBucketName = "public-media" | "project-attachments" | "project-deliverables";

const ALLOWED_BUCKETS = new Set<StorageBucketName>([
  "public-media",
  "project-attachments",
  "project-deliverables",
]);

const D1_CHUNK_BYTES = 262_144; // 256 KiB per chunk (safely below D1 2 MB row limit)
export const MAX_D1_FALLBACK_BLOB_BYTES = D1_MAX_FILE_BYTES; // 10 MiB when R2 is not bound

export interface StoredBlobResult {
  stream: ReadableStream<Uint8Array>;
  contentType: string;
  sizeBytes: number;
}

function validateBucketAndKey(
  bucket: StorageBucketName,
  key: string
): { bucket: StorageBucketName; key: string; compositeKey: string } {
  if (!ALLOWED_BUCKETS.has(bucket)) {
    throw new AppError("VALIDATION_ERROR", "Invalid storage bucket.", 400);
  }
  const cleanKey = key.replace(/^\/+/, "");
  if (!cleanKey || cleanKey.includes("..") || cleanKey.includes("\\") || cleanKey.includes("\0")) {
    throw new AppError("VALIDATION_ERROR", "Invalid object storage key.", 400);
  }
  return { bucket, key: cleanKey, compositeKey: `${bucket}/${cleanKey}` };
}

function toUint8Array(raw: unknown): Uint8Array {
  if (raw instanceof Uint8Array) return raw;
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (Array.isArray(raw)) return new Uint8Array(raw as number[]);
  throw new AppError("DATABASE_ERROR", "Invalid stored binary chunk format.", 500);
}

export async function getStorageBackendInfo() {
  const env = await getOptionalCloudflareEnv();
  const r2Bound = Boolean(env?.STORAGE);
  const limits = resolveUploadLimits(r2Bound);
  return { mode: limits.mode, r2Bound, limits };
}

export async function putStoredObject({
  bucket,
  key,
  file,
}: {
  bucket: StorageBucketName;
  key: string;
  file: File;
}): Promise<void> {
  const target = validateBucketAndKey(bucket, key);
  const env = await getOptionalCloudflareEnv();

  if (env?.STORAGE) {
    await env.STORAGE.put(target.compositeKey, file.stream(), {
      httpMetadata: {
        contentType: file.type || "application/octet-stream",
      },
    });
    return;
  }

  if (file.size > MAX_D1_FALLBACK_BLOB_BYTES) {
    throw new AppError(
      "VALIDATION_ERROR",
      `File exceeds the ${formatMegabyteLimit(MAX_D1_FALLBACK_BLOB_BYTES)} upload limit. Please compress the file or share a cloud drive link in your notes.`,
      413
    );
  }

  const db = await getD1Database();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunkCount = Math.max(1, Math.ceil(bytes.byteLength / D1_CHUNK_BYTES));

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO blob_objects (bucket, storage_key, content_type, size_bytes, chunk_count)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(bucket, storage_key) DO UPDATE SET
           content_type = excluded.content_type,
           size_bytes = excluded.size_bytes,
           chunk_count = excluded.chunk_count`
      )
      .bind(
        target.bucket,
        target.key,
        file.type || "application/octet-stream",
        bytes.byteLength,
        chunkCount
      ),
    db
      .prepare(`DELETE FROM blob_chunks WHERE bucket = ?1 AND storage_key = ?2`)
      .bind(target.bucket, target.key),
  ];

  for (let i = 0; i < chunkCount; i += 1) {
    const start = i * D1_CHUNK_BYTES;
    const end = Math.min(start + D1_CHUNK_BYTES, bytes.byteLength);
    const slice = bytes.slice(start, end);
    statements.push(
      db
        .prepare(
          `INSERT INTO blob_chunks (bucket, storage_key, chunk_index, data)
           VALUES (?1, ?2, ?3, ?4)`
        )
        .bind(target.bucket, target.key, i, slice.buffer)
    );
  }

  await db.batch(statements);
}

export async function getStoredObject({
  bucket,
  key,
}: {
  bucket: StorageBucketName;
  key: string;
}): Promise<StoredBlobResult | null> {
  const target = validateBucketAndKey(bucket, key);
  const env = await getOptionalCloudflareEnv();

  if (env?.STORAGE) {
    const r2Object = await env.STORAGE.get(target.compositeKey);
    if (r2Object) {
      return {
        stream: r2Object.body as unknown as ReadableStream<Uint8Array>,
        contentType: r2Object.httpMetadata?.contentType ?? "application/octet-stream",
        sizeBytes: r2Object.size,
      };
    }
  }

  const meta = await queryOne<{ content_type: string; size_bytes: number; chunk_count: number }>(
    `SELECT content_type, size_bytes, chunk_count
     FROM blob_objects
     WHERE bucket = ?1 AND storage_key = ?2`,
    [target.bucket, target.key]
  );

  if (!meta) return null;

  const rows = await queryAll<{ chunk_index: number; data: unknown }>(
    `SELECT chunk_index, data
     FROM blob_chunks
     WHERE bucket = ?1 AND storage_key = ?2
     ORDER BY chunk_index ASC`,
    [target.bucket, target.key]
  );

  if (rows.length !== meta.chunk_count) {
    return null;
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      try {
        for (const row of rows) {
          controller.enqueue(toUint8Array(row.data));
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return {
    stream,
    contentType: meta.content_type,
    sizeBytes: meta.size_bytes,
  };
}

export async function deleteStoredObject({
  bucket,
  key,
}: {
  bucket: StorageBucketName;
  key: string;
}): Promise<void> {
  const target = validateBucketAndKey(bucket, key);
  const env = await getOptionalCloudflareEnv();

  if (env?.STORAGE) {
    await env.STORAGE.delete(target.compositeKey).catch(() => undefined);
  }

  await execRun(`DELETE FROM blob_objects WHERE bucket = ?1 AND storage_key = ?2`, [
    target.bucket,
    target.key,
  ]);
}
