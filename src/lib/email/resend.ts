import "server-only";
import { Resend } from "resend";
import { getServerEnv } from "@/config/env";
import { getOptionalCloudflareEnv } from "@/lib/db/d1";
import { evaluateEmailConfig, type EmailConfigStatus } from "./status";
import {
  buildDeliverableReleasedEmail,
  buildEnquiryConvertedEmail,
  buildEnquiryNotificationEmail,
  buildPasswordResetEmail,
  buildProjectMessageEmail,
  buildProjectSubmittedEmail,
  buildQuotationResponseEmail,
  buildUpiSubmittedEmail,
  buildUpiVerifiedEmail,
  buildVerificationEmail,
  type EnquiryEmailPayload,
  type ProjectSubmittedEmailPayload,
} from "./templates";

async function resolveMailConfig() {
  const processEnv = getServerEnv();
  const cfEnv = await getOptionalCloudflareEnv();

  const apiKey = cfEnv?.RESEND_API_KEY?.trim() || processEnv.RESEND_API_KEY;
  const fromEmail = cfEnv?.RESEND_FROM_EMAIL?.trim() || processEnv.RESEND_FROM_EMAIL;
  const contactNotificationEmail =
    cfEnv?.CONTACT_NOTIFICATION_EMAIL?.trim() || processEnv.CONTACT_NOTIFICATION_EMAIL;

  return {
    apiKey,
    fromEmail,
    contactNotificationEmail,
  };
}

export async function getEmailConfigStatus(): Promise<EmailConfigStatus> {
  const { apiKey, fromEmail, contactNotificationEmail } = await resolveMailConfig();
  return evaluateEmailConfig({ apiKey, fromEmail, contactNotificationEmail });
}

export async function isResendConfigured(): Promise<boolean> {
  const status = await getEmailConfigStatus();
  return status.apiKeyConfigured && status.fromEmailConfigured;
}

export interface EmailSendOutcome {
  sent: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
  replyTo,
}: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}): Promise<EmailSendOutcome> {
  const { apiKey, fromEmail } = await resolveMailConfig();
  if (!apiKey || !fromEmail) {
    return { sent: false, skipped: true };
  }

  try {
    const client = new Resend(apiKey);
    const { data, error } = await client.emails.send({
      from: fromEmail,
      to,
      subject,
      html,
      ...(text ? { text } : {}),
      ...(replyTo ? { replyTo } : {}),
    });

    if (error) {
      console.error("Resend email delivery failed:", error.message);
      return { sent: false, error: error.message };
    }

    return { sent: true, id: data?.id };
  } catch (error) {
    console.error("Resend unexpected failure:", error);
    return {
      sent: false,
      error: error instanceof Error ? error.message : "Unknown email error",
    };
  }
}

export async function sendEnquiryNotificationEmail(
  payload: EnquiryEmailPayload
): Promise<EmailSendOutcome> {
  const { contactNotificationEmail } = await resolveMailConfig();
  if (!contactNotificationEmail) {
    return { sent: false, skipped: true };
  }

  const content = buildEnquiryNotificationEmail(payload);
  return sendEmail({
    to: contactNotificationEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
    replyTo: payload.email,
  });
}

export async function sendProjectSubmittedEmails(
  payload: ProjectSubmittedEmailPayload
): Promise<void> {
  const content = buildProjectSubmittedEmail(payload);
  const { contactNotificationEmail } = await resolveMailConfig();

  await sendEmail({
    to: payload.customerEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });

  if (contactNotificationEmail) {
    await sendEmail({
      to: contactNotificationEmail,
      subject: `[ELEVANTE Portal] New Project ${payload.projectCode} — ${payload.projectTitle}`,
      html: content.html,
      text: content.text,
      replyTo: payload.customerEmail,
    });
  }
}

export async function sendQuotationResponseEmail(params: {
  recipientEmail: string;
  projectCode: string;
  quoteNumber: string;
  projectTitle: string;
  decision: "accepted" | "revision_requested" | "declined";
  note?: string | null;
}) {
  const content = buildQuotationResponseEmail(params);
  await sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });

  const { contactNotificationEmail } = await resolveMailConfig();
  if (contactNotificationEmail && contactNotificationEmail !== params.recipientEmail) {
    await sendEmail({
      to: contactNotificationEmail,
      subject: content.subject,
      html: content.html,
      text: content.text,
      replyTo: params.recipientEmail,
    });
  }
}

export async function sendProjectMessageEmail(params: {
  recipientEmail: string;
  projectCode: string;
  projectTitle: string;
  senderName: string;
  messageType: string;
  body: string;
}) {
  const content = buildProjectMessageEmail(params);
  await sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendDeliverableReleasedEmail(params: {
  recipientEmail: string;
  projectCode: string;
  projectTitle: string;
  deliverableTitle: string;
  versionLabel: string;
}) {
  const content = buildDeliverableReleasedEmail(params);
  await sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendVerificationEmail(params: {
  recipientEmail: string;
  recipientName: string;
  verifyUrl: string;
}) {
  const content = buildVerificationEmail(params);
  return sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendPasswordResetEmail(params: {
  recipientEmail: string;
  recipientName: string;
  resetUrl: string;
}) {
  const content = buildPasswordResetEmail(params);
  return sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendUpiSubmittedEmail(params: {
  projectCode: string;
  projectTitle: string;
  customerName: string;
  customerEmail: string;
  milestoneLabel: string;
  utrReference: string;
  amountLabel: string;
  payerUpiApp: string;
}) {
  const { contactNotificationEmail } = await resolveMailConfig();
  if (!contactNotificationEmail) {
    return { sent: false, skipped: true };
  }
  const content = buildUpiSubmittedEmail(params);
  return sendEmail({
    to: contactNotificationEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
    replyTo: params.customerEmail,
  });
}

export async function sendUpiVerifiedEmail(params: {
  recipientEmail: string;
  recipientName: string;
  projectCode: string;
  projectTitle: string;
  milestoneLabel: string;
  amountLabel: string;
  utrReference: string;
  verified: boolean;
  receiptNumber?: string | null;
  note?: string | null;
}) {
  const content = buildUpiVerifiedEmail(params);
  return sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendEnquiryConvertedEmail(params: {
  recipientEmail: string;
  recipientName: string;
  projectCode: string;
  projectTitle: string;
  serviceTitle: string;
  setupUrl?: string | null;
  portalUrl: string;
}) {
  const content = buildEnquiryConvertedEmail(params);
  return sendEmail({
    to: params.recipientEmail,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}
