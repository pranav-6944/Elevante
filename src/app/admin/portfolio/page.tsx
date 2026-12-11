import { PortfolioManagerClient } from "@/components/admin/PortfolioManagerClient";
import { requirePermissionOrRedirect } from "@/lib/auth/guards";
import { getAdminPortfolioClientSources } from "@/lib/services/admin.service";
import {
  getAdminMediaAssets,
  getAdminPortfolioProjects,
  getAdminServices,
  getAdminTestimonials,
} from "@/lib/services/catalog.service";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Portfolio & Testimonials | ELEVANTE Admin",
};

export default async function AdminPortfolioPage() {
  await requirePermissionOrRedirect("portfolio.manage", { nextPath: "/admin/portfolio" });
  const [portfolio, testimonials, services, mediaAssets, clientSources] = await Promise.all([
    getAdminPortfolioProjects(),
    getAdminTestimonials(),
    getAdminServices(),
    getAdminMediaAssets(),
    getAdminPortfolioClientSources(),
  ]);

  return (
    <PortfolioManagerClient
      portfolio={portfolio}
      testimonials={testimonials}
      services={services}
      mediaAssets={mediaAssets}
      clientSources={clientSources}
    />
  );
}
