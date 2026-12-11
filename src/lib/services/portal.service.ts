import "server-only";
import { resolveServicePackages, type ServicePackageTier } from "@/lib/admin/presets";
import { isD1Configured, parseJsonValue, queryAll, queryOne, toBool } from "@/lib/db/d1";
import { parsePaymentMetadata, type ProjectPaymentRecord } from "@/lib/payments/milestones";
import {
  parseFieldOptions,
  parseValidationRules,
  type DynamicFieldSpec,
} from "@/lib/validations/dynamic-form";
import type { Database, FormFieldType, Json, PricingMode } from "@/types/database";

export type ProjectRequestRow = Database["public"]["Tables"]["project_requests"]["Row"];
export type ProjectFormResponseRow = Database["public"]["Tables"]["project_form_responses"]["Row"];
export type ProjectStatusHistoryRow = Database["public"]["Tables"]["project_status_history"]["Row"];
export type ProjectFileRow = Database["public"]["Tables"]["project_files"]["Row"];
export type DeliverableRow = Database["public"]["Tables"]["deliverables"]["Row"];
export type QuotationRow = Database["public"]["Tables"]["quotations"]["Row"];
export type QuotationItemRow = Database["public"]["Tables"]["quotation_items"]["Row"];
export type ProjectMessageRow = Database["public"]["Tables"]["project_messages"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

export interface PortalServiceOption {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  categoryName: string;
  estimatedTimeline: string | null;
  pricingMode: PricingMode;
  startingPriceMinor: number | null;
  currency: string;
  packages: ServicePackageTier[];
  fields: DynamicFieldSpec[];
}

export interface CustomerProjectSummary extends ProjectRequestRow {
  serviceTitle: string;
  serviceSlug: string | null;
}

export interface CustomerQuotationDetail extends QuotationRow {
  items: QuotationItemRow[];
}

export interface CustomerProjectReviewSummary {
  id: string;
  rating: number | null;
  quote: string;
  author_role: string | null;
  company: string | null;
  is_published: boolean;
}

export interface CustomerProjectDetailData {
  project: CustomerProjectSummary;
  responses: ProjectFormResponseRow[];
  statusHistory: ProjectStatusHistoryRow[];
  files: ProjectFileRow[];
  deliverables: DeliverableRow[];
  quotations: CustomerQuotationDetail[];
  payments: ProjectPaymentRecord[];
  messages: ProjectMessageRow[];
  existingReview: CustomerProjectReviewSummary | null;
}

export function mapPaymentRecordRow(row: Record<string, unknown>): ProjectPaymentRecord {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    quotation_id: (row.quotation_id as string | null) ?? null,
    customer_id: String(row.customer_id),
    provider: String(row.provider ?? "upi"),
    provider_payment_id: (row.provider_payment_id as string | null) ?? null,
    amount_minor: Number(row.amount_minor ?? 0),
    currency: String(row.currency ?? "INR"),
    status: String(row.status ?? "pending") as ProjectPaymentRecord["status"],
    metadata: parsePaymentMetadata(row.metadata as string | Json),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export interface CustomerFileItem {
  id: string;
  kind: "reference" | "deliverable";
  projectId: string;
  projectCode: string;
  projectTitle: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

export interface CustomerDashboardOverview {
  totalProjects: number;
  activeProjects: number;
  quotedProjects: number;
  completedProjects: number;
  unreadNotifications: number;
  recentProjects: CustomerProjectSummary[];
  recentNotifications: NotificationRow[];
}

export function mapProjectRequestRow(row: Record<string, unknown>): ProjectRequestRow {
  return {
    id: String(row.id),
    project_code: String(row.project_code),
    customer_id: String(row.customer_id),
    service_id: String(row.service_id),
    assigned_to: (row.assigned_to as string | null) ?? null,
    title: String(row.title),
    summary: String(row.summary),
    status: String(row.status) as ProjectRequestRow["status"],
    priority: String(row.priority) as ProjectRequestRow["priority"],
    desired_deadline: (row.desired_deadline as string | null) ?? null,
    budget_range: (row.budget_range as string | null) ?? null,
    form_schema_snapshot: parseJsonValue<Json>(row.form_schema_snapshot, []),
    service_tier: (row.service_tier as string | null) ?? null,
    revisions_included: Number(row.revisions_included ?? 2),
    revisions_used: Number(row.revisions_used ?? 0),
    submitted_at: String(row.submitted_at),
    completed_at: (row.completed_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapFormResponseRow(row: Record<string, unknown>): ProjectFormResponseRow {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    field_id: (row.field_id as string | null) ?? null,
    field_key: String(row.field_key),
    field_label: String(row.field_label),
    field_type: String(row.field_type) as FormFieldType,
    response_value: parseJsonValue<Json>(row.response_value, ""),
    display_order: Number(row.display_order ?? 0),
    created_at: String(row.created_at),
  };
}

function mapDeliverableRow(row: Record<string, unknown>): DeliverableRow {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    uploaded_by: String(row.uploaded_by),
    title: String(row.title),
    description: (row.description as string | null) ?? null,
    version_label: String(row.version_label ?? "v1.0"),
    bucket: String(row.bucket),
    storage_path: String(row.storage_path),
    original_filename: String(row.original_filename),
    mime_type: String(row.mime_type),
    file_size: Number(row.file_size ?? 0),
    is_customer_accessible: toBool(row.is_customer_accessible),
    download_count: Number(row.download_count ?? 0),
    created_at: String(row.created_at),
  };
}

function mapMessageRow(row: Record<string, unknown>): ProjectMessageRow {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    sender_id: String(row.sender_id),
    message_type: String(row.message_type) as ProjectMessageRow["message_type"],
    body: String(row.body),
    is_internal_note: toBool(row.is_internal_note),
    created_at: String(row.created_at),
  };
}

function mapNotificationRow(row: Record<string, unknown>): NotificationRow {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    type: String(row.type),
    title: String(row.title),
    body: String(row.body),
    link_url: (row.link_url as string | null) ?? null,
    is_read: toBool(row.is_read),
    read_at: (row.read_at as string | null) ?? null,
    metadata: parseJsonValue<Json>(row.metadata, {}),
    created_at: String(row.created_at),
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  if (!(await isD1Configured())) return 0;

  const row = await queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ?1 AND is_read = 0`,
    [userId]
  );
  return row?.cnt ?? 0;
}

export async function getCustomerProjects(userId: string): Promise<CustomerProjectSummary[]> {
  if (!(await isD1Configured())) return [];

  const rows = await queryAll<Record<string, unknown>>(
    `SELECT pr.*, s.title AS _service_title, s.slug AS _service_slug
     FROM project_requests pr
     LEFT JOIN services s ON s.id = pr.service_id
     WHERE pr.customer_id = ?1
     ORDER BY pr.created_at DESC`,
    [userId]
  );

  return rows.map((row) => ({
    ...mapProjectRequestRow(row),
    serviceTitle: (row._service_title as string | null) ?? "Custom Service",
    serviceSlug: (row._service_slug as string | null) ?? null,
  }));
}

export async function getCustomerNotifications(userId: string): Promise<NotificationRow[]> {
  if (!(await isD1Configured())) return [];

  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM notifications WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 50`,
    [userId]
  );
  return rows.map(mapNotificationRow);
}

export async function getCustomerDashboardData(userId: string): Promise<CustomerDashboardOverview> {
  if (!(await isD1Configured())) {
    return {
      totalProjects: 0,
      activeProjects: 0,
      quotedProjects: 0,
      completedProjects: 0,
      unreadNotifications: 0,
      recentProjects: [],
      recentNotifications: [],
    };
  }

  const [projects, notifications, unreadCount] = await Promise.all([
    getCustomerProjects(userId),
    getCustomerNotifications(userId),
    getUnreadNotificationCount(userId),
  ]);

  return {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => !["completed", "cancelled"].includes(p.status)).length,
    quotedProjects: projects.filter((p) => p.status === "quoted").length,
    completedProjects: projects.filter((p) => p.status === "completed").length,
    unreadNotifications: unreadCount,
    recentProjects: projects.slice(0, 5),
    recentNotifications: notifications.slice(0, 5),
  };
}

export async function getCustomerProjectDetail(
  userId: string,
  projectId: string
): Promise<CustomerProjectDetailData | null> {
  if (!(await isD1Configured())) return null;

  const rawProject = await queryOne<Record<string, unknown>>(
    `SELECT * FROM project_requests WHERE id = ?1 AND customer_id = ?2`,
    [projectId, userId]
  );
  if (!rawProject) return null;

  const project = mapProjectRequestRow(rawProject);
  const [
    service,
    rawResponses,
    statusHistory,
    files,
    rawDeliverables,
    quotations,
    rawPayments,
    rawMessages,
    rawReview,
  ] = await Promise.all([
    queryOne<{ id: string; title: string; slug: string }>(
      `SELECT id, title, slug FROM services WHERE id = ?1`,
      [project.service_id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM project_form_responses WHERE project_id = ?1 ORDER BY display_order ASC`,
      [project.id]
    ),
    queryAll<ProjectStatusHistoryRow>(
      `SELECT * FROM project_status_history WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<ProjectFileRow>(
      `SELECT * FROM project_files WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM deliverables WHERE project_id = ?1 AND is_customer_accessible = 1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<QuotationRow>(
      `SELECT * FROM quotations WHERE project_id = ?1 AND status != 'draft' ORDER BY version DESC`,
      [project.id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM payment_records WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM project_messages WHERE project_id = ?1 AND is_internal_note = 0 ORDER BY created_at ASC`,
      [project.id]
    ),
    queryOne<Record<string, unknown>>(
      `SELECT id, rating, quote, author_role, company, is_published FROM testimonials WHERE source_project_id = ?1 LIMIT 1`,
      [project.id]
    ),
  ]);

  const itemsByQuote = new Map<string, QuotationItemRow[]>();
  if (quotations.length > 0) {
    const placeholders = quotations.map((_, i) => `?${i + 1}`).join(",");
    const items = await queryAll<QuotationItemRow>(
      `SELECT * FROM quotation_items WHERE quotation_id IN (${placeholders}) ORDER BY display_order ASC`,
      quotations.map((q) => q.id)
    );
    for (const item of items) {
      const existing = itemsByQuote.get(item.quotation_id) ?? [];
      existing.push(item);
      itemsByQuote.set(item.quotation_id, existing);
    }
  }

  return {
    project: {
      ...project,
      serviceTitle: service?.title ?? "Custom Service",
      serviceSlug: service?.slug ?? null,
    },
    responses: rawResponses.map(mapFormResponseRow),
    statusHistory,
    files,
    deliverables: rawDeliverables.map(mapDeliverableRow),
    quotations: quotations.map((q) => ({
      ...q,
      items: itemsByQuote.get(q.id) ?? [],
    })),
    payments: rawPayments.map(mapPaymentRecordRow),
    messages: rawMessages.map(mapMessageRow),
    existingReview: rawReview
      ? {
          id: String(rawReview.id),
          rating:
            rawReview.rating === null || rawReview.rating === undefined
              ? null
              : Number(rawReview.rating),
          quote: String(rawReview.quote),
          author_role: (rawReview.author_role as string | null) ?? null,
          company: (rawReview.company as string | null) ?? null,
          is_published: toBool(rawReview.is_published),
        }
      : null,
  };
}

export async function getCustomerFilesData(userId: string): Promise<CustomerFileItem[]> {
  if (!(await isD1Configured())) return [];

  const projects = await getCustomerProjects(userId);
  if (projects.length === 0) return [];

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const projectIds = projects.map((p) => p.id);
  const placeholders = projectIds.map((_, i) => `?${i + 1}`).join(",");

  const [refFiles, rawDeliverables] = await Promise.all([
    queryAll<ProjectFileRow>(
      `SELECT * FROM project_files WHERE project_id IN (${placeholders}) ORDER BY created_at DESC`,
      projectIds
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM deliverables WHERE project_id IN (${placeholders}) AND is_customer_accessible = 1 ORDER BY created_at DESC`,
      projectIds
    ),
  ]);

  const items: CustomerFileItem[] = [];

  for (const file of refFiles) {
    const proj = projectMap.get(file.project_id);
    if (!proj) continue;
    items.push({
      id: file.id,
      kind: "reference",
      projectId: file.project_id,
      projectCode: proj.project_code,
      projectTitle: proj.title,
      title: file.original_filename,
      originalFilename: file.original_filename,
      mimeType: file.mime_type,
      fileSize: Number(file.file_size),
      createdAt: file.created_at,
    });
  }

  for (const del of rawDeliverables.map(mapDeliverableRow)) {
    const proj = projectMap.get(del.project_id);
    if (!proj) continue;
    items.push({
      id: del.id,
      kind: "deliverable",
      projectId: del.project_id,
      projectCode: proj.project_code,
      projectTitle: proj.title,
      title: `${del.title} (${del.version_label})`,
      originalFilename: del.original_filename,
      mimeType: del.mime_type,
      fileSize: del.file_size,
      createdAt: del.created_at,
    });
  }

  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPortalServicesForPicker(): Promise<PortalServiceOption[]> {
  if (!(await isD1Configured())) return [];

  const [categories, rawServices, rawFields] = await Promise.all([
    queryAll<{ id: string; name: string }>(
      `SELECT id, name FROM service_categories WHERE is_published = 1 AND deleted_at IS NULL`
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM services WHERE is_published = 1 AND deleted_at IS NULL ORDER BY display_order ASC`
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM service_form_fields WHERE is_active = 1 ORDER BY display_order ASC`
    ),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const fieldsByService = new Map<string, DynamicFieldSpec[]>();

  for (const field of rawFields) {
    const serviceId = String(field.service_id);
    const list = fieldsByService.get(serviceId) ?? [];
    list.push({
      id: String(field.id),
      fieldKey: String(field.field_key),
      label: String(field.label),
      fieldType: String(field.field_type) as FormFieldType,
      placeholder: (field.placeholder as string | null) ?? null,
      helpText: (field.help_text as string | null) ?? null,
      options: parseFieldOptions(parseJsonValue<Json>(field.options, [])),
      validationRules: parseValidationRules(parseJsonValue<Json>(field.validation_rules, {})),
      isRequired: toBool(field.is_required),
      displayOrder: Number(field.display_order ?? 0),
      isActive: toBool(field.is_active),
    });
    fieldsByService.set(serviceId, list);
  }

  return rawServices
    .filter((svc) => catMap.has(String(svc.category_id)))
    .map((svc) => {
      const title = String(svc.title);
      const pricingMode = String(svc.pricing_mode) as PricingMode;
      const startingPriceMinor =
        svc.starting_price_minor === null || svc.starting_price_minor === undefined
          ? null
          : Number(svc.starting_price_minor);
      const estimatedTimeline = (svc.estimated_timeline as string | null) ?? null;
      const rawDeliverables = parseJsonValue<unknown>(svc.deliverables, []);
      const deliverables = Array.isArray(rawDeliverables)
        ? rawDeliverables.filter((item): item is string => typeof item === "string")
        : [];
      const packages = resolveServicePackages({
        packagesJson: parseJsonValue<Json>(svc.packages_json, []),
        title,
        pricingMode,
        startingPriceMinor,
        estimatedTimeline,
        deliverables,
      });

      return {
        id: String(svc.id),
        title,
        slug: String(svc.slug),
        shortDescription: String(svc.short_description),
        categoryName: catMap.get(String(svc.category_id))!.name,
        estimatedTimeline,
        pricingMode,
        startingPriceMinor,
        currency: String(svc.currency ?? "INR"),
        packages,
        fields: fieldsByService.get(String(svc.id)) ?? [],
      };
    });
}
