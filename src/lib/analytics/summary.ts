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

