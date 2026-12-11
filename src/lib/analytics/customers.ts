export type CustomerSegment = "repeat_vip" | "active_client" | "prospect" | "inactive";

export interface CustomerLinkedProjectSummary {
  id: string;
  project_code: string;
  title: string;
  status: string;
  serviceTitle: string;
  submitted_at: string;
}

export interface EnrichedAdminCustomer {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  job_title: string | null;
  is_active: boolean;
  is_verified: boolean;
  last_seen_at: string | null;
  created_at: string;
  projectCount: number;
  activeProjectsCount: number;
  completedProjectsCount: number;
  enquiryCount: number;
  totalQuotedMinorInr: number;
  totalPaidMinorInr: number;
  totalPaidMinorUsd: number;
  segment: CustomerSegment;
  projects: CustomerLinkedProjectSummary[];
}

export type CustomerSegmentFilter =
  "all" | "repeat_vip" | "active_projects" | "prospect" | "deactivated";

export type CustomerSortKey = "spent_desc" | "projects_desc" | "recent_desc" | "name_asc";

export function classifyCustomerSegment({
  isActive,
  projectCount,
}: {
  isActive: boolean;
  projectCount: number;
}): CustomerSegment {
  if (!isActive) return "inactive";
  if (projectCount >= 2) return "repeat_vip";
  if (projectCount === 1) return "active_client";
  return "prospect";
}

export function summarizeAndFilterCustomers({
  customers,
  query,
  segmentFilter,
  sortBy,
}: {
  customers: EnrichedAdminCustomer[];
  query: string;
  segmentFilter: CustomerSegmentFilter;
  sortBy: CustomerSortKey;
}) {
  const q = query.trim().toLowerCase();

  const filtered = customers
    .filter((c) => {
      if (segmentFilter === "repeat_vip" && c.segment !== "repeat_vip") return false;
      if (segmentFilter === "active_projects" && c.activeProjectsCount === 0) return false;
      if (segmentFilter === "prospect" && c.projectCount > 0) return false;
      if (segmentFilter === "deactivated" && c.is_active) return false;

      if (!q) return true;
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.company_name ?? "").toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === "spent_desc") {
        return b.totalPaidMinorInr - a.totalPaidMinorInr || b.projectCount - a.projectCount;
      }
      if (sortBy === "projects_desc") {
        return b.projectCount - a.projectCount || b.totalPaidMinorInr - a.totalPaidMinorInr;
      }
      if (sortBy === "name_asc") {
        return a.full_name.localeCompare(b.full_name);
      }
      return b.created_at.localeCompare(a.created_at);
    });

  const analytics = {
    totalCustomers: customers.length,
    activeCustomers: customers.filter((c) => c.is_active).length,
    verifiedCustomers: customers.filter((c) => c.is_verified).length,
    repeatClients: customers.filter((c) => c.projectCount >= 2).length,
    withActiveProjects: customers.filter((c) => c.activeProjectsCount > 0).length,
    totalPaidInrMinor: customers.reduce((s, c) => s + c.totalPaidMinorInr, 0),
    totalPaidUsdMinor: customers.reduce((s, c) => s + c.totalPaidMinorUsd, 0),
    segmentCounts: [
      {
        label: "Repeat VIP (2+ Projects)",
        count: customers.filter((c) => c.segment === "repeat_vip").length,
      },
      {
        label: "Single-Project Client",
        count: customers.filter((c) => c.segment === "active_client").length,
      },
      {
        label: "Registered Prospect (0 Briefs)",
        count: customers.filter((c) => c.segment === "prospect").length,
      },
      {
        label: "Deactivated",
        count: customers.filter((c) => c.segment === "inactive").length,
      },
    ],
  };

  return { filtered, analytics };
}
