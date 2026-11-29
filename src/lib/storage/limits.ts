// shortcut: Option A active (D1 fallback caps files at 10 MiB / 25 MiB per request).
// Option B upgrade reminder: When business grows, enable Cloudflare R2 in Dashboard, create
// `elevante-storage`, and uncomment `r2_buckets` in `wrangler.jsonc` — `r2Bound: true` raises
// limits automatically to 25 MB (attachments), 50 MB (public media), and 90 MB (deliverables).

export const D1_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MiB
export const D1_MAX_TOTAL_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MiB per multi-file POST on D1
export const R2_MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MiB
export const R2_MAX_PUBLIC_MEDIA_BYTES = 50 * 1024 * 1024; // 50 MiB
export const R2_MAX_DELIVERABLE_BYTES = 90 * 1024 * 1024; // 90 MiB (stays below Cloudflare Free 100 MB cap)

export interface UploadLimits {
  mode: "r2" | "d1_fallback";
  r2Bound: boolean;
  attachmentMaxBytes: number;
  attachmentMaxLabel: string;
  attachmentTotalMaxBytes: number;
  attachmentTotalMaxLabel: string;
  publicMediaMaxBytes: number;
  publicMediaMaxLabel: string;
  deliverableMaxBytes: number;
  deliverableMaxLabel: string;
}

export function formatMegabyteLimit(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export function resolveUploadLimits(r2Bound = false): UploadLimits {
  const attachmentMaxBytes = r2Bound ? R2_MAX_ATTACHMENT_BYTES : D1_MAX_FILE_BYTES;
  const attachmentTotalMaxBytes = r2Bound ? R2_MAX_DELIVERABLE_BYTES : D1_MAX_TOTAL_UPLOAD_BYTES;
  const publicMediaMaxBytes = r2Bound ? R2_MAX_PUBLIC_MEDIA_BYTES : D1_MAX_FILE_BYTES;
  const deliverableMaxBytes = r2Bound ? R2_MAX_DELIVERABLE_BYTES : D1_MAX_FILE_BYTES;

  return {
    mode: r2Bound ? "r2" : "d1_fallback",
    r2Bound,
    attachmentMaxBytes,
    attachmentMaxLabel: formatMegabyteLimit(attachmentMaxBytes),
    attachmentTotalMaxBytes,
    attachmentTotalMaxLabel: formatMegabyteLimit(attachmentTotalMaxBytes),
    publicMediaMaxBytes,
    publicMediaMaxLabel: formatMegabyteLimit(publicMediaMaxBytes),
    deliverableMaxBytes,
    deliverableMaxLabel: formatMegabyteLimit(deliverableMaxBytes),
  };
}

