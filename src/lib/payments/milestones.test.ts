import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateHalfSplitMinor,
  resolveMilestoneSchedule,
  type ProjectPaymentRecord,
} from "./milestones.ts";

function makePayment(
  overrides: Partial<ProjectPaymentRecord> & {
    milestone?: "advance_50" | "final_50";
    rejectionReason?: string | null;
  }
): ProjectPaymentRecord {
  const milestone = overrides.milestone ?? "advance_50";
  return {
    id: overrides.id ?? "pay-1",
    project_id: overrides.project_id ?? "proj-1",
    quotation_id: overrides.quotation_id ?? "qt-1",
    customer_id: overrides.customer_id ?? "cust-1",
    provider: "upi",
    provider_payment_id: overrides.provider_payment_id ?? "412345678901",
    amount_minor: overrides.amount_minor ?? 1250000,
    currency: "INR",
    status: overrides.status ?? "pending",
    metadata: {
      milestone,
      milestoneLabel: milestone === "advance_50" ? "Advance" : "Final",
      receiptNumber: overrides.status === "paid" ? "RCP-1001" : null,
      payerUpiApp: "PhonePe",
      customerNote: null,
      submittedAt: "2026-11-29T06:00:00Z",
      verifiedAt: null,
      verifiedBy: null,
      verifiedByName: null,
      adminNote: null,
      rejectionReason: overrides.rejectionReason ?? null,
    },
    created_at: overrides.created_at ?? "2026-11-29T06:00:00Z",
    updated_at: overrides.updated_at ?? "2026-11-29T06:00:00Z",
  };
}

test("calculateHalfSplitMinor splits totals cleanly without losing odd paise", () => {
  assert.deepEqual(calculateHalfSplitMinor(2500000), {
    advanceMinor: 1250000,
    finalMinor: 1250000,
  });
  assert.deepEqual(calculateHalfSplitMinor(10001), {
    advanceMinor: 5001,
    finalMinor: 5000,
  });
  assert.deepEqual(calculateHalfSplitMinor(0), { advanceMinor: 0, finalMinor: 0 });
});

test("resolveMilestoneSchedule reveals UPI QR strictly per stage (50% advance -> completed -> 50% final)", () => {
  const quote = {
    id: "qt-1",
    quote_number: "QT-1001",
    total_minor: 2000000,
    currency: "INR",
  };

  // Before quotation is accepted: no QR shown
  const beforeAccept = resolveMilestoneSchedule({
    projectStatus: "quoted",
    acceptedQuotation: null,
    payments: [],
  });
  assert.equal(beforeAccept.advance.state, "locked");
  assert.equal(beforeAccept.advance.canShowQr, false);
  assert.equal(beforeAccept.final.canShowQr, false);

  // After quotation accepted: Stage 1 (50%) QR unlocks, Stage 2 stays locked
  const afterAccept = resolveMilestoneSchedule({
    projectStatus: "quote_accepted",
    acceptedQuotation: quote,
    payments: [],
  });
  assert.equal(afterAccept.advance.state, "due");
  assert.equal(afterAccept.advance.amountMinor, 1000000);
  assert.equal(afterAccept.advance.canShowQr, true);
  assert.equal(afterAccept.final.state, "locked");
  assert.equal(afterAccept.final.canShowQr, false);

  // While Stage 1 is pending verification: QR hides immediately
  const stage1Pending = resolveMilestoneSchedule({
    projectStatus: "quote_accepted",
    acceptedQuotation: quote,
    payments: [makePayment({ status: "pending", amount_minor: 1000000, milestone: "advance_50" })],
  });
  assert.equal(stage1Pending.advance.state, "pending_verification");
  assert.equal(stage1Pending.advance.canShowQr, false);
  assert.equal(stage1Pending.final.canShowQr, false);

  // If Stage 1 UTR is rejected: Stage 1 QR re-opens with rejection reason
  const stage1Rejected = resolveMilestoneSchedule({
    projectStatus: "quote_accepted",
    acceptedQuotation: quote,
    payments: [
      makePayment({
        status: "failed",
        amount_minor: 1000000,
        milestone: "advance_50",
        rejectionReason: "UTR not found in statement.",
      }),
    ],
  });
  assert.equal(stage1Rejected.advance.state, "due");
  assert.equal(stage1Rejected.advance.canShowQr, true);
  assert.equal(
    stage1Rejected.advance.lastRejectedPayment?.metadata.rejectionReason,
    "UTR not found in statement."
  );

  // Stage 1 paid while project still in_progress: Stage 2 remains locked until review_ready/completed
  const advancePaidInProgress = resolveMilestoneSchedule({
    projectStatus: "in_progress",
    acceptedQuotation: quote,
    payments: [makePayment({ status: "paid", amount_minor: 1000000, milestone: "advance_50" })],
  });
  assert.equal(advancePaidInProgress.advance.state, "paid");
  assert.equal(advancePaidInProgress.final.state, "locked");
  assert.equal(advancePaidInProgress.final.canShowQr, false);
  assert.equal(advancePaidInProgress.paidMinor, 1000000);
  assert.equal(advancePaidInProgress.remainingMinor, 1000000);

  // Project marked review_ready -> Stage 2 QR unlocks for remaining 50%
  const finalDue = resolveMilestoneSchedule({
    projectStatus: "review_ready",
    acceptedQuotation: quote,
    payments: [makePayment({ status: "paid", amount_minor: 1000000, milestone: "advance_50" })],
  });
  assert.equal(finalDue.final.state, "due");
  assert.equal(finalDue.final.amountMinor, 1000000);
  assert.equal(finalDue.final.canShowQr, true);

  // Both paid -> 100% settled, no QR visible
  const bothPaid = resolveMilestoneSchedule({
    projectStatus: "completed",
    acceptedQuotation: quote,
    payments: [
      makePayment({ id: "pay-1", status: "paid", amount_minor: 1000000, milestone: "advance_50" }),
      makePayment({ id: "pay-2", status: "paid", amount_minor: 1000000, milestone: "final_50" }),
    ],
  });
  assert.equal(bothPaid.allSettled, true);
  assert.equal(bothPaid.remainingMinor, 0);
  assert.equal(bothPaid.advance.canShowQr, false);
  assert.equal(bothPaid.final.canShowQr, false);
});
