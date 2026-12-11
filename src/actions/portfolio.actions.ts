"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/guards";
import { execRun, fromBool, normalizeD1Error } from "@/lib/db/d1";
import { recordAuditLog } from "@/lib/services/audit.service";
import { normalizeActionError, ok } from "@/lib/utils/errors";
import {
  portfolioUpsertSchema,
  testimonialUpsertSchema,
  type PortfolioUpsertInput,
  type TestimonialUpsertInput,
} from "@/lib/validations/admin";
import type { ActionResult } from "@/types";
import type { Json } from "@/types/database";

function invalidatePortfolioCache(slug?: string) {
  revalidatePath("/");
  revalidatePath("/portfolio");
  revalidatePath("/admin/portfolio");
  revalidatePath("/sitemap.xml");
  if (slug) revalidatePath(`/portfolio/${slug}`);
}

export async function upsertPortfolioProjectAction(
  rawInput: PortfolioUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("portfolio.manage");
    const parsed = portfolioUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    const outcomesJson = JSON.stringify(parsed.data.outcomes);
    const techStackJson = JSON.stringify(parsed.data.techStack);

    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE portfolio_projects
           SET service_id = ?1, title = ?2, slug = ?3, client_name = ?4, industry = ?5,
               summary = ?6, challenge = ?7, solution = ?8, outcomes = ?9, tech_stack = ?10,
               live_url = ?11, cover_media_id = ?12, display_order = ?13, is_featured = ?14,
               is_published = ?15, seo_title = ?16, seo_description = ?17, updated_at = ?18
           WHERE id = ?19`,
          [
            parsed.data.serviceId || null,
            parsed.data.title,
            parsed.data.slug,
            parsed.data.clientName || null,
            parsed.data.industry || null,
            parsed.data.summary,
            parsed.data.challenge || null,
            parsed.data.solution || null,
            outcomesJson,
            techStackJson,
            parsed.data.liveUrl || null,
            parsed.data.coverMediaId || null,
            parsed.data.displayOrder,
            fromBool(parsed.data.isFeatured),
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
        action: "portfolio.updated",
        entityType: "portfolio_project",
        entityId: parsed.data.id,
        newValues: {
          slug: parsed.data.slug,
          is_published: parsed.data.isPublished,
        } as unknown as Json,
      });

      invalidatePortfolioCache(parsed.data.slug);
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO portfolio_projects (
           id, service_id, title, slug, client_name, industry, summary, challenge, solution,
           outcomes, tech_stack, live_url, cover_media_id, display_order, is_featured,
           is_published, seo_title, seo_description, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?19)`,
        [
          id,
          parsed.data.serviceId || null,
          parsed.data.title,
          parsed.data.slug,
          parsed.data.clientName || null,
          parsed.data.industry || null,
          parsed.data.summary,
          parsed.data.challenge || null,
          parsed.data.solution || null,
          outcomesJson,
          techStackJson,
          parsed.data.liveUrl || null,
          parsed.data.coverMediaId || null,
          parsed.data.displayOrder,
          fromBool(parsed.data.isFeatured),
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
      action: "portfolio.created",
      entityType: "portfolio_project",
      entityId: id,
      newValues: {
        slug: parsed.data.slug,
        is_published: parsed.data.isPublished,
      } as unknown as Json,
    });

    invalidatePortfolioCache(parsed.data.slug);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function togglePortfolioPublishAction(
  id: string,
  slug: string,
  isPublished: boolean
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("portfolio.manage");
    try {
      await execRun(
        `UPDATE portfolio_projects SET is_published = ?1, updated_at = ?2 WHERE id = ?3`,
        [fromBool(isPublished), new Date().toISOString(), id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: isPublished ? "portfolio.published" : "portfolio.unpublished",
      entityType: "portfolio_project",
      entityId: id,
    });

    invalidatePortfolioCache(slug);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deletePortfolioProjectAction(
  id: string,
  slug: string
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("portfolio.manage");
    const nowIso = new Date().toISOString();
    try {
      await execRun(
        `UPDATE portfolio_projects SET deleted_at = ?1, is_published = 0, updated_at = ?1 WHERE id = ?2`,
        [nowIso, id]
      );
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "portfolio.archived",
      entityType: "portfolio_project",
      entityId: id,
    });

    invalidatePortfolioCache(slug);
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function upsertTestimonialAction(
  rawInput: TestimonialUpsertInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("cms.manage");
    const parsed = testimonialUpsertSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: normalizeActionError(parsed.error) };
    }

    const nowIso = new Date().toISOString();
    if (parsed.data.id) {
      try {
        await execRun(
          `UPDATE testimonials
           SET portfolio_project_id = ?1, source_project_id = ?2, customer_id = ?3,
               author_name = ?4, author_role = ?5, company = ?6,
               quote = ?7, rating = ?8, display_order = ?9, is_featured = ?10, is_published = ?11,
               updated_at = ?12
           WHERE id = ?13`,
          [
            parsed.data.portfolioProjectId || null,
            parsed.data.sourceProjectId || null,
            parsed.data.customerId || null,
            parsed.data.authorName,
            parsed.data.authorRole || null,
            parsed.data.company || null,
            parsed.data.quote,
            parsed.data.rating ?? null,
            parsed.data.displayOrder,
            fromBool(parsed.data.isFeatured),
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
        action: "testimonial.updated",
        entityType: "testimonial",
        entityId: parsed.data.id,
      });

      revalidatePath("/");
      revalidatePath("/admin/portfolio");
      revalidatePath("/admin/content");
      return ok({ id: parsed.data.id });
    }

    const id = crypto.randomUUID();
    try {
      await execRun(
        `INSERT INTO testimonials (
           id, portfolio_project_id, source_project_id, customer_id, author_name, author_role,
           company, quote, rating, display_order, is_featured, is_published, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13)`,
        [
          id,
          parsed.data.portfolioProjectId || null,
          parsed.data.sourceProjectId || null,
          parsed.data.customerId || null,
          parsed.data.authorName,
          parsed.data.authorRole || null,
          parsed.data.company || null,
          parsed.data.quote,
          parsed.data.rating ?? null,
          parsed.data.displayOrder,
          fromBool(parsed.data.isFeatured),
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
      action: "testimonial.created",
      entityType: "testimonial",
      entityId: id,
    });

    revalidatePath("/");
    revalidatePath("/admin/portfolio");
    revalidatePath("/admin/content");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}

export async function deleteTestimonialAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("cms.manage");
    try {
      await execRun(`DELETE FROM testimonials WHERE id = ?1`, [id]);
    } catch (dbErr) {
      return { ok: false, error: normalizeActionError(normalizeD1Error(dbErr)) };
    }

    await recordAuditLog({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "testimonial.deleted",
      entityType: "testimonial",
      entityId: id,
    });

    revalidatePath("/");
    revalidatePath("/admin/portfolio");
    revalidatePath("/admin/content");
    return ok({ id });
  } catch (error) {
    return { ok: false, error: normalizeActionError(error) };
  }
}
