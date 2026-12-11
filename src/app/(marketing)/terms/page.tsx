import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getPublicEnv } from "@/config/env";
import { TERMS_SECTIONS } from "@/lib/content/public-defaults";
import { LEGAL_POLICY_META } from "@/lib/security/compliance";
import { buildBreadcrumbJsonLd, buildMetadata, serializeJsonLd } from "@/lib/seo/metadata";
import { SectionHeader } from "@/components/marketing/SectionHeader";

export const metadata = buildMetadata({
  title: "Terms, Acceptable Use & Compliance",
  description:
    "Binding Terms, Acceptable Use prohibitions, zero liability shield for unlawful user activity, and Indian/international compliance on ELEVANTE.",
  path: "/terms",
});

export default function TermsPage() {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(NEXT_PUBLIC_SITE_URL, [
    { name: "Home", path: "/" },
    { name: "Terms & Conditions", path: "/terms" },
  ]);

  return (
    <article className="mx-auto max-w-3xl space-y-10 px-6 py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <SectionHeader
        eyebrow="Legal & Acceptable Use"
        title="Terms, Acceptable Use &amp; Legal Compliance"
        description={`Effective Date: ${LEGAL_POLICY_META.effectiveDate} (Version ${LEGAL_POLICY_META.version}) — ${LEGAL_POLICY_META.entityName}`}
      />

      <div className="bg-muted/35 flex flex-col gap-2 rounded-2xl border p-5 text-xs leading-relaxed sm:text-sm">
        <p className="text-foreground flex items-center gap-2 font-semibold">
          <ShieldAlert className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>Strict Zero-Tolerance Policy Against Illegal Use &amp; User Indemnification</span>
        </p>
        <p className="text-muted-foreground">
          Operated from {LEGAL_POLICY_META.jurisdiction} in compliance with India&apos;s IT Act
          2000, IT Rules 2021, DPDP Act 2023, DMCA, and international cybercrime laws. Report abuse
          or takedowns:{" "}
          <a
            href={`mailto:${LEGAL_POLICY_META.grievanceEmail}`}
            className="text-foreground font-medium underline"
          >
            {LEGAL_POLICY_META.grievanceEmail}
          </a>{" "}
          &bull; Read our{" "}
          <Link href="/privacy-policy" className="text-foreground font-medium underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <div className="space-y-6">
        {TERMS_SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="bg-card scroll-mt-24 space-y-2 rounded-2xl border p-6"
          >
            <h2 className="text-foreground text-lg font-semibold">{section.title}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
