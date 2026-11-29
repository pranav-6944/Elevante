import { Suspense } from "react";
import { AGENCY_CONTACT } from "@/lib/content/public-defaults";
import { getEmailConfigStatus } from "@/lib/email/resend";
import { getTurnstileSiteKey } from "@/lib/security/turnstile";
import { buildMetadata } from "@/lib/seo/metadata";
import { VerifyEmailCard } from "@/components/auth/VerifyEmailCard";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Verify Email",
  description: "Verify your email address to activate your ELEVANTE account.",
  path: "/verify-email",
  noIndex: true,
});

export default async function VerifyEmailPage() {
  const [emailStatus, turnstileSiteKey] = await Promise.all([
    getEmailConfigStatus(),
    getTurnstileSiteKey(),
  ]);

  return (
    <Suspense fallback={<Skeleton className="h-80 w-full max-w-md rounded-2xl" />}>
      <VerifyEmailCard
        emailReady={emailStatus.readyForExternalRecipients}
        supportEmail={AGENCY_CONTACT.email}
        turnstileSiteKey={turnstileSiteKey}
      />
    </Suspense>
  );
}
