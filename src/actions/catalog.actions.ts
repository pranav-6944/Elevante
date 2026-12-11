"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/guards";
import { execRun, fromBool, getD1Database, normalizeD1Error, queryOne } from "@/lib/db/d1";
import { recordAuditLog } from "@/lib/services/audit.service";
import { fail, normalizeActionError, ok } from "@/lib/utils/errors";
import {
  categoryUpsertSchema,
  serviceFormFieldUpsertSchema,
  serviceUpsertSchema,
  type CategoryUpsertInput,
  type ServiceFormFieldUpsertInput,
  type ServiceUpsertInput,
} from "@/lib/validations/services";
import type { ActionResult } from "@/types";
import type { Json } from "@/types/database";

function invalidateCatalogCache(slug?: string) {
  revalidatePath("/");
  revalidatePath("/services");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/services");
  revalidatePath("/sitemap.xml");
  if (slug) {
    revalidatePath(`/services/${slug}`);
  }
}

export async function upsertCategoryAction(
  rawInput: CategoryUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    const parsed = categoryUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    const auditPayload = {
      name: parsed.data.name,
      slug: parsed.data.slug,
      is_published: parsed.data.isPublished,
    };

    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE service_categories
           SET name = ?1, slug = ?2, description = ?3, icon_name = ?4, display_order = ?5,
               is_published = ?6, seo_title = ?7, seo_description = ?8, updated_at = ?9
           WHERE id = ?10`,
          [
            parsed.data.name,
            parsed.data.slug,
            parsed.data.description || null,
            parsed.data.iconName || null,
            parsed.data.displayOrder,
            fromBool(parsed.data.isPublished),
            parsed.data.seoTitle || null,
            parsed.data.seoDescription || null,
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
        action: "category.updated",
        entityType: "service_category",
        entityId: parsed.data.id,
        newValues: auditPayload as unknown as Json,
      });

      invalidateCatalogCache();
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO service_categories (
           id, name, slug, description, icon_name, display_order, is_published,
           seo_title, seo_description, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10)`,
        [
          id,
          parsed.data.name,
          parsed.data.slug,
          parsed.data.description || null,
          parsed.data.iconName || null,
          parsed.data.displayOrder,
          fromBool(parsed.data.isPublished),
          parsed.data.seoTitle || null,
          parsed.data.seoDescription || null,
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "category.created",
      entityType: "service_category",
      entityId: id,
      newValues: auditPayload as unknown as Json,
    });

    invalidateCatalogCache();
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function toggleCategoryPublishAction(
  id: string,
  isPublished: boolean
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    try {
      await execRun(
        `UPDATE service_categories SET is_published = ?1, updated_at = ?2 WHERE id = ?3`,
        [fromBool(isPublished), new Date().toISOString(), id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: isPublished ? "category.published" : "category.unpublished",
      entityType: "service_category",
      entityId: id,
    });

    invalidateCatalogCache();
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    const countRow = await queryOne<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM services WHERE category_id = ?1 AND deleted_at IS NULL`,
      [id]
    );

    if ((countRow?.cnt ?? 0) > 0) {
      return fail(
        "CONFLICT",
        "Cannot delete a category that still has active services. Reassign or delete those services first."
      );
    }

    const nowIso = new Date().toISOString();
    try {
      await execRun(
        `UPDATE service_categories SET deleted_at = ?1, is_published = 0, updated_at = ?1 WHERE id = ?2`,
        [nowIso, id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "category.archived",
      entityType: "service_category",
      entityId: id,
    });

    invalidateCatalogCache();
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertServiceAction(
  rawInput: ServiceUpsertInput
): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    const parsed = serviceUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    const deliverablesJson = JSON.stringify(parsed.data.deliverables);
    const featuresJson = JSON.stringify(parsed.data.features);
    const techStackJson = JSON.stringify(parsed.data.techStack);
    const packagesJson = JSON.stringify(parsed.data.packages ?? []);

    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE services
           SET category_id = ?1, title = ?2, slug = ?3, short_description = ?4, full_description = ?5,
               deliverables = ?6, features = ?7, tech_stack = ?8, estimated_timeline = ?9,
               pricing_mode = ?10, starting_price_minor = ?11, currency = ?12,
               thumbnail_media_id = ?13, display_order = ?14, is_featured = ?15, is_published = ?16,
               seo_title = ?17, seo_description = ?18, packages_json = ?19, updated_at = ?20
           WHERE id = ?21`,
          [
            parsed.data.categoryId,
            parsed.data.title,
            parsed.data.slug,
            parsed.data.shortDescription,
            parsed.data.fullDescription,
            deliverablesJson,
            featuresJson,
            techStackJson,
            parsed.data.estimatedTimeline || null,
            parsed.data.pricingMode,
            parsed.data.startingPriceMinor ?? null,
            parsed.data.currency,
            parsed.data.thumbnailMediaId ?? null,
            parsed.data.displayOrder,
            fromBool(parsed.data.isFeatured),
            fromBool(parsed.data.isPublished),
            parsed.data.seoTitle || null,
            parsed.data.seoDescription || null,
            packagesJson,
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
        action: "service.updated",
        entityType: "service",
        entityId: parsed.data.id,
        newValues: { slug: parsed.data.slug, is_published: parsed.data.isPublished },
      });

      invalidateCatalogCache(parsed.data.slug);
      revalidatePath(`/admin/services/${parsed.data.id}`);
      return ok({ id: parsed.data.id, slug: parsed.data.slug });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO services (
           id, category_id, title, slug, short_description, full_description, deliverables,
           features, tech_stack, estimated_timeline, pricing_mode, starting_price_minor, currency,
           thumbnail_media_id, display_order, is_featured, is_published, seo_title, seo_description,
           packages_json, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?21)`,
        [
          id,
          parsed.data.categoryId,
          parsed.data.title,
          parsed.data.slug,
          parsed.data.shortDescription,
          parsed.data.fullDescription,
          deliverablesJson,
          featuresJson,
          techStackJson,
          parsed.data.estimatedTimeline || null,
          parsed.data.pricingMode,
          parsed.data.startingPriceMinor ?? null,
          parsed.data.currency,
          parsed.data.thumbnailMediaId ?? null,
          parsed.data.displayOrder,
          fromBool(parsed.data.isFeatured),
          fromBool(parsed.data.isPublished),
          parsed.data.seoTitle || null,
          parsed.data.seoDescription || null,
          packagesJson,
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "service.created",
      entityType: "service",
      entityId: id,
      newValues: { slug: parsed.data.slug, is_published: parsed.data.isPublished },
    });

    invalidateCatalogCache(parsed.data.slug);
    return ok({ id, slug: parsed.data.slug });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function toggleServicePublishAction(
  id: string,
  isPublished: boolean
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    let slug = "";
    try {
      const row = await queryOne<{ slug: string }>(
        `UPDATE services SET is_published = ?1, updated_at = ?2 WHERE id = ?3 RETURNING slug`,
        [fromBool(isPublished), new Date().toISOString(), id]
      );
      if (!row) return fail("NOT_FOUND", "Service not found.");
      slug = row.slug;
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: isPublished ? "service.published" : "service.unpublished",
      entityType: "service",
      entityId: id,
    });

    invalidateCatalogCache(slug);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteServiceAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("services.manage");
    const nowIso = new Date().toISOString();
    let slug = "";
    try {
      const row = await queryOne<{ slug: string }>(
        `UPDATE services SET deleted_at = ?1, is_published = 0, updated_at = ?1 WHERE id = ?2 RETURNING slug`,
        [nowIso, id]
      );
      if (!row) return fail("NOT_FOUND", "Service not found.");
      slug = row.slug;
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "service.archived",
      entityType: "service",
      entityId: id,
    });

    invalidateCatalogCache(slug);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertServiceFormFieldAction(
  rawInput: ServiceFormFieldUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("forms.manage");
    const parsed = serviceFormFieldUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    const optionsJson = JSON.stringify(parsed.data.options);
    const rulesJson = JSON.stringify(parsed.data.validationRules);

    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE service_form_fields
           SET service_id = ?1, field_key = ?2, label = ?3, field_type = ?4, placeholder = ?5,
               help_text = ?6, options = ?7, validation_rules = ?8, is_required = ?9,
               display_order = ?10, is_active = ?11, updated_at = ?12
           WHERE id = ?13`,
          [
            parsed.data.serviceId,
            parsed.data.fieldKey,
            parsed.data.label,
            parsed.data.fieldType,
            parsed.data.placeholder || null,
            parsed.data.helpText || null,
            optionsJson,
            rulesJson,
            fromBool(parsed.data.isRequired),
            parsed.data.displayOrder,
            fromBool(parsed.data.isActive),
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
        action: "service_form_field.updated",
        entityType: "service_form_field",
        entityId: parsed.data.id,
        newValues: { service_id: parsed.data.serviceId, field_key: parsed.data.fieldKey },
      });

      invalidateCatalogCache();
      revalidatePath(`/admin/services/${parsed.data.serviceId}/form`);
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO service_form_fields (
           id, service_id, field_key, label, field_type, placeholder, help_text,
           options, validation_rules, is_required, display_order, is_active, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13)`,
        [
          id,
          parsed.data.serviceId,
          parsed.data.fieldKey,
          parsed.data.label,
          parsed.data.fieldType,
          parsed.data.placeholder || null,
          parsed.data.helpText || null,
          optionsJson,
          rulesJson,
          fromBool(parsed.data.isRequired),
          parsed.data.displayOrder,
          fromBool(parsed.data.isActive),
          nowIso,
        ]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "service_form_field.created",
      entityType: "service_form_field",
      entityId: id,
      newValues: { service_id: parsed.data.serviceId, field_key: parsed.data.fieldKey },
    });

    invalidateCatalogCache();
    revalidatePath(`/admin/services/${parsed.data.serviceId}/form`);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function reorderServiceFormFieldsAction(
  serviceId: string,
  orderedFieldIds: string[]
): Promise<ActionResult<{ updated: number }>> {
  try {
    const actor = await requirePermission("forms.manage");
    const db = await getD1Database();
    const nowIso = new Date().toISOString();

    if (orderedFieldIds.length > 0) {
      const statements = orderedFieldIds.map((fieldId, idx) =>
        db
          .prepare(
            `UPDATE service_form_fields SET display_order = ?1, updated_at = ?2 WHERE id = ?3 AND service_id = ?4`
          )
          .bind(idx, nowIso, fieldId, serviceId)
      );
      await db.batch(statements);
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "service_form_field.reordered",
      entityType: "service",
      entityId: serviceId,
      newValues: orderedFieldIds as unknown as Json,
    });

    invalidateCatalogCache();
    revalidatePath(`/admin/services/${serviceId}/form`);
    return ok({ updated: orderedFieldIds.length });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteServiceFormFieldAction(
  fieldId: string,
  serviceId: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("forms.manage");
    try {
      await execRun(`DELETE FROM service_form_fields WHERE id = ?1 AND service_id = ?2`, [
        fieldId,
        serviceId,
      ]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "service_form_field.deleted",
      entityType: "service_form_field",
      entityId: fieldId,
    });

    invalidateCatalogCache();
    revalidatePath(`/admin/services/${serviceId}/form`);
    return ok({ id: fieldId });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
