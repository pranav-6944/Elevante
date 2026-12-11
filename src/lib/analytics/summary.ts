export interface AnalyticsStatusCount {
  status: string;
  count: number;
}

export interface CurrencyPipelineTotal {
  currency: string;
  quotedMinor: number;
  acceptedMinor: number;
}

export interface CurrencyPaymentTotal {
  currency: string;
  verifiedMinor: number;
  verifiedCount: number;
  pendingMinor: number;
  pendingCount: number;
}

export interface AdminFunnelSummary {
  totalEnquiries: number;
  convertedEnquiries: number;
  conversionRatePct: number;
  totalCustomers: number;
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
}

export interface AdminAnalyticsInput {
  projects: Array<{ status: string; service_id: string }>;
  enquiries: Array<{ status: string }>;
  quotes: Array<{ status: string; total_minor: number; currency: string }>;
  payments: Array<{ status: string; amount_minor: number; currency: string }>;
  services: Array<{ id: string; title: string }>;
  totalCustomers: number;
}

export interface AdminAnalyticsSummary {
  projectsByStatus: AnalyticsStatusCount[];
  enquiriesByStatus: AnalyticsStatusCount[];
  quotationsByStatus: AnalyticsStatusCount[];
  totalsByCurrency: CurrencyPipelineTotal[];
  paymentsByCurrency: CurrencyPaymentTotal[];
  topServices: Array<{ title: string; count: number }>;
  funnel: AdminFunnelSummary;
}

export type AnalyticsDatePreset = "7d" | "30d" | "90d" | "all" | "custom";

export interface AnalyticsFilters {
  datePreset: AnalyticsDatePreset;
  fromDate?: string;
  toDate?: string;
  serviceId: string;
  status: string;
  currency: "ALL" | "INR" | "USD";
}

export interface AnalyticsProjectRecord {
  id: string;
  project_code: string;
  title: string;
  service_id: string;
  serviceTitle: string;
  categoryName: string;
  customer_id: string;
  customerName: string;
  customerEmail: string;
  status: string;
  priority: string;
  budget_range: string | null;
  desired_deadline: string | null;
  revisions_included: number;
  revisions_used: number;
  submitted_at: string;
  completed_at: string | null;
}

export interface AnalyticsEnquiryRecord {
  id: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  service_interest: string | null;
  subject: string;
  status: string;
  converted_project_id: string | null;
  created_at: string;
}

export interface AnalyticsQuoteRecord {
  id: string;
  project_id: string;
  projectCode: string;
  customerName: string;
  quote_number: string;
  title: string;
  status: string;
  currency: string;
  total_minor: number;
  revision_limit: number;
  created_at: string;
}

export interface AnalyticsPaymentRecord {
  id: string;
  project_id: string;
  projectCode: string;
  customerName: string;
  status: string;
  currency: string;
  amount_minor: number;
  milestone: string;
  utr_reference: string | null;
  receipt_number: string | null;
  created_at: string;
}

export interface AnalyticsCustomerSummaryRow {
  id: string;
  full_name: string;
  email: string;
  company_name: string | null;
  is_active: boolean;
  is_verified: boolean;
  projectCount: number;
  totalSpentMinorInr: number;
  totalSpentMinorUsd: number;
  created_at: string;
  last_seen_at: string | null;
}

export interface AdminAnalyticsDataset {
  projects: AnalyticsProjectRecord[];
  enquiries: AnalyticsEnquiryRecord[];
  quotes: AnalyticsQuoteRecord[];
  payments: AnalyticsPaymentRecord[];
  services: Array<{ id: string; title: string; categoryName: string }>;
  customers: AnalyticsCustomerSummaryRow[];
}

export interface MonthlyAnalyticsPoint {
  monthKey: string;
  label: string;
  enquiries: number;
  projects: number;
  quotedMajor: number;
  verifiedPaidMajor: number;
}

export interface ServiceDemandPoint {
  serviceId: string;
  title: string;
  categoryName: string;
  count: number;
  completedCount: number;
  quotedMajor: number;
  verifiedPaidMajor: number;
}

export interface FunnelStepPoint {
  stage: string;
  count: number;
  pct: number;
}

