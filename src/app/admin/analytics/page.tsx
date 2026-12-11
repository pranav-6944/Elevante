import { AnalyticsDashboardClient } from "@/components/admin/AnalyticsDashboardClient";
import { requirePermissionOrRedirect } from "@/lib/auth/guards";
import { getAdminAnalyticsDataset } from "@/lib/services/admin.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Analytics | ELEVANTE Admin",
};

export default async function AdminAnalyticsPage() {
  await requirePermissionOrRedirect("analytics.read", { nextPath: "/admin/analytics" });
  const dataset = await getAdminAnalyticsDataset();

  return <AnalyticsDashboardClient dataset={dataset} />;
}
