export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface EnquiryEmailPayload {
  enquiryId: string;
  name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  serviceInterest?: string | null;
  subject: string;
  message: string;
}

export function buildEnquiryNotificationEmail(payload: EnquiryEmailPayload) {
  const safeName = escapeHtml(payload.name);
  const safeEmail = escapeHtml(payload.email);
  const safePhone = payload.phone ? escapeHtml(payload.phone) : "Not provided";
  const safeCompany = payload.company ? escapeHtml(payload.company) : "Not provided";
  const safeService = payload.serviceInterest ? escapeHtml(payload.serviceInterest) : "General";
  const safeSubject = escapeHtml(payload.subject);
  const safeMessage = escapeHtml(payload.message).replaceAll("\n", "<br />");

  return {
    subject: `[ELEVANTE Enquiry] ${payload.subject}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">New Website Enquiry</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">ID: ${escapeHtml(payload.enquiryId)}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          <p><strong>Phone:</strong> ${safePhone}</p>
          <p><strong>Company:</strong> ${safeCompany}</p>
          <p><strong>Service Interest:</strong> ${safeService}</p>
          <p><strong>Subject:</strong> ${safeSubject}</p>
          <hr style="border:none;border-top:1px solid #eaece6;margin:16px 0;" />
          <p><strong>Message:</strong></p>
          <p style="line-height:1.6;color:#24344d;">${safeMessage}</p>
        </div>
      </div>
    `.trim(),
    text: [
      `New Website Enquiry (${payload.enquiryId})`,
      `Name: ${payload.name}`,
      `Email: ${payload.email}`,
      `Phone: ${payload.phone || "Not provided"}`,
      `Company: ${payload.company || "Not provided"}`,
      `Service Interest: ${payload.serviceInterest || "General"}`,
      `Subject: ${payload.subject}`,
      "",
      payload.message,
    ].join("\n"),
  };
}

export interface ProjectSubmittedEmailPayload {
  projectCode: string;
  projectTitle: string;
  serviceTitle: string;
  customerName: string;
  customerEmail: string;
}

export function buildProjectSubmittedEmail(payload: ProjectSubmittedEmailPayload) {
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeService = escapeHtml(payload.serviceTitle);
  const safeName = escapeHtml(payload.customerName);

  return {
    subject: `[ELEVANTE] Project Request Received — ${payload.projectCode}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">Project Request Submitted</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">Reference Code: ${safeCode}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p>Hi ${safeName},</p>
          <p style="line-height:1.6;">We have received your project request <strong>${safeTitle}</strong> under <strong>${safeService}</strong>.</p>
          <p style="line-height:1.6;">Our team will review your brief and reference attachments, and update your portal status or issue a structured quotation.</p>
        </div>
      </div>
    `.trim(),
    text: [
      `ELEVANTE Project Request Received (${payload.projectCode})`,
      `Customer: ${payload.customerName} (${payload.customerEmail})`,
      `Service: ${payload.serviceTitle}`,
      `Project: ${payload.projectTitle}`,
    ].join("\n"),
  };
}

export function buildQuotationResponseEmail(payload: {
  projectCode: string;
  quoteNumber: string;
  projectTitle: string;
  decision: "accepted" | "revision_requested" | "declined";
  note?: string | null;
}) {
  const safeCode = escapeHtml(payload.projectCode);
  const safeQuote = escapeHtml(payload.quoteNumber);
  const safeTitle = escapeHtml(payload.projectTitle);
  const label =
    payload.decision === "accepted"
      ? "Accepted"
      : payload.decision === "revision_requested"
        ? "Revision Requested"
        : "Declined";
  const safeNote = payload.note ? escapeHtml(payload.note) : "None";

  return {
    subject: `[ELEVANTE] Quotation ${safeQuote} ${label} — ${safeCode}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">Quotation ${label}</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeQuote} · ${safeCode}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p><strong>Project:</strong> ${safeTitle}</p>
          <p><strong>Customer Decision:</strong> ${label}</p>
          <p><strong>Note:</strong> ${safeNote}</p>
        </div>
      </div>
    `.trim(),
    text: `Quotation ${payload.quoteNumber} (${payload.projectCode}) ${label}\nProject: ${payload.projectTitle}\nNote: ${payload.note || "None"}`,
  };
}

