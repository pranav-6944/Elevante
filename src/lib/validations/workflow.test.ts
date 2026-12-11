import assert from "node:assert/strict";
import test from "node:test";
import { validateDynamicBriefSubmission } from "./dynamic-form.ts";
import { calculateQuotationTotals } from "./admin.ts";
import { canUserAccessProject, canUserDownloadFile, validateAttachmentMeta } from "./projects.ts";
import { buildPaymentReceiptHtml } from "../payments/receipt.ts";
import {
  adminVerifyPaymentSchema,
  buildDeliverableStoragePath,
  canClientReviewDelivery,
  canClientSubmitProjectReview,
  canCustomerRespondToQuotation,
  clientDeliveryReviewSchema,
  clientTestimonialSubmitSchema,
  customerQuotationResponseSchema,
  getNextProjectStatusAfterMessage,
  MAX_DELIVERABLE_BYTES,
  upiUtrSubmissionSchema,
  validateDeliverableFileMeta,
  validateMessageAuthorization,
} from "./workflow.ts";

test("14-step project lifecycle enforces state, permission, internal-note, and deliverable boundaries", () => {
  // Steps 1-5: service intake snapshot + attachment validation
  const brief = validateDynamicBriefSubmission(
    [
      {
        id: "f-1",
        fieldKey: "target_platform",
        label: "Target Platform",
        fieldType: "select",
        placeholder: null,
        helpText: null,
        options: [{ label: "Web App", value: "web" }],
        validationRules: {},
        isRequired: true,
        displayOrder: 1,
        isActive: true,
      },
    ],
    { target_platform: "web" }
  );
  assert.equal(brief.ok, true);
  assert.equal(
    validateAttachmentMeta({ name: "wireframe.pdf", type: "application/pdf", size: 2048 }).ok,
    true
  );

  // Step 7: Admin clarification request moves submitted -> clarification_needed; customer reply restores under_review
  const adminClarify = validateMessageAuthorization({
    actorId: "admin-1",
    actorRole: "admin",
    customerId: "cust-1",
    projectStatus: "under_review",
    messageType: "clarification_request",
    isInternalNote: false,
  });
  assert.equal(adminClarify.ok, true);
  assert.equal(
    getNextProjectStatusAfterMessage({
      currentStatus: "under_review",
      messageType: "clarification_request",
      isInternalNote: false,
      actorRole: "admin",
    }),
    "clarification_needed"
  );

  const custReply = validateMessageAuthorization({
    actorId: "cust-1",
    actorRole: "customer",
    customerId: "cust-1",
    projectStatus: "clarification_needed",
    messageType: "clarification_response",
    isInternalNote: false,
  });
  assert.equal(custReply.ok, true);
  assert.equal(
    getNextProjectStatusAfterMessage({
      currentStatus: "clarification_needed",
      messageType: "clarification_response",
      isInternalNote: false,
      actorRole: "customer",
    }),
    "under_review"
  );

  // Customer cannot inject internal notes or impersonate admin clarification requests
  assert.equal(
    validateMessageAuthorization({
      actorId: "cust-1",
      actorRole: "customer",
      customerId: "cust-1",
      projectStatus: "under_review",
      messageType: "message",
      isInternalNote: true,
    }).ok,
    false
  );
  assert.equal(
    validateMessageAuthorization({
      actorId: "cust-1",
      actorRole: "customer",
      customerId: "cust-1",
      projectStatus: "under_review",
      messageType: "clarification_request",
      isInternalNote: false,
    }).ok,
    false
  );

  // Admin internal notes must not shift customer-visible project status
  assert.equal(
    getNextProjectStatusAfterMessage({
      currentStatus: "under_review",
      messageType: "clarification_request",
      isInternalNote: true,
      actorRole: "admin",
    }),
    null
  );

  // Steps 8-9: Quotation totals + customer accept/revision checks
  const quoteTotals = calculateQuotationTotals(
    [
      {
        title: "Full Build",
        description: "",
        quantity: 1,
        unitPriceMinor: 500000,
        displayOrder: 0,
      },
    ],
    0,
    90000
  );
  assert.equal(quoteTotals.ok, true);
  assert.equal(canCustomerRespondToQuotation("draft").ok, false);
  assert.equal(canCustomerRespondToQuotation("accepted").ok, false);
  assert.equal(canCustomerRespondToQuotation("sent").ok, true);

  assert.equal(
    customerQuotationResponseSchema.safeParse({
      quotationId: "11111111-1111-4111-8111-111111111111",
      decision: "revision_requested",
      note: "No",
    }).success,
    false
  );
  assert.equal(
    customerQuotationResponseSchema.safeParse({
      quotationId: "11111111-1111-4111-8111-111111111111",
      decision: "accepted",
      note: "Approved to proceed.",
    }).success,
    true
  );

  // Steps 12-14: Deliverable validation & visibility gating
  const validZip = validateDeliverableFileMeta({
    name: "Release Bundle v1.zip",
    type: "application/zip",
    size: 1024 * 1024,
  });
  assert.equal(validZip.ok, true);
  if (validZip.ok) {
    assert.equal(
      buildDeliverableStoragePath("proj-1", validZip.safeName, "uuid-1"),
      "proj-1/uuid-1-release-bundle-v1.zip"
    );
  }

  assert.equal(
    validateDeliverableFileMeta({
      name: "readme.txt",
      type: "text/plain",
      size: 100,
    }).ok,
    false
  );
  assert.equal(
    validateDeliverableFileMeta({
      name: "oversize.zip",
      type: "application/zip",
      size: MAX_DELIVERABLE_BYTES + 1,
    }).ok,
    false
  );
  assert.equal(
    validateDeliverableFileMeta({
      name: "r2-release.zip",
      type: "application/zip",
      size: MAX_DELIVERABLE_BYTES + 1,
      maxBytes: 90 * 1024 * 1024,
    }).ok,
    true
  );

  // Hidden deliverable cannot be downloaded by customer until admin enables isCustomerAccessible
  assert.equal(
    canUserDownloadFile({
      actorId: "cust-1",
      actorRole: "customer",
      customerId: "cust-1",
      kind: "deliverable",
      isCustomerAccessible: false,
    }),
    false
  );
  assert.equal(
    canUserDownloadFile({
      actorId: "cust-1",
      actorRole: "customer",
      customerId: "cust-1",
      kind: "deliverable",
      isCustomerAccessible: true,
    }),
    true
  );
  assert.equal(
    canUserAccessProject({
      actorId: "cust-2",
      actorRole: "customer",
      customerId: "cust-1",
    }),
    false
  );
});

