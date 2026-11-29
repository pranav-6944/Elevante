import type { MetadataRoute } from "next";
import { getPublicEnv } from "@/config/env";
import {
  getPublishedPortfolioProjects,
  getPublishedServices,
} from "@/lib/services/catalog.service";

export const dynamic = "force-dynamic";

const STATIC_PUBLIC_ROUTES = [
  { path: "/", changeFrequency: "weekly" as const, priority: 1.0 },
  { path: "/about", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/services", changeFrequency: "weekly" as const, priority: 0.9 },
  { path: "/portfolio", changeFrequency: "weekly" as const, priority: 0.8 },
  { path: "/faq", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/contact", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/privacy-policy", changeFrequency: "yearly" as const, priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly" as const, priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const [services, portfolio] = await Promise.all([
    getPublishedServices(),
    getPublishedPortfolioProjects(),
  ]);
  const staticLastMod = new Date("2026-11-29T00:00:00.000Z");

  const staticEntries: MetadataRoute.Sitemap = STATIC_PUBLIC_ROUTES.map((route) => ({
    url: new URL(route.path, NEXT_PUBLIC_SITE_URL).toString(),
    lastModified: staticLastMod,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const serviceEntries: MetadataRoute.Sitemap = services.map((svc) => ({
    url: new URL(`/services/${svc.slug}`, NEXT_PUBLIC_SITE_URL).toString(),
    lastModified: svc.updatedAt ? new Date(svc.updatedAt) : staticLastMod,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const portfolioEntries: MetadataRoute.Sitemap = portfolio.map((item) => ({
    url: new URL(`/portfolio/${item.slug}`, NEXT_PUBLIC_SITE_URL).toString(),
    lastModified: item.updatedAt ? new Date(item.updatedAt) : staticLastMod,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  return [...staticEntries, ...serviceEntries, ...portfolioEntries];
}