export function buildProjectMessageEmail(payload: {
  projectCode: string;
  projectTitle: string;
  senderName: string;
  messageType: string;
  body: string;
}) {
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeSender = escapeHtml(payload.senderName);
  const safeBody = escapeHtml(payload.body).replaceAll("\n", "<br />");

  return {
    subject: `[ELEVANTE] New Project Update — ${payload.projectCode}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">New Project Message</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeCode} — ${safeTitle}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p><strong>From:</strong> ${safeSender}</p>
          <p style="line-height:1.6;">${safeBody}</p>
        </div>
      </div>
    `.trim(),
    text: `Project ${payload.projectCode} (${payload.projectTitle})\nFrom: ${payload.senderName}\n\n${payload.body}`,
  };
}

export function buildDeliverableReleasedEmail(payload: {
  projectCode: string;
  projectTitle: string;
  deliverableTitle: string;
  versionLabel: string;
}) {
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeDel = escapeHtml(payload.deliverableTitle);
  const safeVer = escapeHtml(payload.versionLabel);

  return {
    subject: `[ELEVANTE] Deliverable Ready (${payload.versionLabel}) — ${payload.projectCode}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">New Deliverable Released</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeCode} · ${safeTitle}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p><strong>${safeDel}</strong> (${safeVer}) is now available for download inside your ELEVANTE Client Portal.</p>
        </div>
      </div>
    `.trim(),
    text: `Deliverable Released: ${payload.deliverableTitle} (${payload.versionLabel}) for ${payload.projectCode}`,
  };
}

export function buildVerificationEmail(payload: { recipientName: string; verifyUrl: string }) {
  const safeName = escapeHtml(payload.recipientName);
  const safeUrl = escapeHtml(payload.verifyUrl);

  return {
    subject: "[ELEVANTE] Confirm Your Email Address",
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">Verify Your ELEVANTE Account</h1>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p>Hi ${safeName},</p>
          <p style="line-height:1.6;">Confirm your email address to activate your ELEVANTE Client Portal access.</p>
          <p style="margin:24px 0;">
            <a href="${safeUrl}" style="background:#319C78;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Verify Email Address</a>
          </p>
          <p style="font-size:12px;color:#52617a;">If you did not create this account, you can safely ignore this message. Link expires in 24 hours.</p>
        </div>
      </div>
    `.trim(),
    text: `Hi ${payload.recipientName},\n\nVerify your ELEVANTE account: ${payload.verifyUrl}\n`,
  };
}

export function buildPasswordResetEmail(payload: { recipientName: string; resetUrl: string }) {
  const safeName = escapeHtml(payload.recipientName);
  const safeUrl = escapeHtml(payload.resetUrl);

  return {
    subject: "[ELEVANTE] Password Recovery Request",
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">Reset Your Password</h1>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p>Hi ${safeName},</p>
          <p style="line-height:1.6;">Use the secure link below to choose a new password for your ELEVANTE account.</p>
          <p style="margin:24px 0;">
            <a href="${safeUrl}" style="background:#17264F;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">Choose New Password</a>
          </p>
          <p style="font-size:12px;color:#52617a;">If you did not request a reset, ignore this email. Link expires in 1 hour.</p>
        </div>
      </div>
    `.trim(),
    text: `Hi ${payload.recipientName},\n\nReset your ELEVANTE password: ${payload.resetUrl}\n`,
  };
}