export interface FilteredAnalyticsReport {
  filters: AnalyticsFilters;
  projectsByStatus: AnalyticsStatusCount[];
  enquiriesByStatus: AnalyticsStatusCount[];
  quotationsByStatus: AnalyticsStatusCount[];
  totalsByCurrency: CurrencyPipelineTotal[];
  paymentsByCurrency: CurrencyPaymentTotal[];
  topServices: Array<{ title: string; count: number }>;
  serviceBreakdown: ServiceDemandPoint[];
  monthlySeries: MonthlyAnalyticsPoint[];
  funnelSteps: FunnelStepPoint[];
  funnel: AdminFunnelSummary & {
    activeCustomers: number;
    repeatCustomers: number;
    completionRatePct: number;
    averageQuoteMinorInr: number;
    averageQuoteMinorUsd: number;
    verifiedPaymentsCount: number;
    pendingPaymentsCount: number;
  };
  filteredProjects: AnalyticsProjectRecord[];
  filteredEnquiries: AnalyticsEnquiryRecord[];
  filteredQuotes: AnalyticsQuoteRecord[];
  filteredPayments: AnalyticsPaymentRecord[];
  customers: AnalyticsCustomerSummaryRow[];
}

function countByStatus(values: string[]): AnalyticsStatusCount[] {
  const counts = new Map<string, number>();
  for (const status of values) {
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([status, count]) => ({ status, count }));
}

export function summarizeAdminAnalytics(input: AdminAnalyticsInput): AdminAnalyticsSummary {
  const serviceTitleMap = new Map(input.services.map((s) => [s.id, s.title]));
  const serviceCounts = new Map<string, number>();
  for (const project of input.projects) {
    const title = serviceTitleMap.get(project.service_id) ?? "Other";
    serviceCounts.set(title, (serviceCounts.get(title) ?? 0) + 1);
  }

  const quoteCurrencyMap = new Map<string, CurrencyPipelineTotal>();
  for (const quote of input.quotes) {
    if (quote.status === "draft") continue;
    const entry = quoteCurrencyMap.get(quote.currency) ?? {
      currency: quote.currency,
      quotedMinor: 0,
      acceptedMinor: 0,
    };
    entry.quotedMinor += Number(quote.total_minor || 0);
    if (quote.status === "accepted") {
      entry.acceptedMinor += Number(quote.total_minor || 0);
    }
    quoteCurrencyMap.set(quote.currency, entry);
  }

  const paymentCurrencyMap = new Map<string, CurrencyPaymentTotal>();
  for (const payment of input.payments) {
    const entry = paymentCurrencyMap.get(payment.currency) ?? {
      currency: payment.currency,
      verifiedMinor: 0,
      verifiedCount: 0,
      pendingMinor: 0,
      pendingCount: 0,
    };
    const amount = Number(payment.amount_minor || 0);
    if (payment.status === "paid") {
      entry.verifiedMinor += amount;
      entry.verifiedCount += 1;
    } else if (payment.status === "pending" || payment.status === "authorized") {
      entry.pendingMinor += amount;
      entry.pendingCount += 1;
    }
    paymentCurrencyMap.set(payment.currency, entry);
  }

  const totalEnquiries = input.enquiries.length;
  const convertedEnquiries = input.enquiries.filter((e) => e.status === "converted").length;
  const conversionRatePct =
    totalEnquiries > 0 ? Math.round((convertedEnquiries / totalEnquiries) * 100) : 0;

  const totalProjects = input.projects.length;
  const completedProjects = input.projects.filter((p) => p.status === "completed").length;
  const activeProjects = input.projects.filter(
    (p) => p.status !== "completed" && p.status !== "cancelled"
  ).length;

  return {
    projectsByStatus: countByStatus(input.projects.map((p) => p.status)),
    enquiriesByStatus: countByStatus(input.enquiries.map((e) => e.status)),
    quotationsByStatus: countByStatus(input.quotes.map((q) => q.status)),
    totalsByCurrency: Array.from(quoteCurrencyMap.values()),
    paymentsByCurrency: Array.from(paymentCurrencyMap.values()),
    topServices: Array.from(serviceCounts.entries())
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count),
    funnel: {
      totalEnquiries,
      convertedEnquiries,
      conversionRatePct,
      totalCustomers: input.totalCustomers,
      totalProjects,
      activeProjects,
      completedProjects,
    },
  };
}

function resolveDateBounds(filters: AnalyticsFilters, now: Date): { minMs: number; maxMs: number } {
  const maxMs =
    filters.datePreset === "custom" && filters.toDate
      ? Date.parse(`${filters.toDate}T23:59:59.999Z`)
      : now.getTime();
  if (filters.datePreset === "all") {
    return { minMs: 0, maxMs: Number.MAX_SAFE_INTEGER };
  }
  if (filters.datePreset === "custom") {
    const minMs = filters.fromDate ? Date.parse(`${filters.fromDate}T00:00:00.000Z`) : 0;
    return {
      minMs: Number.isFinite(minMs) ? minMs : 0,
      maxMs: Number.isFinite(maxMs) ? maxMs : now.getTime(),
    };
  }
  const days = filters.datePreset === "7d" ? 7 : filters.datePreset === "30d" ? 30 : 90;
  return { minMs: now.getTime() - days * 86_400_000, maxMs: now.getTime() };
}

