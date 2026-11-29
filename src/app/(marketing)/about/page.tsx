import Link from "next/link";
import { ArrowRight, Target, Shield, Cpu, Layers3 } from "lucide-react";
import { BRAND } from "@/config/site";
import { getPublicEnv } from "@/config/env";
import { AGENCY_CONTACT, TECHNOLOGY_STACK } from "@/lib/content/public-defaults";
import { buildBreadcrumbJsonLd, buildMetadata, serializeJsonLd } from "@/lib/seo/metadata";
import { AgencyStandardsSection } from "@/components/marketing/AgencyStandardsSection";
import { SectionHeader } from "@/components/marketing/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildMetadata({
  title: "About Us",
  description:
    "Learn about ELEVANTE, our engineering-first agency standards, architecture principles, and transparent digital delivery workflow.",
  path: "/about",
});

const PRINCIPLES = [
  {
    icon: Target,
    title: "Outcome-Driven Scope",
    description:
      "Every engagement starts with clear requirements, realistic timelines, and an itemized quotation aligned to your business goals.",
  },
  {
    icon: Shield,
    title: "Security & Reliability",
    description:
      "Server-side validation, role-based access control, and private client storage are engineered into our platforms from day one.",
  },
  {
    icon: Cpu,
    title: "Modern Full-Stack Craft",
    description:
      "We pair maintainable TypeScript web engineering with data automation, applied AI, and polished visual design systems.",
  },
];

export default function AboutPage() {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const aboutJsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: `About ${BRAND.name}`,
    url: new URL("/about", NEXT_PUBLIC_SITE_URL).toString(),
    mainEntity: {
      "@type": "Organization",
      name: BRAND.name,
      url: NEXT_PUBLIC_SITE_URL,
      email: AGENCY_CONTACT.email,
      description: BRAND.description,
    },
  };
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(NEXT_PUBLIC_SITE_URL, [
    { name: "Home", path: "/" },
    { name: "About", path: "/about" },
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(aboutJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <section className="space-y-6">
        <SectionHeader
          eyebrow="About ELEVANTE"
          title="Built to turn complex digital ideas into reliable business platforms."
          description="ELEVANTE bridges full-stack software engineering, data automation, AI integration, and strategic brand design inside one accountable studio workflow."
        />
        <div className="flex flex-wrap gap-3">
          <Button asChild className="bg-brand-gradient text-white hover:opacity-95">
            <Link href="/contact" className="inline-flex items-center gap-2">
              <span>Work With Us</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/services">Explore Services</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {PRINCIPLES.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="bg-card">
              <CardHeader className="space-y-2">
                <div className="bg-accent text-primary flex size-10 items-center justify-center rounded-xl">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <CardTitle className="text-lg">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="space-y-8">
        <SectionHeader
          eyebrow="Studio Standards"
          title="Engineered for Accountability, Security & Clear Handoff"
          description="How ELEVANTE scopes, isolates data, settles milestones via UPI, and delivers maintainable production systems."
        />
        <AgencyStandardsSection />
      </section>

      <section className="bg-card/65 space-y-6 rounded-3xl border p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="text-secondary flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
              <Layers3 className="size-4" aria-hidden="true" />
              <span>Core Technology Stack</span>
            </div>
            <h2 className="text-foreground text-2xl font-bold tracking-tight">
              Built on Proven Modern Infrastructure
            </h2>
          </div>
          <Button asChild variant="outline">
            <Link href="/portfolio">View Case Studies</Link>
          </Button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {TECHNOLOGY_STACK.map((tech) => (
            <Badge
              key={tech}
              variant="outline"
              className="bg-background text-foreground rounded-lg px-3.5 py-2 text-xs font-medium"
            >
              {tech}
            </Badge>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <SectionHeader
          eyebrow="Billing & Settlements"
          title="50% / 50% Milestone UPI Payments Inside Your Portal"
          description="Transparent quotation-first engagement with zero upfront risk—Cash on Delivery is never required or offered."
        />
        <Card className="bg-card">
          <CardContent className="grid gap-4 p-6 sm:grid-cols-3 sm:p-8">
            <div className="bg-background rounded-xl border p-4">
              <p className="text-secondary font-mono text-xs font-semibold">
                01 · Free Scope Review
              </p>
              <p className="text-foreground mt-1 font-semibold">Written Quotation First</p>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                Contact us or submit your project brief with zero upfront fee. Work begins only
                after you review and accept a written quotation.
              </p>
            </div>
            <div className="bg-background rounded-xl border p-4">
              <p className="text-secondary font-mono text-xs font-semibold">02 · Project Kickoff</p>
              <p className="text-foreground mt-1 font-semibold">50% Advance via Portal UPI</p>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                Upon quotation acceptance, your personalized UPI QR code and payment details unlock
                exclusively inside your logged-in Client Portal.
              </p>
            </div>
            <div className="bg-background rounded-xl border p-4">
              <p className="text-secondary font-mono text-xs font-semibold">03 · Final Delivery</p>
              <p className="text-foreground mt-1 font-semibold">50% Balance &amp; Receipt</p>
              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                After completed deliverables are submitted for review, settle the remaining 50% via
                UPI and download official verified payment receipts anytime.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
