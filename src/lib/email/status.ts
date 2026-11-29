export interface EmailConfigStatus {
  apiKeyConfigured: boolean;
  fromEmailConfigured: boolean;
  usingSandboxSender: boolean;
  fromDomain: string | null;
  contactNotificationEmail: string | null;
  readyForExternalRecipients: boolean;
}

export function extractSenderDomain(fromEmail?: string | null): string | null {
  if (!fromEmail) return null;
  const trimmed = fromEmail.trim();
  if (!trimmed) return null;

  const angleMatch = /<([^<>]+)>/.exec(trimmed);
  const address = (angleMatch?.[1] ?? trimmed).trim();
  const atIndex = address.lastIndexOf("@");
  if (atIndex === -1 || atIndex === address.length - 1) return null;

  const domain = address
    .slice(atIndex + 1)
    .trim()
    .toLowerCase();
  return domain.length > 0 ? domain : null;
}

export function isSandboxResendSender(fromEmail?: string | null): boolean {
  const domain = extractSenderDomain(fromEmail);
  return domain === "resend.dev" || Boolean(domain?.endsWith(".resend.dev"));
}

export function evaluateEmailConfig({
  apiKey,
  fromEmail,
  contactNotificationEmail,
}: {
  apiKey?: string | null;
  fromEmail?: string | null;
  contactNotificationEmail?: string | null;
}): EmailConfigStatus {
  const apiKeyConfigured = Boolean(apiKey?.trim());
  const fromEmailConfigured = Boolean(fromEmail?.trim());
  const fromDomain = extractSenderDomain(fromEmail);
  const usingSandboxSender = isSandboxResendSender(fromEmail);

  return {
    apiKeyConfigured,
    fromEmailConfigured,
    usingSandboxSender,
    fromDomain,
    contactNotificationEmail: contactNotificationEmail?.trim() || null,
    readyForExternalRecipients: apiKeyConfigured && fromEmailConfigured && !usingSandboxSender,
  };
}
