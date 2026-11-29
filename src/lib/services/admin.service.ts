import "server-only";
import type { AuthProfile } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/rbac";
import { isD1Configured, parseJsonValue, queryAll, queryOne, toBool } from "@/lib/db/d1";
import type { ProjectPaymentRecord } from "@/lib/payments/milestones";
import { mapPaymentRecordRow, mapProjectRequestRow } from "@/lib/services/portal.service";
import type { UserRole } from "@/types";
import type { Database, FormFieldType, Json } from "@/types/database";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type RoleRow = Database["public"]["Tables"]["roles"]["Row"];
export type PermissionRow = Database["public"]["Tables"]["permissions"]["Row"];
export type EnquiryRow = Database["public"]["Tables"]["enquiries"]["Row"];
export type ProjectRow = Database["public"]["Tables"]["project_requests"]["Row"];
export type QuotationRow = Database["public"]["Tables"]["quotations"]["Row"];
export type QuotationItemRow = Database["public"]["Tables"]["quotation_items"]["Row"];
export type TeamMemberRow = Database["public"]["Tables"]["team_members"]["Row"];
export type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];
export type PlatformSettingRow = Database["public"]["Tables"]["platform_settings"]["Row"];

export interface AdminUserWithRole extends ProfileRow {
  roleSlug: UserRole;
  roleName: string;
}

export interface AdminCustomerRecord extends ProfileRow {
  projectCount: number;
}

export interface AdminProjectListItem extends ProjectRow {
  serviceTitle: string;
  customerName: string;
  customerEmail: string;
  assigneeName: string | null;
}

export interface AdminQuotationItemRecord extends QuotationRow {
  projectCode: string;
  projectTitle: string;
  customerName: string;
  items: QuotationItemRow[];
}

export interface AdminPaymentRecord extends ProjectPaymentRecord {
  projectCode: string;
  projectTitle: string;
  customerName: string;
  customerEmail: string;
  quoteNumber: string | null;
}

export interface AdminEnquiryWithLink extends EnquiryRow {
  convertedProjectCode: string | null;
}

export interface AdminEnquiryServiceOption {
  id: string;
  title: string;
  slug: string;
}

export interface AdminOverviewData {
  openEnquiriesCount: number;
  activeProjectsCount: number;
  pendingQuotesCount: number;
  totalCustomersCount: number;
  pipelineByCurrency: Array<{ currency: string; totalMinor: number }>;
  recentProjects: AdminProjectListItem[];
  recentEnquiries: EnquiryRow[];
  recentAuditLogs: AuditLogRow[];
}

