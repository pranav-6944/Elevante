import { AGENCY_CONTACT } from "@/lib/content/public-defaults";
import { getEmailConfigStatus } from "@/lib/email/resend";
import { buildMetadata } from "@/lib/seo/metadata";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Forgot Password",
  description: "Request a password recovery link for your ELEVANTE account.",
  path: "/forgot-password",
  noIndex: true,
});

export default async function ForgotPasswordPage() {
  const emailStatus = await getEmailConfigStatus();
  return (
    <ForgotPasswordForm
      emailReady={emailStatus.readyForExternalRecipients}
      supportEmail={AGENCY_CONTACT.email}
    />
  );
}
