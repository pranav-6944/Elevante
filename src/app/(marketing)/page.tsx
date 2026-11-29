import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Layers3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BRAND } from "@/config/site";
import { getPublicEnv } from "@/config/env";
import {
  CAPABILITIES,
  PUBLIC_FAQS,
  TECHNOLOGY_STACK,
  WHY_CHOOSE_ELEVANTE,
  WORKFLOW_STAGES,
} from "@/lib/content/public-defaults";
import {
  buildMetadata,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  serializeJsonLd,
} from "@/lib/seo/metadata";
import {
  formatMoneyMinor,
  getPublishedFaqs,
  getPublishedPortfolioProjects,
  getPublishedServices,
  getPublishedSiteSection,
  getPublishedTestimonials,
} from "@/lib/services/catalog.service";
import { EmptyState } from "@/components/common/EmptyState";
import { ScrambleText } from "@/components/common/ScrambleText";
import { AboutElevanteSection } from "@/components/marketing/AboutElevanteSection";
import { CapabilitiesCarousel } from "@/components/marketing/CapabilitiesCarousel";
import { AgencyStandardsSection } from "@/components/marketing/AgencyStandardsSection";
import { HeroVisual } from "@/components/marketing/HeroVisual";
import { HomeFaqSection } from "@/components/marketing/HomeFaqSection";
import { Reveal } from "@/components/marketing/MotionWrapper";
import { ProcessWorkflowSection } from "@/components/marketing/ProcessWorkflowSection";
import { SectionHeader } from "@/components/marketing/SectionHeader";
import { WhyChooseElevanteSection } from "@/components/marketing/WhyChooseElevanteSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: `${BRAND.name} — Digital Solutions Agency`,
  description: BRAND.description,
  path: "/",
  absoluteTitle: true,
});