function mapProfileRow(row: Record<string, unknown>): ProfileRow {
  return {
    id: String(row.id),
    role_id: String(row.role_id),
    full_name: String(row.full_name),
    email: String(row.email),
    phone: (row.phone as string | null) ?? null,
    company_name: (row.company_name as string | null) ?? null,
    job_title: (row.job_title as string | null) ?? null,
    avatar_path: (row.avatar_path as string | null) ?? null,
    is_active: toBool(row.is_active),
    last_seen_at: (row.last_seen_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapRoleRow(row: Record<string, unknown>): RoleRow {
  return {
    id: String(row.id),
    slug: String(row.slug) as RoleRow["slug"],
    name: String(row.name),
    description: (row.description as string | null) ?? null,
    is_system: toBool(row.is_system),
    created_at: String(row.created_at),
  };
}

function mapTeamMemberRow(row: Record<string, unknown>): TeamMemberRow {
  return {
    id: String(row.id),
    profile_id: (row.profile_id as string | null) ?? null,
    full_name: String(row.full_name),
    role_title: String(row.role_title),
    is_founder: toBool(row.is_founder),
    bio: (row.bio as string | null) ?? null,
    avatar_media_id: (row.avatar_media_id as string | null) ?? null,
    social_links: parseJsonValue<Json>(row.social_links, {}),
    display_order: Number(row.display_order ?? 0),
    is_public: toBool(row.is_public),
    is_active: toBool(row.is_active),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapAuditLogRow(row: Record<string, unknown>): AuditLogRow {
  return {
    id: String(row.id),
    actor_id: (row.actor_id as string | null) ?? null,
    actor_email: (row.actor_email as string | null) ?? null,
    action: String(row.action),
    entity_type: String(row.entity_type),
    entity_id: (row.entity_id as string | null) ?? null,
    old_values: row.old_values ? parseJsonValue<Json>(row.old_values, null) : null,
    new_values: row.new_values ? parseJsonValue<Json>(row.new_values, null) : null,
    ip_address: (row.ip_address as string | null) ?? null,
    user_agent: (row.user_agent as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

function mapPlatformSettingRow(row: Record<string, unknown>): PlatformSettingRow {
  return {
    key: String(row.key),
    value: parseJsonValue<Json>(row.value, {}),
    description: (row.description as string | null) ?? null,
    is_public: toBool(row.is_public),
    updated_by: (row.updated_by as string | null) ?? null,
    updated_at: String(row.updated_at),
  };
}

export async function getStaffAssigneeOptions(): Promise<
  Array<{ id: string; fullName: string; roleSlug: UserRole }>
> {
  if (!(await isD1Configured())) return [];

  const rows = await queryAll<{ id: string; full_name: string; slug: string }>(
    `SELECT p.id, p.full_name, r.slug
     FROM profiles p
     JOIN roles r ON r.id = p.role_id
     WHERE p.is_active = 1 AND r.slug != 'customer'
     ORDER BY p.full_name ASC`
  );

  return rows.map((u) => ({
    id: u.id,
    fullName: u.full_name,
    roleSlug: u.slug as UserRole,
  }));
}

export async function getAdminProjects(actor: AuthProfile): Promise<AdminProjectListItem[]> {
  if (!(await isD1Configured())) return [];

  const isFullAdmin = isAdminRole(actor.role);
  const rows = isFullAdmin
    ? await queryAll<Record<string, unknown>>(
        `SELECT * FROM project_requests ORDER BY created_at DESC`
      )
    : await queryAll<Record<string, unknown>>(
        `SELECT * FROM project_requests WHERE assigned_to = ?1 ORDER BY created_at DESC`,
        [actor.id]
      );

  if (rows.length === 0) return [];

  const [services, profiles] = await Promise.all([
    queryAll<{ id: string; title: string }>(`SELECT id, title FROM services`),
    queryAll<{ id: string; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM profiles`
    ),
  ]);

  const svcMap = new Map(services.map((s) => [s.id, s.title]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  return rows.map(mapProjectRequestRow).map((project) => {
    const cust = profileMap.get(project.customer_id);
    const assignee = project.assigned_to ? profileMap.get(project.assigned_to) : undefined;
    return {
      ...project,
      serviceTitle: svcMap.get(project.service_id) ?? "Custom Service",
      customerName: cust?.full_name ?? "Customer",
      customerEmail: cust?.email ?? "",
      assigneeName: assignee?.full_name ?? null,
    };
  });
}

export async function getAdminProjectDetail(actor: AuthProfile, projectId: string) {
  if (!(await isD1Configured())) return null;

  const rawProject = await queryOne<Record<string, unknown>>(
    `SELECT * FROM project_requests WHERE id = ?1`,
    [projectId]
  );
  if (!rawProject) return null;

  const project = mapProjectRequestRow(rawProject);
  if (!isAdminRole(actor.role) && project.assigned_to !== actor.id) {
    return null;
  }

  const [
    service,
    customer,
    rawResponses,
    files,
    rawDeliverables,
    quotations,
    rawPayments,
    rawMessages,
    statusHistory,
    staffOptions,
  ] = await Promise.all([
    queryOne<{ id: string; title: string; slug: string }>(
      `SELECT id, title, slug FROM services WHERE id = ?1`,
      [project.service_id]
    ),
    queryOne<{
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      company_name: string | null;
    }>(`SELECT id, full_name, email, phone, company_name FROM profiles WHERE id = ?1`, [
      project.customer_id,
    ]),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM project_form_responses WHERE project_id = ?1 ORDER BY display_order ASC`,
      [project.id]
    ),
    queryAll<Database["public"]["Tables"]["project_files"]["Row"]>(
      `SELECT * FROM project_files WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM deliverables WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<QuotationRow>(`SELECT * FROM quotations WHERE project_id = ?1 ORDER BY version DESC`, [
      project.id,
    ]),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM payment_records WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    queryAll<Record<string, unknown>>(
      `SELECT * FROM project_messages WHERE project_id = ?1 ORDER BY created_at ASC`,
      [project.id]
    ),
    queryAll<Database["public"]["Tables"]["project_status_history"]["Row"]>(
      `SELECT * FROM project_status_history WHERE project_id = ?1 ORDER BY created_at DESC`,
      [project.id]
    ),
    getStaffAssigneeOptions(),
  ]);

  return {
    project,
    serviceTitle: service?.title ?? "Custom Service",
    customer,
    responses: rawResponses.map((row) => ({
      id: String(row.id),
      project_id: String(row.project_id),
      field_id: (row.field_id as string | null) ?? null,
      field_key: String(row.field_key),
      field_label: String(row.field_label),
      field_type: String(row.field_type) as FormFieldType,
      response_value: parseJsonValue<Json>(row.response_value, ""),
      display_order: Number(row.display_order ?? 0),
      created_at: String(row.created_at),
    })),
    files,
    deliverables: rawDeliverables.map((row) => ({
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
    })),
    quotations,
    payments: rawPayments.map(mapPaymentRecordRow),
    messages: rawMessages.map((row) => ({
      id: String(row.id),
      project_id: String(row.project_id),
      sender_id: String(row.sender_id),
      message_type: String(
        row.message_type
      ) as Database["public"]["Tables"]["project_messages"]["Row"]["message_type"],
      body: String(row.body),
      is_internal_note: toBool(row.is_internal_note),
      created_at: String(row.created_at),
    })),
    statusHistory,
    staffOptions,
  };
}

export async function getAdminOverviewMetrics(actor: AuthProfile): Promise<AdminOverviewData> {
  if (!(await isD1Configured())) {
    return {
      openEnquiriesCount: 0,
      activeProjectsCount: 0,
      pendingQuotesCount: 0,
      totalCustomersCount: 0,
      pipelineByCurrency: [],
      recentProjects: [],
      recentEnquiries: [],
      recentAuditLogs: [],
    };
  }

  const isFullAdmin = isAdminRole(actor.role);
  const [projects, enquiries, quotes, roles, profiles, rawAudits] = await Promise.all([
    getAdminProjects(actor),
    isFullAdmin
      ? queryAll<EnquiryRow>(`SELECT * FROM enquiries ORDER BY created_at DESC`)
      : Promise.resolve([] as EnquiryRow[]),
    queryAll<{ id: string; status: string; total_minor: number; currency: string }>(
      `SELECT id, status, total_minor, currency FROM quotations`
    ),
    queryAll<{ id: string; slug: string }>(`SELECT id, slug FROM roles`),
    isFullAdmin
      ? queryAll<{ id: string; role_id: string }>(`SELECT id, role_id FROM profiles`)
      : Promise.resolve([]),
    isFullAdmin
      ? queryAll<Record<string, unknown>>(
          `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 8`
        )
      : Promise.resolve([]),
  ]);

  const customerRoleId = roles.find((r) => r.slug === "customer")?.id;
  const totalCustomersCount = customerRoleId
    ? profiles.filter((p) => p.role_id === customerRoleId).length
    : 0;

  const openEnquiriesCount = enquiries.filter(
    (e) => e.status === "new" || e.status === "contacted"
  ).length;
  const activeProjectsCount = projects.filter(
    (p) => !["completed", "cancelled"].includes(p.status)
  ).length;
  const pendingQuotesCount = quotes.filter(
    (q) => q.status === "sent" || q.status === "viewed"
  ).length;

  const pipelineMap = new Map<string, number>();
  for (const q of quotes) {
    if (["sent", "viewed", "accepted"].includes(q.status)) {
      pipelineMap.set(q.currency, (pipelineMap.get(q.currency) ?? 0) + Number(q.total_minor));
    }
  }

  return {
    openEnquiriesCount,
    activeProjectsCount,
    pendingQuotesCount,
    totalCustomersCount,
    pipelineByCurrency: Array.from(pipelineMap.entries()).map(([currency, totalMinor]) => ({
      currency,
      totalMinor,
    })),
    recentProjects: projects.slice(0, 5),
    recentEnquiries: enquiries.slice(0, 5),
    recentAuditLogs: rawAudits.map(mapAuditLogRow),
  };
}

export async function getAdminCustomers(): Promise<AdminCustomerRecord[]> {
  if (!(await isD1Configured())) return [];

  const [roles, rawProfiles, projects] = await Promise.all([
    queryAll<{ id: string; slug: string }>(`SELECT id, slug FROM roles`),
    queryAll<Record<string, unknown>>(`SELECT * FROM profiles ORDER BY created_at DESC`),
    queryAll<{ customer_id: string }>(`SELECT customer_id FROM project_requests`),
  ]);

  const customerRoleId = roles.find((r) => r.slug === "customer")?.id;
  if (!customerRoleId) return [];

  const countMap = new Map<string, number>();
  for (const p of projects) {
    countMap.set(p.customer_id, (countMap.get(p.customer_id) ?? 0) + 1);
  }

  return rawProfiles
    .map(mapProfileRow)
    .filter((p) => p.role_id === customerRoleId)
    .map((p) => ({
      ...p,
      projectCount: countMap.get(p.id) ?? 0,
    }));
}

export async function getAdminEnquiriesData(): Promise<{
  enquiries: AdminEnquiryWithLink[];
  staffOptions: Array<{ id: string; fullName: string; roleSlug: UserRole }>;
  services: AdminEnquiryServiceOption[];
}> {
  if (!(await isD1Configured())) return { enquiries: [], staffOptions: [], services: [] };

  const [enquiries, staffOptions, services, convertedProjects] = await Promise.all([
    queryAll<EnquiryRow>(`SELECT * FROM enquiries ORDER BY created_at DESC`),
    getStaffAssigneeOptions(),
    queryAll<AdminEnquiryServiceOption>(
      `SELECT id, title, slug FROM services WHERE is_published = 1 AND deleted_at IS NULL ORDER BY display_order ASC`
    ),
    queryAll<{ id: string; project_code: string }>(`SELECT id, project_code FROM project_requests`),
  ]);

  const codeMap = new Map(convertedProjects.map((p) => [p.id, p.project_code]));
  return {
    enquiries: enquiries.map((enq) => ({
      ...enq,
      convertedProjectCode: enq.converted_project_id
        ? (codeMap.get(enq.converted_project_id) ?? null)
        : null,
    })),
    staffOptions,
    services,
  };
}

export async function getAdminQuotationsData(): Promise<{
  quotations: AdminQuotationItemRecord[];
  projects: AdminProjectListItem[];
  payments: AdminPaymentRecord[];
}> {
  if (!(await isD1Configured())) return { quotations: [], projects: [], payments: [] };

  const [quotes, items, rawProjects, profiles, rawPayments] = await Promise.all([
    queryAll<QuotationRow>(`SELECT * FROM quotations ORDER BY created_at DESC`),
    queryAll<QuotationItemRow>(`SELECT * FROM quotation_items ORDER BY display_order ASC`),
    queryAll<Record<string, unknown>>(`SELECT * FROM project_requests ORDER BY created_at DESC`),
    queryAll<{ id: string; full_name: string; email: string }>(
      `SELECT id, full_name, email FROM profiles`
    ),
    queryAll<Record<string, unknown>>(`SELECT * FROM payment_records ORDER BY created_at DESC`),
  ]);

  const mappedProjects = rawProjects.map(mapProjectRequestRow);
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const projectMap = new Map(mappedProjects.map((p) => [p.id, p]));
  const quoteMap = new Map(quotes.map((q) => [q.id, q]));
  const itemsByQuote = new Map<string, QuotationItemRow[]>();

  for (const item of items) {
    const arr = itemsByQuote.get(item.quotation_id) ?? [];
    arr.push(item);
    itemsByQuote.set(item.quotation_id, arr);
  }

  const quotations: AdminQuotationItemRecord[] = quotes.map((q) => {
    const proj = projectMap.get(q.project_id);
    const cust = proj ? profileMap.get(proj.customer_id) : undefined;
    return {
      ...q,
      projectCode: proj?.project_code ?? "N/A",
      projectTitle: proj?.title ?? "Project",
      customerName: cust?.full_name ?? "Customer",
      items: itemsByQuote.get(q.id) ?? [],
    };
  });

  const projects: AdminProjectListItem[] = mappedProjects.map((p) => {
    const cust = profileMap.get(p.customer_id);
    return {
      ...p,
      serviceTitle: "",
      customerName: cust?.full_name ?? "Customer",
      customerEmail: cust?.email ?? "",
      assigneeName: null,
    };
  });

  const payments: AdminPaymentRecord[] = rawPayments.map((row) => {
    const mapped = mapPaymentRecordRow(row);
    const proj = projectMap.get(mapped.project_id);
    const cust = profileMap.get(mapped.customer_id);
    const quote = mapped.quotation_id ? quoteMap.get(mapped.quotation_id) : undefined;
    return {
      ...mapped,
      projectCode: proj?.project_code ?? "N/A",
      projectTitle: proj?.title ?? "Project",
      customerName: cust?.full_name ?? "Customer",
      customerEmail: cust?.email ?? "",
      quoteNumber: quote?.quote_number ?? null,
    };
  });

  return { quotations, projects, payments };
}

export async function getAdminTeamAndRolesData() {
  if (!(await isD1Configured())) {
    return {
      teamMembers: [] as TeamMemberRow[],
      users: [] as AdminUserWithRole[],
      roles: [] as RoleRow[],
      permissions: [] as PermissionRow[],
      rolePermissions: [] as Array<{ role_id: string; permission_id: string }>,
    };
  }

  const [rawTeam, rawProfiles, rawRoles, permissions, rolePermissions] = await Promise.all([
    queryAll<Record<string, unknown>>(`SELECT * FROM team_members ORDER BY display_order ASC`),
    queryAll<Record<string, unknown>>(`SELECT * FROM profiles ORDER BY created_at DESC`),
    queryAll<Record<string, unknown>>(`SELECT * FROM roles ORDER BY name ASC`),
    queryAll<PermissionRow>(`SELECT * FROM permissions ORDER BY module ASC`),
    queryAll<{ role_id: string; permission_id: string }>(
      `SELECT role_id, permission_id FROM role_permissions`
    ),
  ]);

  const roles = rawRoles.map(mapRoleRow);
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const users: AdminUserWithRole[] = rawProfiles.map(mapProfileRow).map((p) => {
    const role = roleMap.get(p.role_id);
    return {
      ...p,
      roleSlug: (role?.slug ?? "customer") as UserRole,
      roleName: role?.name ?? "Customer",
    };
  });

  return {
    teamMembers: rawTeam.map(mapTeamMemberRow),
    users,
    roles,
    permissions,
    rolePermissions,
  };
}

export async function getAdminAnalyticsData() {
  if (!(await isD1Configured())) {
    return {
      projectsByStatus: [] as Array<{ status: string; count: number }>,
      enquiriesByStatus: [] as Array<{ status: string; count: number }>,
      quotationsByStatus: [] as Array<{ status: string; count: number }>,
      totalsByCurrency: [] as Array<{
        currency: string;
        quotedMinor: number;
        acceptedMinor: number;
      }>,
      topServices: [] as Array<{ title: string; count: number }>,
    };
  }

  const [projects, enquiries, quotes, services] = await Promise.all([
    queryAll<{ status: string; service_id: string }>(
      `SELECT status, service_id FROM project_requests`
    ),
    queryAll<{ status: string }>(`SELECT status FROM enquiries`),
    queryAll<{ status: string; total_minor: number; currency: string }>(
      `SELECT status, total_minor, currency FROM quotations`
    ),
    queryAll<{ id: string; title: string }>(`SELECT id, title FROM services`),
  ]);

  const countBy = <T extends string>(items: T[]) => {
    const map = new Map<string, number>();
    for (const k of items) map.set(k, (map.get(k) ?? 0) + 1);
    return Array.from(map.entries()).map(([status, count]) => ({ status, count }));
  };

  const svcMap = new Map(services.map((s) => [s.id, s.title]));
  const svcCounts = new Map<string, number>();
  for (const p of projects) {
    const title = svcMap.get(p.service_id) ?? "Other";
    svcCounts.set(title, (svcCounts.get(title) ?? 0) + 1);
  }

  const currencyMap = new Map<string, { quotedMinor: number; acceptedMinor: number }>();
  for (const q of quotes) {
    if (q.status === "draft") continue;
    const entry = currencyMap.get(q.currency) ?? { quotedMinor: 0, acceptedMinor: 0 };
    entry.quotedMinor += Number(q.total_minor);
    if (q.status === "accepted") entry.acceptedMinor += Number(q.total_minor);
    currencyMap.set(q.currency, entry);
  }

  return {
    projectsByStatus: countBy(projects.map((p) => p.status)),
    enquiriesByStatus: countBy(enquiries.map((e) => e.status)),
    quotationsByStatus: countBy(quotes.map((q) => q.status)),
    totalsByCurrency: Array.from(currencyMap.entries()).map(([currency, v]) => ({
      currency,
      ...v,
    })),
    topServices: Array.from(svcCounts.entries())
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function getAdminAuditLogs(limit = 100): Promise<AuditLogRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?1`,
    [limit]
  );
  return rows.map(mapAuditLogRow);
}

export async function getAdminPlatformSettings(): Promise<PlatformSettingRow[]> {
  if (!(await isD1Configured())) return [];
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM platform_settings ORDER BY key ASC`
  );
  return rows.map(mapPlatformSettingRow);
}
