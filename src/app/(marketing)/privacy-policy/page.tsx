import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getPublicEnv } from "@/config/env";
import { PRIVACY_SECTIONS } from "@/lib/content/public-defaults";
import { LEGAL_POLICY_META } from "@/lib/security/compliance";
import { buildBreadcrumbJsonLd, buildMetadata, serializeJsonLd } from "@/lib/seo/metadata";
import { SectionHeader } from "@/components/marketing/SectionHeader";

export const metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "How ELEVANTE complies with India DPDP Act 2023, IT Rules 2021, GDPR, and international data protection standards.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(NEXT_PUBLIC_SITE_URL, [
    { name: "Home", path: "/" },
    { name: "Privacy Policy", path: "/privacy-policy" },
  ]);

  return (
    <article className="mx-auto max-w-3xl space-y-10 px-6 py-14 sm:py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <SectionHeader
        eyebrow="Legal & Data Protection"
        title="Privacy Policy"
        description={`Effective Date: ${LEGAL_POLICY_META.effectiveDate} (Version ${LEGAL_POLICY_META.version}) — ${LEGAL_POLICY_META.entityName}`}
      />

      <div className="bg-muted/35 flex flex-col gap-2 rounded-2xl border p-5 text-xs leading-relaxed sm:text-sm">
        <p className="text-foreground flex items-center gap-2 font-semibold">
          <ShieldCheck className="text-brand-green size-4 shrink-0" aria-hidden="true" />
          <span>India DPDP Act 2023, IT Rules 2021, EU/UK GDPR &amp; CCPA/CPRA Aligned</span>
        </p>
        <p className="text-muted-foreground">
          Grievance &amp; Privacy Desk:{" "}
          <a
            href={`mailto:${LEGAL_POLICY_META.grievanceEmail}`}
            className="text-foreground font-medium underline"
          >
            {LEGAL_POLICY_META.grievanceEmail}
          </a>{" "}
          ({LEGAL_POLICY_META.jurisdiction}) &bull; Ack {LEGAL_POLICY_META.grievanceAckWindow}{" "}
          &bull; Resolution {LEGAL_POLICY_META.grievanceResolutionWindow}. See also our{" "}
          <Link href="/terms" className="text-foreground font-medium underline">
            Terms &amp; Acceptable Use Policy
          </Link>
          .
        </p>
      </div>

      <div className="space-y-6">
        {PRIVACY_SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="bg-card space-y-2 rounded-2xl border p-6"
          >
            <h2 className="text-foreground text-lg font-semibold">{section.title}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">{section.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