export function buildUpiSubmittedEmail(payload: {
  projectCode: string;
  projectTitle: string;
  customerName: string;
  customerEmail: string;
  milestoneLabel: string;
  utrReference: string;
  amountLabel: string;
  payerUpiApp: string;
}) {
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeName = escapeHtml(payload.customerName);
  const safeEmail = escapeHtml(payload.customerEmail);
  const safeMilestone = escapeHtml(payload.milestoneLabel);
  const safeUtr = escapeHtml(payload.utrReference);
  const safeAmount = escapeHtml(payload.amountLabel);
  const safeApp = escapeHtml(payload.payerUpiApp);

  return {
    subject: `[ELEVANTE Payment] UPI UTR Submitted — ${payload.projectCode} (${payload.amountLabel})`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">New UPI UTR Pending Verification</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeCode} — ${safeTitle}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p><strong>Client:</strong> ${safeName} (${safeEmail})</p>
          <p><strong>Milestone:</strong> ${safeMilestone}</p>
          <p><strong>Amount:</strong> ${safeAmount}</p>
          <p><strong>UTR / Reference:</strong> <code>${safeUtr}</code> (${safeApp})</p>
          <p style="font-size:13px;color:#52617a;">Review in Admin → Quotations or Project Detail to verify and issue the official receipt.</p>
        </div>
      </div>
    `.trim(),
    text: `UPI UTR submitted for ${payload.projectCode} (${payload.amountLabel}) by ${payload.customerName}: UTR ${payload.utrReference} via ${payload.payerUpiApp}`,
  };
}

export function buildUpiVerifiedEmail(payload: {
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
  const safeName = escapeHtml(payload.recipientName);
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeMilestone = escapeHtml(payload.milestoneLabel);
  const safeAmount = escapeHtml(payload.amountLabel);
  const safeUtr = escapeHtml(payload.utrReference);
  const safeReceipt = payload.receiptNumber ? escapeHtml(payload.receiptNumber) : null;
  const safeNote = payload.note ? escapeHtml(payload.note) : null;

  return {
    subject: payload.verified
      ? `[ELEVANTE] Payment Receipt ${payload.receiptNumber ?? ""} Confirmed — ${payload.projectCode}`.trim()
      : `[ELEVANTE] Action Needed: UPI Reference Update (${payload.projectCode})`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">${payload.verified ? "UPI Payment Verified" : "UPI Reference Needs Attention"}</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeCode} · ${safeTitle}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p>Hi ${safeName},</p>
          ${
            payload.verified
              ? `<p style="line-height:1.6;">Your UPI payment of <strong>${safeAmount}</strong> for <strong>${safeMilestone}</strong> (UTR <code>${safeUtr}</code>) has been verified.</p>
                 ${safeReceipt ? `<p><strong>Receipt Number:</strong> ${safeReceipt}</p>` : ""}
                 <p style="font-size:13px;color:#52617a;">You can download your official payment receipt anytime inside the ELEVANTE Client Portal.</p>`
              : `<p style="line-height:1.6;">We could not match UTR <code>${safeUtr}</code> for <strong>${safeMilestone}</strong> (${safeAmount}). Please check and resubmit inside your Client Portal.</p>
                 ${safeNote ? `<p><strong>Reason:</strong> ${safeNote}</p>` : ""}`
          }
        </div>
      </div>
    `.trim(),
    text: payload.verified
      ? `Hi ${payload.recipientName}, your UPI payment (${payload.amountLabel}, UTR ${payload.utrReference}) for ${payload.projectCode} is verified. Receipt: ${payload.receiptNumber ?? "Ready in portal"}.`
      : `Hi ${payload.recipientName}, please recheck UTR ${payload.utrReference} for ${payload.projectCode}: ${payload.note ?? ""}`,
  };
}

export function buildEnquiryConvertedEmail(payload: {
  recipientName: string;
  projectCode: string;
  projectTitle: string;
  serviceTitle: string;
  setupUrl?: string | null;
  portalUrl: string;
}) {
  const safeName = escapeHtml(payload.recipientName);
  const safeCode = escapeHtml(payload.projectCode);
  const safeTitle = escapeHtml(payload.projectTitle);
  const safeService = escapeHtml(payload.serviceTitle);
  const ctaUrl = escapeHtml(payload.setupUrl || payload.portalUrl);

  return {
    subject: `[ELEVANTE] Your Enquiry Is Now Project ${payload.projectCode}`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#17264F;">
        <div style="background:linear-gradient(100deg,#17264F 0%,#245B70 52%,#319C78 100%);padding:20px 24px;border-radius:12px 12px 0 0;color:#ffffff;">
          <h1 style="margin:0;font-size:18px;">Project Workspace Ready</h1>
          <p style="margin:4px 0 0;font-size:12px;opacity:0.9;">${safeCode} · ${safeService}</p>
        </div>
        <div style="border:1px solid #d8ddd6;border-top:none;padding:24px;border-radius:0 0 12px 12px;background:#ffffff;">
          <p>Hi ${safeName},</p>
          <p style="line-height:1.6;">We have reviewed your enquiry and created project workspace <strong>${safeCode} — ${safeTitle}</strong> inside the ELEVANTE Client Portal.</p>
          <p style="margin:24px 0;">
            <a href="${ctaUrl}" style="background:#319C78;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">${payload.setupUrl ? "Set Password & Access Project" : "Open Project Workspace"}</a>
          </p>
          <p style="font-size:12px;color:#52617a;">${payload.setupUrl ? "Choose your password once via the secure link above (valid 7 days) to track progress, quotations, payments, and deliverables." : "Sign in to your portal to track status, review your quotation, and communicate directly with our team."}</p>
        </div>
      </div>
    `.trim(),
    text: `Hi ${payload.recipientName}, your enquiry is now project ${payload.projectCode} (${payload.projectTitle}). Access it here: ${payload.setupUrl || payload.portalUrl}`,
  };
}
