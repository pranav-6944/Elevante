import { resolveServicePackages, type ServicePackageTier } from "@/lib/admin/presets";
import { isD1Configured, parseJsonValue, queryAll, queryOne, toBool } from "@/lib/db/d1";
import { formatMoneyMinor } from "@/lib/utils/format";
import {
  parseFieldOptions,
  parseValidationRules,
  type DynamicFieldSpec,
} from "@/lib/validations/dynamic-form";
import type { Database, FormFieldType, Json, PricingMode } from "@/types/database";

export { formatMoneyMinor };

export type CategoryRow = Database["public"]["Tables"]["service_categories"]["Row"];
export type ServiceRow = Database["public"]["Tables"]["services"]["Row"];
export type FaqRow = Database["public"]["Tables"]["faqs"]["Row"];
export type SiteSectionRow = Database["public"]["Tables"]["site_sections"]["Row"];
export type MediaAssetRow = Database["public"]["Tables"]["media_assets"]["Row"];
export type PortfolioProjectRow = Database["public"]["Tables"]["portfolio_projects"]["Row"];
export type TestimonialRow = Database["public"]["Tables"]["testimonials"]["Row"];

export interface PublicPortfolioCard {
  id: string;
  title: string;
  slug: string;
  clientName: string | null;
  industry: string | null;
  summary: string;
  outcomes: string[];
  techStack: string[];
  liveUrl: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  isFeatured: boolean;
  updatedAt?: string;
}

