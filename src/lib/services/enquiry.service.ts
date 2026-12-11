import "server-only";
import { execRun, isD1Configured } from "@/lib/db/d1";
import { sendEnquiryNotificationEmail } from "@/lib/email/resend";
import { assessProhibitedContentRisk } from "@/lib/security/compliance";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { verifyTurnstileRequest } from "@/lib/security/turnstile";
import { AppError } from "@/lib/utils/errors";
import { contactEnquirySchema } from "@/lib/validations/enquiry";

export async function submitPublicEnquiry({
  rawBody,
  clientIp,
}: {
  rawBody: unknown;
  clientIp: string;
}): Promise<{ enquiryId: string }> {
  const parsed = contactEnquirySchema.safeParse(rawBody);
  if (!parsed.success) {
    throw parsed.error;
  }

  const turnstileCheck = await verifyTurnstileRequest({
    token: parsed.data.turnstileToken,
    expectedAction: "contact",
    remoteIp: clientIp,
  });
  if (!turnstileCheck.ok) {
    throw new AppError("FORBIDDEN", turnstileCheck.message, 403);
  }

  if (!(await isD1Configured())) {
    throw new AppError(
      "CONFIGURATION_ERROR",
      "Your enquiry was validated successfully, but the Cloudflare D1 database binding is not active in this environment yet. Please email us directly.",
      503
    );
  }

  await enforceRateLimit({
    key: `contact_enquiry:${clientIp}`,
    maxRequests: 5,
    windowSeconds: 900,
  });

  const riskVerdict = assessProhibitedContentRisk([
    parsed.data.subject,
    parsed.data.serviceInterest,
    parsed.data.message,
  ]);
  if (!riskVerdict.ok) {
    throw new AppError("FORBIDDEN", riskVerdict.message, 403);
  }

  const enquiryId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await execRun(
    `INSERT INTO enquiries (
       id, name, email, phone, company, service_interest, subject, message, status, created_at, updated_at
     ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'new', ?9, ?9)`,
    [
      enquiryId,
      parsed.data.name,
      parsed.data.email,
      parsed.data.phone || null,
      parsed.data.company || null,
      parsed.data.serviceInterest || null,
      parsed.data.subject,
      parsed.data.message,
      nowIso,
    ]
  );

  // Non-blocking notification email: DB record is already persisted.
  await sendEnquiryNotificationEmail({
    enquiryId,
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    company: parsed.data.company,
    serviceInterest: parsed.data.serviceInterest,
    subject: parsed.data.subject,
    message: parsed.data.message,
  });

  return { enquiryId };
}