function isWithinDateRange(isoDate: string, bounds: { minMs: number; maxMs: number }): boolean {
  const ms = Date.parse(isoDate);
  if (!Number.isFinite(ms)) return true;
  return ms >= bounds.minMs && ms <= bounds.maxMs;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  const names = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m} ${String(y).slice(-2)}`;
}

export function computeFilteredAnalytics(
  dataset: AdminAnalyticsDataset,
  filters: AnalyticsFilters,
  now: Date = new Date()
): FilteredAnalyticsReport {
  const bounds = resolveDateBounds(filters, now);

  const filteredProjects = dataset.projects.filter((p) => {
    if (!isWithinDateRange(p.submitted_at, bounds)) return false;
    if (filters.serviceId !== "all" && p.service_id !== filters.serviceId) return false;
    if (filters.status !== "all" && p.status !== filters.status) return false;
    return true;
  });

  const matchingProjectIds = new Set(filteredProjects.map((p) => p.id));
  const selectedServiceTitle =
    filters.serviceId !== "all"
      ? (dataset.services.find((s) => s.id === filters.serviceId)?.title ?? null)
      : null;

  const filteredEnquiries = dataset.enquiries.filter((e) => {
    if (!isWithinDateRange(e.created_at, bounds)) return false;
    if (selectedServiceTitle) {
      const interest = (e.service_interest ?? "").toLowerCase();
      if (
        !interest.includes(selectedServiceTitle.toLowerCase()) &&
        (!e.converted_project_id || !matchingProjectIds.has(e.converted_project_id))
      ) {
        return false;
      }
    }
    return true;
  });

  const filteredQuotes = dataset.quotes.filter((q) => {
    if (!isWithinDateRange(q.created_at, bounds)) return false;
    if (filters.currency !== "ALL" && q.currency !== filters.currency) return false;
    if (filters.serviceId !== "all" || filters.status !== "all") {
      if (!matchingProjectIds.has(q.project_id)) return false;
    }
    return true;
  });

  const filteredPayments = dataset.payments.filter((pay) => {
    if (!isWithinDateRange(pay.created_at, bounds)) return false;
    if (filters.currency !== "ALL" && pay.currency !== filters.currency) return false;
    if (filters.serviceId !== "all" || filters.status !== "all") {
      if (!matchingProjectIds.has(pay.project_id)) return false;
    }
    return true;
  });

  const base = summarizeAdminAnalytics({
    projects: filteredProjects,
    enquiries: filteredEnquiries,
    quotes: filteredQuotes,
    payments: filteredPayments,
    services: dataset.services,
    totalCustomers: dataset.customers.length,
  });

  const svcQuoteByProject = new Map<string, number>();
  for (const q of filteredQuotes) {
    if (q.status !== "draft") {
      svcQuoteByProject.set(
        q.project_id,
        (svcQuoteByProject.get(q.project_id) ?? 0) + Number(q.total_minor || 0)
      );
    }
  }
  const svcPaidByProject = new Map<string, number>();
  for (const p of filteredPayments) {
    if (p.status === "paid") {
      svcPaidByProject.set(
        p.project_id,
        (svcPaidByProject.get(p.project_id) ?? 0) + Number(p.amount_minor || 0)
      );
    }
  }

  const svcMap = new Map<string, ServiceDemandPoint>();
  for (const svc of dataset.services) {
    svcMap.set(svc.id, {
      serviceId: svc.id,
      title: svc.title,
      categoryName: svc.categoryName,
      count: 0,
      completedCount: 0,
      quotedMajor: 0,
      verifiedPaidMajor: 0,
    });
  }
  for (const proj of filteredProjects) {
    const item = svcMap.get(proj.service_id) ?? {
      serviceId: proj.service_id,
      title: proj.serviceTitle,
      categoryName: proj.categoryName,
      count: 0,
      completedCount: 0,
      quotedMajor: 0,
      verifiedPaidMajor: 0,
    };
    item.count += 1;
    if (proj.status === "completed") item.completedCount += 1;
    item.quotedMajor += Math.round((svcQuoteByProject.get(proj.id) ?? 0) / 100);
    item.verifiedPaidMajor += Math.round((svcPaidByProject.get(proj.id) ?? 0) / 100);
    svcMap.set(proj.service_id, item);
  }
  const serviceBreakdown = Array.from(svcMap.values())
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count || b.verifiedPaidMajor - a.verifiedPaidMajor);

  const monthBuckets = new Map<string, MonthlyAnalyticsPoint>();
  const ensureMonth = (iso: string): MonthlyAnalyticsPoint | null => {
    if (!iso || iso.length < 7) return null;
    const monthKey = iso.slice(0, 7);
    const existing = monthBuckets.get(monthKey);
    if (existing) return existing;
    const created: MonthlyAnalyticsPoint = {
      monthKey,
      label: formatMonthLabel(monthKey),
      enquiries: 0,
      projects: 0,
      quotedMajor: 0,
      verifiedPaidMajor: 0,
    };
    monthBuckets.set(monthKey, created);
    return created;
  };

  for (const e of filteredEnquiries) {
    const b = ensureMonth(e.created_at);
    if (b) b.enquiries += 1;
  }
  for (const p of filteredProjects) {
    const b = ensureMonth(p.submitted_at);
    if (b) b.projects += 1;
  }
  for (const q of filteredQuotes) {
    if (q.status === "draft") continue;
    const b = ensureMonth(q.created_at);
    if (b) b.quotedMajor += Math.round(Number(q.total_minor || 0) / 100);
  }
  for (const pay of filteredPayments) {
    if (pay.status !== "paid") continue;
    const b = ensureMonth(pay.created_at);
    if (b) b.verifiedPaidMajor += Math.round(Number(pay.amount_minor || 0) / 100);
  }
  const monthlySeries = Array.from(monthBuckets.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  const nonDraftQuotes = filteredQuotes.filter((q) => q.status !== "draft");
  const acceptedQuotes = filteredQuotes.filter((q) => q.status === "accepted");
  const paidProjectsCount = new Set(
    filteredPayments.filter((p) => p.status === "paid").map((p) => p.project_id)
  ).size;
  const funnelRaw: Array<{ stage: string; count: number }> = [
    { stage: "Enquiries Received", count: filteredEnquiries.length },
    { stage: "Project Briefs", count: filteredProjects.length },
    { stage: "Quotations Issued", count: nonDraftQuotes.length },
    { stage: "Quotes Accepted", count: acceptedQuotes.length },
    { stage: "Payments Verified", count: paidProjectsCount },
    { stage: "Completed Delivery", count: base.funnel.completedProjects },
  ];
  const topFunnelCount = Math.max(1, ...funnelRaw.map((f) => f.count));
  const funnelSteps: FunnelStepPoint[] = funnelRaw.map((f) => ({
    stage: f.stage,
    count: f.count,
    pct: Math.round((f.count / topFunnelCount) * 100),
  }));

  const inrQuotes = nonDraftQuotes.filter((q) => q.currency === "INR");
  const usdQuotes = nonDraftQuotes.filter((q) => q.currency === "USD");
  const averageQuoteMinorInr =
    inrQuotes.length > 0
      ? Math.round(inrQuotes.reduce((s, q) => s + q.total_minor, 0) / inrQuotes.length)
      : 0;
  const averageQuoteMinorUsd =
    usdQuotes.length > 0
      ? Math.round(usdQuotes.reduce((s, q) => s + q.total_minor, 0) / usdQuotes.length)
      : 0;

  return {
    filters,
    projectsByStatus: base.projectsByStatus,
    enquiriesByStatus: base.enquiriesByStatus,
    quotationsByStatus: base.quotationsByStatus,
    totalsByCurrency: base.totalsByCurrency,
    paymentsByCurrency: base.paymentsByCurrency,
    topServices: base.topServices,
    serviceBreakdown,
    monthlySeries,
    funnelSteps,
    funnel: {
      ...base.funnel,
      activeCustomers: dataset.customers.filter((c) => c.is_active).length,
      repeatCustomers: dataset.customers.filter((c) => c.projectCount >= 2).length,
      completionRatePct:
        filteredProjects.length > 0
          ? Math.round((base.funnel.completedProjects / filteredProjects.length) * 100)
          : 0,
      averageQuoteMinorInr,
      averageQuoteMinorUsd,
      verifiedPaymentsCount: filteredPayments.filter((p) => p.status === "paid").length,
      pendingPaymentsCount: filteredPayments.filter(
        (p) => p.status === "pending" || p.status === "authorized"
      ).length,
    },
    filteredProjects,
    filteredEnquiries,
    filteredQuotes,
    filteredPayments,
    customers: dataset.customers,
  };
}
