"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/guards";
import { execRun, fromBool, normalizeD1Error, queryOne } from "@/lib/db/d1";
import { recordAuditLog } from "@/lib/services/audit.service";
import { deleteStoredObject, type StorageBucketName } from "@/lib/storage/blobs";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  faqUpsertSchema,
  siteSectionUpsertSchema,
  type FaqUpsertInput,
  type SiteSectionUpsertInput,
} from "@/lib/validations/services";
import type { ActionResult } from "@/types";
import type { Json } from "@/types/database";

export async function upsertFaqAction(
  rawInput: FaqUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("cms.manage");
    const parsed = faqUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE faqs
           SET category = ?1, service_id = ?2, question = ?3, answer = ?4,
               display_order = ?5, is_published = ?6, updated_at = ?7
           WHERE id = ?8`,
          [
            parsed.data.category,
            parsed.data.serviceId ?? null,
            parsed.data.question,
            parsed.data.answer,
            parsed.data.displayOrder,
            fromBool(parsed.data.isPublished),
            nowIso,
            parsed.data.id,
          ]
        );
      } catch (dbErr) {
        return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
      }

      await recordAuditLog({
        actorId: actor.id,
        actorEmail: actor.email,
        action: "faq.updated",
        entityType: "faq",
        entityId: parsed.data.id,
      });

      revalidatePath("/faq");
      revalidatePath("/admin/content");
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO faqs (
           id, category, service_id, question, answer, display_order, is_published, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)`,
        [
          id,
          parsed.data.category,
          parsed.data.serviceId ?? null,
          parsed.data.question,
          parsed.data.answer,
          parsed.data.displayOrder,
          fromBool(parsed.data.isPublished),
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "faq.created",
      entityType: "faq",
      entityId: id,
    });

    revalidatePath("/faq");
    revalidatePath("/admin/content");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteFaqAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("cms.manage");
    try {
      await execRun(`DELETE FROM faqs WHERE id = ?1`, [id]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "faq.deleted",
      entityType: "faq",
      entityId: id,
    });

    revalidatePath("/faq");
    revalidatePath("/admin/content");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertSiteSectionAction(
  rawInput: SiteSectionUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("cms.manage");
    const parsed = siteSectionUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    let content: Json = {};
    let seoMetadata: Json = {};
    try {
      content = JSON.parse(parsed.data.contentJson) as Json;
      seoMetadata = JSON.parse(parsed.data.seoMetadataJson) as Json;
    } catch {
      return fail("VALIDATION_ERROR", "Content and SEO fields must contain valid JSON.");
    }

    const nowIso = new Date().toISOString();
    const newId = crypto.randomUUID();
    let rowId = newId;

    try {
      const row = await queryOne<{ id: string }>(
        `INSERT INTO site_sections (
           id, page_key, section_key, title, subtitle, content, seo_metadata,
           is_published, updated_by, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)
         ON CONFLICT(page_key, section_key) DO UPDATE SET
           title = excluded.title,
           subtitle = excluded.subtitle,
           content = excluded.content,
           seo_metadata = excluded.seo_metadata,
           is_published = excluded.is_published,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at
         RETURNING id`,
        [
          newId,
          parsed.data.pageKey,
          parsed.data.sectionKey,
          parsed.data.title || null,
          parsed.data.subtitle || null,
          JSON.stringify(content),
          JSON.stringify(seoMetadata),
          fromBool(parsed.data.isPublished),
          actor.id,
          nowIso,
        ]
      );
      if (row?.id) rowId = row.id;
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "site_section.upserted",
      entityType: "site_section",
      entityId: rowId,
      newValues: { page_key: parsed.data.pageKey, section_key: parsed.data.sectionKey },
    });

    revalidatePath("/");
    revalidatePath("/admin/content");
    return ok({ id: rowId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteMediaAssetAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("media.manage");
    const asset = await queryOne<{ id: string; bucket: string; storage_path: string }>(
      `SELECT id, bucket, storage_path FROM media_assets WHERE id = ?1`,
      [id]
    );

    if (!asset) {
      return fail("NOT_FOUND", "Media asset not found.");
    }

    await deleteStoredObject({
      bucket: asset.bucket as StorageBucketName,
      key: asset.storage_path,
    });

    try {
      await execRun(`DELETE FROM media_assets WHERE id = ?1`, [id]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "media_asset.deleted",
      entityType: "media_asset",
      entityId: id,
      oldValues: { storage_path: asset.storage_path },
    });

    revalidatePath("/admin/media");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