test("UPI UTR submission, admin verification, and receipt HTML escaping validate trust boundaries", () => {
  const validUtr = upiUtrSubmissionSchema.safeParse({
    projectId: "11111111-1111-4111-8111-111111111111",
    quotationId: "22222222-2222-4222-8222-222222222222",
    milestone: "advance_50",
    utrReference: " 4123 4567 abcd ",
    payerUpiApp: "Google Pay",
    note: "Paid advance",
  });
  assert.equal(validUtr.success, true);
  if (validUtr.success) {
    assert.equal(validUtr.data.utrReference, "41234567ABCD");
  }

  assert.equal(
    upiUtrSubmissionSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      quotationId: "22222222-2222-4222-8222-222222222222",
      milestone: "advance_50",
      utrReference: "123",
    }).success,
    false
  );

  // Rejecting UTR must explain reason
  assert.equal(
    adminVerifyPaymentSchema.safeParse({
      paymentId: "33333333-3333-4333-8333-333333333333",
      decision: "failed",
      note: "no",
    }).success,
    false
  );
  assert.equal(
    adminVerifyPaymentSchema.safeParse({
      paymentId: "33333333-3333-4333-8333-333333333333",
      decision: "paid",
      note: "",
    }).success,
    true
  );

  const html = buildPaymentReceiptHtml({
    receiptNumber: "RCP-1001",
    projectCode: "ELV-1001",
    projectTitle: "<script>alert(1)</script> App",
    quoteNumber: "QT-1001",
    milestoneLabel: "Advance Payment (50%)",
    customerName: "Aarav",
    customerEmail: "aarav@example.com",
    customerCompany: "Acme",
    utrReference: "412345678901",
    payerUpiApp: "PhonePe",
    amountMinor: 1250000,
    currency: "INR",
    totalQuotationMinor: 2500000,
    paidAt: "2026-11-29T06:00:00Z",
    agencyEmail: "elevante529@gmail.com",
    siteUrl: "https://elevantes.com",
  });
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.equal(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), true);
  assert.equal(html.includes("RCP-1001"), true);
});

test("Client delivery approval, revision limit tracker, and completed review gating enforce rules", () => {
  assert.equal(
    canClientReviewDelivery({
      status: "in_progress",
      decision: "approved",
      revisionsUsed: 0,
      revisionsIncluded: 2,
    }).ok,
    false
  );

  assert.equal(
    canClientReviewDelivery({
      status: "review_ready",
      decision: "revision_requested",
      revisionsUsed: 2,
      revisionsIncluded: 2,
    }).ok,
    false
  );

  assert.equal(
    canClientReviewDelivery({
      status: "review_ready",
      decision: "revision_requested",
      revisionsUsed: 1,
      revisionsIncluded: 2,
    }).ok,
    true
  );

  assert.equal(
    clientDeliveryReviewSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      decision: "revision_requested",
      note: "fix",
    }).success,
    false
  );

  assert.equal(canClientSubmitProjectReview("review_ready").ok, false);
  assert.equal(canClientSubmitProjectReview("completed").ok, true);

  assert.equal(
    clientTestimonialSubmitSchema.safeParse({
      projectId: "11111111-1111-4111-8111-111111111111",
      rating: 4.5,
      quote: "Structured milestones and reliable release workflow.",
    }).success,
    true
  );
});