export default async function HomePage() {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const [
    heroSection,
    introSection,
    publishedServices,
    publishedPortfolio,
    publishedTestimonials,
    publishedFaqs,
  ] = await Promise.all([
    getPublishedSiteSection("home", "hero"),
    getPublishedSiteSection("home", "intro"),
    getPublishedServices(),
    getPublishedPortfolioProjects(),
    getPublishedTestimonials(),
    getPublishedFaqs(),
  ]);

  const featuredServices = publishedServices.filter((s) => s.isFeatured).slice(0, 3);
  const previewServices =
    featuredServices.length > 0 ? featuredServices : publishedServices.slice(0, 3);

  const featuredPortfolio = publishedPortfolio.filter((p) => p.isFeatured).slice(0, 3);
  const previewPortfolio =
    featuredPortfolio.length > 0 ? featuredPortfolio : publishedPortfolio.slice(0, 3);
  const previewTestimonials = publishedTestimonials.slice(0, 3);

  const previewFaqs =
    publishedFaqs.length > 0
      ? publishedFaqs.slice(0, 4).map((f) => ({
          id: f.id,
          category: "Workflow & Quotations" as const,
          question: f.question,
          answer: f.answer,
        }))
      : PUBLIC_FAQS.slice(0, 4);

  const organizationSchema = buildOrganizationJsonLd(NEXT_PUBLIC_SITE_URL);
  const webSiteSchema = buildWebSiteJsonLd(NEXT_PUBLIC_SITE_URL);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(webSiteSchema) }}
      />

      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b bg-[#f3f6f4] pt-5 pb-10 sm:pt-8 sm:pb-14 lg:py-20">
        {/* Atmospheric light-to-studio-teal backdrop blending left copy cleanly into right studio visual */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_24%,rgba(49,156,120,0.09),transparent_48%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block lg:bg-[linear-gradient(102deg,#f3f6f4_0%,#eff4f1_40%,#dce9e5_46%,#467375_52%,#16464a_58%,#0b1c26_76%,#081921_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-[-6%] hidden size-[680px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(49,156,120,0.22)_0%,rgba(18,59,63,0.2)_45%,transparent_72%)] blur-3xl lg:block"
        />

        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 sm:gap-6 sm:px-6 lg:grid lg:grid-cols-[1.02fr_1.06fr] lg:items-center lg:gap-8">
          <div className="contents lg:block lg:space-y-6">
            <div className="bg-card text-secondary hidden max-w-full items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-xs lg:inline-flex">
              <Sparkles className="text-brand-green size-3.5 shrink-0" aria-hidden="true" />
              <ScrambleText
                text="Digital Engineering, AI, Analytics & Brand Design"
                trigger="mount"
                durationMs={560}
                replayOnHover
              />
            </div>

            <h1 className="text-foreground order-2 text-center text-[1.95rem] leading-[1.12] font-bold tracking-tight sm:text-5xl lg:text-left lg:text-6xl">
              {heroSection?.title ? (
                heroSection.title
              ) : (
                <>
                  Digital solutions built for{" "}
                  <span className="text-[#188662] lg:bg-[image:var(--brand-gradient)] lg:bg-clip-text lg:text-transparent">
                    measurable
                  </span>{" "}
                  <span className="lg:bg-[image:var(--brand-gradient)] lg:bg-clip-text lg:text-transparent">
                    business elevation.
                  </span>
                </>
              )}
            </h1>

            <p className="text-muted-foreground order-3 mx-auto max-w-md text-center text-sm leading-relaxed sm:max-w-2xl sm:text-lg lg:mx-0 lg:text-left">
              {heroSection?.subtitle ||
                "ELEVANTE partners with growing businesses to build production websites, 3D web experiences, full-stack apps, data automation, AI workflows, and brand design."}
            </p>

            <div className="order-5 grid grid-cols-2 gap-3 pt-1 lg:flex lg:flex-wrap lg:items-center">
              <Button
                asChild
                size="lg"
                className="order-2 h-11 rounded-full bg-[#0c1d31] px-3 text-[13px] text-white shadow-[0_10px_24px_rgba(12,29,49,0.2)] hover:opacity-95 lg:order-1 lg:h-10 lg:w-auto lg:rounded-md lg:bg-[image:var(--brand-gradient)] lg:px-6 lg:text-sm lg:shadow-none"
              >
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-1.5 sm:gap-2"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1fa97a] text-white lg:hidden"
                  >
                    <ArrowUpRight className="size-3.5" />
                  </span>
                  <span>Start a Project</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="lg:bg-background lg:text-foreground lg:hover:bg-accent order-1 h-11 rounded-full border-2 border-[#17264F]/85 bg-white px-3 text-[13px] text-[#0f223d] shadow-xs hover:bg-slate-50 lg:order-2 lg:h-10 lg:w-auto lg:rounded-md lg:border lg:px-6 lg:text-sm lg:shadow-2xs"
              >
                <Link
                  href="/services"
                  aria-label="Explore Capabilities"
                  className="inline-flex items-center justify-center gap-1.5"
                >
                  <span className="lg:hidden">Capabilities</span>
                  <span aria-hidden="true" className="hidden lg:inline">
                    Explore Capabilities
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 lg:hidden" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="text-muted-foreground order-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-y border-slate-900/10 py-3 text-xs font-medium lg:justify-start lg:gap-x-6 lg:border-y-0 lg:py-0 lg:pt-2">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="text-brand-green size-4 shrink-0" aria-hidden="true" />
                <span>
                  Quotation-first <span className="hidden sm:inline">transparency</span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="text-secondary size-4 shrink-0" aria-hidden="true" />
                <span>
                  Security-first <span className="hidden lg:inline">full-stack </span>architecture
                </span>
              </span>
            </div>
          </div>

          <div className="order-1 lg:order-none">
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* 2. Agency Introduction */}
      <AboutElevanteSection title={introSection?.title} subtitle={introSection?.subtitle} />

      {/* 3. Services & Capabilities */}
      <section className="relative overflow-hidden border-y bg-gradient-to-b from-[#f3f7f5] via-[#eef5f2] to-[#f4f7f6] py-16 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_35%,rgba(49,156,120,0.08),transparent_45%),radial-gradient(circle_at_78%_70%,rgba(36,91,112,0.08),transparent_48%)]"
        />

        <div className="relative mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeader
              eyebrow="Capabilities"
              title="Comprehensive Digital Solutions"
              description="From high-converting websites and 3D experiences to Excel/CSV automation, AI systems, and executive brand collateral."
            />
            <Button asChild variant="outline" className="shrink-0 self-start sm:self-auto">
              <Link href="/services">View Service Catalog</Link>
            </Button>
          </div>

          {previewServices.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {previewServices.map((svc) => {
                const price = formatMoneyMinor(svc.startingPriceMinor, svc.currency);
                return (
                  <Card key={svc.id} className="bg-card flex flex-col justify-between">
                    <CardHeader className="space-y-2">
                      <Badge variant="outline" className="text-secondary w-fit text-[11px]">
                        {svc.categoryName}
                      </Badge>
                      <CardTitle className="text-xl">{svc.title}</CardTitle>
                      <CardDescription>{svc.shortDescription}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between border-t pt-4">
                      <span className="text-xs font-semibold">
                        {svc.pricingMode === "quote_only" || !price
                          ? "Custom Quote"
                          : `From ${price}`}
                      </span>
                      <Button asChild size="sm" variant="ghost">
                        <Link href={`/services/${svc.slug}`}>Explore</Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : null}
        </div>

        <Reveal className="relative mt-6 sm:mt-8">
          <CapabilitiesCarousel items={CAPABILITIES} />
        </Reveal>
      </section>

      {/* 4. Featured Portfolio Projects */}
      <section className="mx-auto max-w-6xl space-y-8 px-6 py-16 sm:py-20">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeader
            eyebrow="Portfolio"
            title="Featured Work & Case Studies"
            description="Selected production web, AI, analytics, and brand design engagements across industries."
          />
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/portfolio">Open Portfolio</Link>
          </Button>
        </div>
        {previewPortfolio.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-3">
            {previewPortfolio.map((item) => (
              <Card key={item.id} className="bg-card flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  {item.industry ? (
                    <Badge variant="outline" className="text-secondary w-fit text-[11px]">
                      {item.industry}
                    </Badge>
                  ) : null}
                  <CardTitle className="text-xl">{item.title}</CardTitle>
                  <CardDescription>{item.summary}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between border-t pt-4">
                  <span className="text-muted-foreground text-xs">
                    {item.techStack.slice(0, 2).join(" · ") || "Case Study"}
                  </span>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`/portfolio/${item.slug}`}>Read Case Study</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Private Walkthroughs & Live Architecture Demos"
            description="We only publish public case studies with direct client permission—never fabricated mockups. Contact us for relevant work samples matched to your project."
            action={
              <Button asChild className="bg-brand-gradient text-white hover:opacity-95">
                <Link href="/contact">Request Relevant Work Samples</Link>
              </Button>
            }
          />
        )}
      </section>

      {/* 5. Technologies & Stack */}
      <section className="bg-card/55 border-y py-14">
        <div className="mx-auto max-w-6xl space-y-6 px-6">
          <div className="text-secondary flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
            <Layers3 className="size-4" aria-hidden="true" />
            <span>Technologies &amp; Engineering Ecosystem</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {TECHNOLOGY_STACK.map((tech) => (
              <Badge
                key={tech}
                variant="outline"
                className="bg-card text-foreground rounded-lg px-3.5 py-2 text-xs font-medium shadow-2xs"
              >
                {tech}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      {/* 6. How ELEVANTE Works */}
      <ProcessWorkflowSection stages={WORKFLOW_STAGES} />

      {/* 7. Why Choose ELEVANTE */}
      <WhyChooseElevanteSection items={WHY_CHOOSE_ELEVANTE} />

      {/* 8. Studio Standards */}
      <section className="mx-auto max-w-6xl space-y-10 px-6 py-16 sm:py-20">
        <SectionHeader
          eyebrow="Studio Standards"
          title="Engineered for Accountability &amp; Scale"
          description="How ELEVANTE structures architecture, client transparency, verified UPI billing, and clean handoff on every engagement."
        />
        <Reveal>
          <AgencyStandardsSection />
        </Reveal>
      </section>

      {/* 9. Testimonials (rendered once verified client reviews exist) */}
      {previewTestimonials.length > 0 ? (
        <section className="bg-card/45 border-y py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-6">
            <SectionHeader
              eyebrow="Client Trust"
              title="Client Testimonials"
              description="Verified feedback from clients across completed web, AI, and brand engagements."
            />
            <div className="grid gap-5 md:grid-cols-3">
              {previewTestimonials.map((t) => (
                <Card key={t.id} className="bg-card">
                  <CardContent className="space-y-3 pt-6">
                    <p className="text-foreground text-sm leading-relaxed italic">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                    <div className="border-t pt-3 text-xs">
                      <p className="text-foreground font-semibold">{t.author_name}</p>
                      <p className="text-muted-foreground">
                        {[t.author_role, t.company].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 10. Frequently Asked Questions */}
      <HomeFaqSection items={previewFaqs} />

      {/* 11. Floating Pre-Footer Contact CTA Bridge */}
      <section className="relative z-20 mx-auto -mt-12 -mb-12 max-w-6xl px-4 sm:-mt-14 sm:-mb-14 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-r from-[#0b192d] via-[#10253a] to-[#0a2d33] px-6 py-6 text-white shadow-[0_22px_50px_rgba(8,21,29,0.45),0_0_28px_rgba(52,211,153,0.16)] sm:px-8 sm:py-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 right-12 size-44 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.2),transparent_68%)] blur-2xl"
          />
          <div className="relative z-10 flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/12 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span>Accepting New Projects</span>
              </div>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Ready to build something{" "}
                <span className="bg-gradient-to-r from-emerald-300 to-teal-200 bg-clip-text text-transparent">
                  measurable?
                </span>
              </h2>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-gradient-to-r from-[#22c58b] to-[#1e9c83] px-6 font-semibold text-white shadow-[0_8px_24px_rgba(34,197,139,0.3)] hover:opacity-95"
              >
                <Link href="/contact" className="inline-flex items-center justify-center gap-2">
                  <span>Start a Project</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full border-white/20 bg-white/[0.05] px-6 text-slate-200 hover:bg-white/10 hover:text-white"
              >
                <Link href="/services" className="inline-flex items-center justify-center">
                  View Service Catalog
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