export interface PublicPortfolioDetail extends PublicPortfolioCard {
  challenge: string | null;
  solution: string | null;
  serviceId: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface PublicServiceCard {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  title: string;
  slug: string;
  shortDescription: string;
  estimatedTimeline: string | null;
  pricingMode: PricingMode;
  startingPriceMinor: number | null;
  currency: string;
  techStack: string[];
  thumbnailUrl: string | null;
  thumbnailAlt: string | null;
  isFeatured: boolean;
  updatedAt?: string;
}

export interface PublicServiceDetail extends PublicServiceCard {
  fullDescription: string;
  deliverables: string[];
  features: string[];
  packages: ServicePackageTier[];
  seoTitle: string | null;
  seoDescription: string | null;
  fields: DynamicFieldSpec[];
  faqs: FaqRow[];
}

function toStringArray(raw: unknown): string[] {
  const parsed = parseJsonValue<unknown>(raw, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is string => typeof item === "string");
}

function mapCategoryRow(row: Record<string, unknown>): CategoryRow {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: (row.description as string | null) ?? null,
    icon_name: (row.icon_name as string | null) ?? null,
    display_order: Number(row.display_order ?? 0),
    is_published: toBool(row.is_published),
    seo_title: (row.seo_title as string | null) ?? null,
    seo_description: (row.seo_description as string | null) ?? null,
    deleted_at: (row.deleted_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapServiceRow(row: Record<string, unknown>): ServiceRow {
  return {
    id: String(row.id),
    category_id: String(row.category_id),
    title: String(row.title),
    slug: String(row.slug),
    short_description: String(row.short_description),
    full_description: String(row.full_description),
    deliverables: parseJsonValue<Json>(row.deliverables, []),
    features: parseJsonValue<Json>(row.features, []),
    tech_stack: toStringArray(row.tech_stack),
    packages_json: parseJsonValue<Json>(row.packages_json, []),
    estimated_timeline: (row.estimated_timeline as string | null) ?? null,
    pricing_mode: String(row.pricing_mode) as PricingMode,
    starting_price_minor:
      row.starting_price_minor === null || row.starting_price_minor === undefined
        ? null
        : Number(row.starting_price_minor),
    currency: String(row.currency ?? "INR"),
    thumbnail_media_id: (row.thumbnail_media_id as string | null) ?? null,
    display_order: Number(row.display_order ?? 0),
    is_featured: toBool(row.is_featured),
    is_published: toBool(row.is_published),
    seo_title: (row.seo_title as string | null) ?? null,
    seo_description: (row.seo_description as string | null) ?? null,
    deleted_at: (row.deleted_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapFaqRow(row: Record<string, unknown>): FaqRow {
  return {
    id: String(row.id),
    category: String(row.category ?? "general"),
    service_id: (row.service_id as string | null) ?? null,
    question: String(row.question),
    answer: String(row.answer),
    display_order: Number(row.display_order ?? 0),
    is_published: toBool(row.is_published),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapSiteSectionRow(row: Record<string, unknown>): SiteSectionRow {
  return {
    id: String(row.id),
    page_key: String(row.page_key),
    section_key: String(row.section_key),
    title: (row.title as string | null) ?? null,
    subtitle: (row.subtitle as string | null) ?? null,
    content: parseJsonValue<Json>(row.content, {}),
    seo_metadata: parseJsonValue<Json>(row.seo_metadata, {}),
    is_published: toBool(row.is_published),
    updated_by: (row.updated_by as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapMediaAssetRow(row: Record<string, unknown>): MediaAssetRow {
  return {
    id: String(row.id),
    bucket: String(row.bucket),
    storage_path: String(row.storage_path),
    public_url: String(row.public_url),
    file_name: String(row.file_name),
    mime_type: String(row.mime_type),
    file_size: Number(row.file_size ?? 0),
    media_type: String(row.media_type) as MediaAssetRow["media_type"],
    alt_text: (row.alt_text as string | null) ?? null,
    caption: (row.caption as string | null) ?? null,
    uploaded_by: (row.uploaded_by as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

function mapPortfolioRow(row: Record<string, unknown>): PortfolioProjectRow {
  return {
    id: String(row.id),
    service_id: (row.service_id as string | null) ?? null,
    title: String(row.title),
    slug: String(row.slug),
    client_name: (row.client_name as string | null) ?? null,
    industry: (row.industry as string | null) ?? null,
    summary: String(row.summary),
    challenge: (row.challenge as string | null) ?? null,
    solution: (row.solution as string | null) ?? null,
    outcomes: parseJsonValue<Json>(row.outcomes, []),
    tech_stack: toStringArray(row.tech_stack),
    live_url: (row.live_url as string | null) ?? null,
    cover_media_id: (row.cover_media_id as string | null) ?? null,
    gallery_media_ids: toStringArray(row.gallery_media_ids),
    display_order: Number(row.display_order ?? 0),
    is_featured: toBool(row.is_featured),
    is_published: toBool(row.is_published),
    seo_title: (row.seo_title as string | null) ?? null,
    seo_description: (row.seo_description as string | null) ?? null,
    deleted_at: (row.deleted_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapTestimonialRow(row: Record<string, unknown>): TestimonialRow {
  return {
    id: String(row.id),
    portfolio_project_id: (row.portfolio_project_id as string | null) ?? null,
    source_project_id: (row.source_project_id as string | null) ?? null,
    customer_id: (row.customer_id as string | null) ?? null,
    author_name: String(row.author_name),
    author_role: (row.author_role as string | null) ?? null,
    company: (row.company as string | null) ?? null,
    quote: String(row.quote),
    rating: row.rating === null || row.rating === undefined ? null : Number(row.rating),
    avatar_media_id: (row.avatar_media_id as string | null) ?? null,
    display_order: Number(row.display_order ?? 0),
    is_featured: toBool(row.is_featured),
    is_published: toBool(row.is_published),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function isCatalogBackendReady(): Promise<boolean> {
  return isD1Configured();
}

export async function getPublishedCategories(): Promise<CategoryRow[]> {
  if (!(await isD1Configured())) return [];

  try {
    const rows = await queryAll<Record<string, unknown>>(
      `SELECT * FROM service_categories
       WHERE is_published = 1 AND deleted_at IS NULL
       ORDER BY display_order ASC`
    );
    return rows.map(mapCategoryRow);
  } catch {
    return [];
  }
}

export async function getPublishedServices(): Promise<PublicServiceCard[]> {
  if (!(await isD1Configured())) return [];

  try {
    const [rawServices, rawCategories, rawMedia] = await Promise.all([
      queryAll<Record<string, unknown>>(
        `SELECT * FROM services
         WHERE is_published = 1 AND deleted_at IS NULL
         ORDER BY display_order ASC`
      ),
      queryAll<{ id: string; name: string; slug: string }>(
        `SELECT id, name, slug FROM service_categories
         WHERE is_published = 1 AND deleted_at IS NULL`
      ),
      queryAll<{ id: string; public_url: string; alt_text: string | null }>(
        `SELECT id, public_url, alt_text FROM media_assets`
      ),
    ]);

    const catMap = new Map(rawCategories.map((c) => [c.id, c]));
    const mediaMap = new Map(rawMedia.map((m) => [m.id, m]));

    return rawServices
      .map(mapServiceRow)
      .filter((svc) => catMap.has(svc.category_id))
      .map((svc) => {
        const cat = catMap.get(svc.category_id)!;
        const thumb = svc.thumbnail_media_id ? mediaMap.get(svc.thumbnail_media_id) : undefined;
        return {
          id: svc.id,
          categoryId: svc.category_id,
          categoryName: cat.name,
          categorySlug: cat.slug,
          title: svc.title,
          slug: svc.slug,
          shortDescription: svc.short_description,
          estimatedTimeline: svc.estimated_timeline,
          pricingMode: svc.pricing_mode,
          startingPriceMinor: svc.starting_price_minor,
          currency: svc.currency,
          techStack: svc.tech_stack,
          thumbnailUrl: thumb?.public_url ?? null,
          thumbnailAlt: thumb?.alt_text ?? svc.title,
          isFeatured: svc.is_featured,
          updatedAt: svc.updated_at,
        };
      });
  } catch {
    return [];
  }
}

export async function getPublishedServiceBySlug(slug: string): Promise<PublicServiceDetail | null> {
  if (!(await isD1Configured())) return null;

  try {
    const rawSvc = await queryOne<Record<string, unknown>>(
      `SELECT * FROM services
       WHERE slug = ?1 AND is_published = 1 AND deleted_at IS NULL`,
      [slug]
    );
    if (!rawSvc) return null;

    const svc = mapServiceRow(rawSvc);
    const [category, rawFields, rawFaqs, thumb] = await Promise.all([
      queryOne<{ id: string; name: string; slug: string }>(
        `SELECT id, name, slug FROM service_categories
         WHERE id = ?1 AND is_published = 1 AND deleted_at IS NULL`,
        [svc.category_id]
      ),
      queryAll<Record<string, unknown>>(
        `SELECT * FROM service_form_fields
         WHERE service_id = ?1 AND is_active = 1
         ORDER BY display_order ASC`,
        [svc.id]
      ),
      queryAll<Record<string, unknown>>(
        `SELECT * FROM faqs
         WHERE service_id = ?1 AND is_published = 1
         ORDER BY display_order ASC`,
        [svc.id]
      ),
      svc.thumbnail_media_id
        ? queryOne<{ public_url: string; alt_text: string | null }>(
            `SELECT public_url, alt_text FROM media_assets WHERE id = ?1`,
            [svc.thumbnail_media_id]
          )
        : Promise.resolve(null),
    ]);

    if (!category) return null;

    const deliverables = toStringArray(svc.deliverables);
    const packages = resolveServicePackages({
      packagesJson: svc.packages_json,
      title: svc.title,
      pricingMode: svc.pricing_mode,
      startingPriceMinor: svc.starting_price_minor,
      estimatedTimeline: svc.estimated_timeline,
      deliverables,
    });

    return {
      id: svc.id,
      categoryId: svc.category_id,
      categoryName: category.name,
      categorySlug: category.slug,
      title: svc.title,
      slug: svc.slug,
      shortDescription: svc.short_description,
      fullDescription: svc.full_description,
      deliverables,
      features: toStringArray(svc.features),
      packages,
      techStack: svc.tech_stack,
      estimatedTimeline: svc.estimated_timeline,
      pricingMode: svc.pricing_mode,
      startingPriceMinor: svc.starting_price_minor,
      currency: svc.currency,
      thumbnailUrl: thumb?.public_url ?? null,
      thumbnailAlt: thumb?.alt_text ?? svc.title,
      isFeatured: svc.is_featured,
      seoTitle: svc.seo_title,
      seoDescription: svc.seo_description,
      fields: rawFields.map((f) => ({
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
      })),
      faqs: rawFaqs.map(mapFaqRow),
    };
  } catch {
    return null;
  }
}

export async function getPublishedFaqs(): Promise<FaqRow[]> {
  if (!(await isD1Configured())) return [];

  try {
    const rows = await queryAll<Record<string, unknown>>(
      `SELECT * FROM faqs WHERE is_published = 1 ORDER BY display_order ASC`
    );
    return rows.map(mapFaqRow);
  } catch {
    return [];
  }
}

export async function getPublishedSiteSection(
  pageKey: string,
  sectionKey: string
): Promise<SiteSectionRow | null> {
  if (!(await isD1Configured())) return null;

  try {
    const row = await queryOne<Record<string, unknown>>(
      `SELECT * FROM site_sections
       WHERE page_key = ?1 AND section_key = ?2 AND is_published = 1`,
      [pageKey, sectionKey]
    );
    return row ? mapSiteSectionRow(row) : null;
  } catch {
    return null;
  }
}

export async function getAdminCategories(): Promise<CategoryRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM service_categories WHERE deleted_at IS NULL ORDER BY display_order ASC`
  );
  return rows.map(mapCategoryRow);
}

export async function getAdminServices(): Promise<ServiceRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM services WHERE deleted_at IS NULL ORDER BY display_order ASC`
  );
  return rows.map(mapServiceRow);
}

export async function getAdminServiceById(serviceId: string): Promise<{
  service: ServiceRow;
  fields: DynamicFieldSpec[];
} | null> {
  if (!(await isD1Configured())) return null;
  const rawSvc = await queryOne<Record<string, unknown>>(
    `SELECT * FROM services WHERE id = ?1 AND deleted_at IS NULL`,
    [serviceId]
  );
  if (!rawSvc) return null;

  const rawFields = await queryAll<Record<string, unknown>>(
    `SELECT * FROM service_form_fields WHERE service_id = ?1 ORDER BY display_order ASC`,
    [serviceId]
  );

  return {
    service: mapServiceRow(rawSvc),
    fields: rawFields.map((f) => ({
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
    })),
  };
}

export async function getAdminFaqs(): Promise<FaqRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM faqs ORDER BY display_order ASC`
  );
  return rows.map(mapFaqRow);
}

export async function getAdminSiteSections(): Promise<SiteSectionRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM site_sections ORDER BY page_key ASC`
  );
  return rows.map(mapSiteSectionRow);
}

export async function getAdminMediaAssets(): Promise<MediaAssetRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM media_assets ORDER BY created_at DESC`
  );
  return rows.map(mapMediaAssetRow);
}

export async function getPublishedPortfolioProjects(): Promise<PublicPortfolioCard[]> {
  if (!(await isD1Configured())) return [];

  try {
    const [rawRows, rawMedia] = await Promise.all([
      queryAll<Record<string, unknown>>(
        `SELECT * FROM portfolio_projects
         WHERE is_published = 1 AND deleted_at IS NULL
         ORDER BY display_order ASC`
      ),
      queryAll<{ id: string; public_url: string; alt_text: string | null }>(
        `SELECT id, public_url, alt_text FROM media_assets`
      ),
    ]);

    const mediaMap = new Map(rawMedia.map((m) => [m.id, m]));
    return rawRows.map(mapPortfolioRow).map((row) => {
      const cover = row.cover_media_id ? mediaMap.get(row.cover_media_id) : undefined;
      return {
        id: row.id,
        title: row.title,
        slug: row.slug,
        clientName: row.client_name,
        industry: row.industry,
        summary: row.summary,
        outcomes: toStringArray(row.outcomes),
        techStack: row.tech_stack,
        liveUrl: row.live_url,
        coverImageUrl: cover?.public_url ?? null,
        coverImageAlt: cover?.alt_text ?? row.title,
        isFeatured: row.is_featured,
        updatedAt: row.updated_at,
      };
    });
  } catch {
    return [];
  }
}

export async function getPublishedPortfolioBySlug(
  slug: string
): Promise<PublicPortfolioDetail | null> {
  if (!(await isD1Configured())) return null;

  try {
    const raw = await queryOne<Record<string, unknown>>(
      `SELECT * FROM portfolio_projects
       WHERE slug = ?1 AND is_published = 1 AND deleted_at IS NULL`,
      [slug]
    );
    if (!raw) return null;

    const row = mapPortfolioRow(raw);
    const cover = row.cover_media_id
      ? await queryOne<{ public_url: string; alt_text: string | null }>(
          `SELECT public_url, alt_text FROM media_assets WHERE id = ?1`,
          [row.cover_media_id]
        )
      : null;

    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      clientName: row.client_name,
      industry: row.industry,
      summary: row.summary,
      challenge: row.challenge,
      solution: row.solution,
      serviceId: row.service_id,
      outcomes: toStringArray(row.outcomes),
      techStack: row.tech_stack,
      liveUrl: row.live_url,
      coverImageUrl: cover?.public_url ?? null,
      coverImageAlt: cover?.alt_text ?? row.title,
      isFeatured: row.is_featured,
      seoTitle: row.seo_title,
      seoDescription: row.seo_description,
    };
  } catch {
    return null;
  }
}

export async function getPublishedTestimonials(): Promise<TestimonialRow[]> {
  if (!(await isD1Configured())) return [];

  try {
    const rows = await queryAll<Record<string, unknown>>(
      `SELECT * FROM testimonials WHERE is_published = 1 ORDER BY display_order ASC`
    );
    return rows.map(mapTestimonialRow);
  } catch {
    return [];
  }
}

export async function getAdminPortfolioProjects(): Promise<PortfolioProjectRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM portfolio_projects WHERE deleted_at IS NULL ORDER BY display_order ASC`
  );
  return rows.map(mapPortfolioRow);
}

export async function getAdminTestimonials(): Promise<TestimonialRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM testimonials ORDER BY display_order ASC`
  );
  return rows.map(mapTestimonialRow);
}
