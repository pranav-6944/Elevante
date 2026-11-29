import type { Json, ProjectStatus } from "@/types/database";

export type PaymentMilestoneKey = "advance_50" | "final_50";
export type PaymentRecordStatus = "pending" | "authorized" | "paid" | "failed" | "refunded";
export type MilestoneUiState = "locked" | "due" | "pending_verification" | "paid";

export interface PaymentMetadata {
  milestone: PaymentMilestoneKey;
  milestoneLabel: string;
  receiptNumber: string | null;
  payerUpiApp: string | null;
  customerNote: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
  verifiedByName: string | null;
  adminNote: string | null;
  rejectionReason: string | null;
}

export interface ProjectPaymentRecord {
  id: string;
  project_id: string;
  quotation_id: string | null;
  customer_id: string;
  provider: string;
  provider_payment_id: string | null;
  amount_minor: number;
  currency: string;
  status: PaymentRecordStatus;
  metadata: PaymentMetadata;
  created_at: string;
  updated_at: string;
}

export interface MilestoneSlot {
  key: PaymentMilestoneKey;
  title: string;
  shortLabel: string;
  description: string;
  amountMinor: number;
  currency: string;
  state: MilestoneUiState;
  canShowQr: boolean;
  canSubmitUtr: boolean;
  activePayment: ProjectPaymentRecord | null;
  lastRejectedPayment: ProjectPaymentRecord | null;
}

export interface MilestonePaymentSchedule {
  hasAcceptedQuotation: boolean;
  quotationId: string | null;
  quoteNumber: string | null;
  totalMinor: number;
  currency: string;
  paidMinor: number;
  remainingMinor: number;
  allSettled: boolean;
  advance: MilestoneSlot;
  final: MilestoneSlot;
}

export function getMilestoneLabel(milestone: PaymentMilestoneKey): string {
  return milestone === "advance_50"
    ? "Advance Payment (50% — Project Kickoff)"
    : "Final Balance (50% — Project Completion)";
}

export function parsePaymentMetadata(raw: Json | string | null | undefined): PaymentMetadata {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    obj = raw as Record<string, unknown>;
  }

  const milestone: PaymentMilestoneKey = obj.milestone === "final_50" ? "final_50" : "advance_50";

  return {
    milestone,
    milestoneLabel:
      typeof obj.milestoneLabel === "string" && obj.milestoneLabel.trim()
        ? obj.milestoneLabel
        : getMilestoneLabel(milestone),
    receiptNumber:
      typeof obj.receiptNumber === "string" && obj.receiptNumber.trim() ? obj.receiptNumber : null,
    payerUpiApp:
      typeof obj.payerUpiApp === "string" && obj.payerUpiApp.trim() ? obj.payerUpiApp : null,
    customerNote:
      typeof obj.customerNote === "string" && obj.customerNote.trim() ? obj.customerNote : null,
    submittedAt:
      typeof obj.submittedAt === "string" && obj.submittedAt.trim() ? obj.submittedAt : null,
    verifiedAt: typeof obj.verifiedAt === "string" && obj.verifiedAt.trim() ? obj.verifiedAt : null,
    verifiedBy: typeof obj.verifiedBy === "string" && obj.verifiedBy.trim() ? obj.verifiedBy : null,
    verifiedByName:
      typeof obj.verifiedByName === "string" && obj.verifiedByName.trim()
        ? obj.verifiedByName
        : null,
    adminNote: typeof obj.adminNote === "string" && obj.adminNote.trim() ? obj.adminNote : null,
    rejectionReason:
      typeof obj.rejectionReason === "string" && obj.rejectionReason.trim()
        ? obj.rejectionReason
        : null,
  };
}

export function calculateHalfSplitMinor(totalMinor: number): {
  advanceMinor: number;
  finalMinor: number;
} {
  const safeTotal = Math.max(0, Math.round(totalMinor));
  const advanceMinor = Math.ceil(safeTotal / 2);
  const finalMinor = Math.max(0, safeTotal - advanceMinor);
  return { advanceMinor, finalMinor };
}

function pickMilestonePayments(
  payments: readonly ProjectPaymentRecord[],
  milestone: PaymentMilestoneKey,
  quotationId: string | null
): {
  activePayment: ProjectPaymentRecord | null;
  lastRejectedPayment: ProjectPaymentRecord | null;
} {
  const scoped = payments.filter((p) => {
    if (p.metadata.milestone !== milestone) return false;
    if (quotationId && p.quotation_id && p.quotation_id !== quotationId) return false;
    return true;
  });

  const paid = scoped.find((p) => p.status === "paid") ?? null;
  const pending = scoped.find((p) => p.status === "pending" || p.status === "authorized") ?? null;
  const rejected = scoped.find((p) => p.status === "failed") ?? null;

  return {
    activePayment: paid ?? pending ?? null,
    lastRejectedPayment: !paid && !pending ? rejected : null,
  };
}

function resolveSlot({
  key,
  title,
  shortLabel,
  description,
  amountMinor,
  currency,
  unlocked,
  payments,
  quotationId,
}: {
  key: PaymentMilestoneKey;
  title: string;
  shortLabel: string;
  description: string;
  amountMinor: number;
  currency: string;
  unlocked: boolean;
  payments: readonly ProjectPaymentRecord[];
  quotationId: string | null;
}): MilestoneSlot {
  const { activePayment, lastRejectedPayment } = pickMilestonePayments(payments, key, quotationId);

  let state: MilestoneUiState = "locked";
  if (activePayment?.status === "paid") {
    state = "paid";
  } else if (activePayment?.status === "pending" || activePayment?.status === "authorized") {
    state = "pending_verification";
  } else if (unlocked && amountMinor > 0) {
    state = "due";
  }

  return {
    key,
    title,
    shortLabel,
    description,
    amountMinor,
    currency,
    state,
    canShowQr: state === "due",
    canSubmitUtr: state === "due",
    activePayment,
    lastRejectedPayment,
  };
}

export function resolveMilestoneSchedule({
  projectStatus,
  acceptedQuotation,
  payments,
}: {
  projectStatus: ProjectStatus;
  acceptedQuotation: {
    id: string;
    quote_number: string;
    total_minor: number;
    currency: string;
  } | null;
  payments: readonly ProjectPaymentRecord[];
}): MilestonePaymentSchedule {
  const hasAcceptedQuotation = Boolean(acceptedQuotation && acceptedQuotation.total_minor > 0);
  const totalMinor = hasAcceptedQuotation ? acceptedQuotation!.total_minor : 0;
  const currency = acceptedQuotation?.currency || "INR";
  const quotationId = acceptedQuotation?.id ?? null;
  const { advanceMinor, finalMinor } = calculateHalfSplitMinor(totalMinor);

  const advance = resolveSlot({
    key: "advance_50",
    title: "1st Payment — 50% Advance",
    shortLabel: "50% Advance",
    description:
      "Unlocks right after you accept the written quotation so project execution can begin.",
    amountMinor: advanceMinor,
    currency,
    unlocked: hasAcceptedQuotation,
    payments,
    quotationId,
  });

  const isCompletedSubmitted = projectStatus === "review_ready" || projectStatus === "completed";
  const finalUnlocked = hasAcceptedQuotation && advance.state === "paid" && isCompletedSubmitted;

  const final = resolveSlot({
    key: "final_50",
    title: "2nd Payment — Remaining 50% Balance",
    shortLabel: "50% Final",
    description: isCompletedSubmitted
      ? "Completed work has been submitted for review. Settle the remaining 50% via UPI to unlock full final release and receipt."
      : "Unlocks automatically once ELEVANTE submits your completed project for review.",
    amountMinor: finalMinor,
    currency,
    unlocked: finalUnlocked,
    payments,
    quotationId,
  });

  const paidMinor =
    (advance.state === "paid" ? (advance.activePayment?.amount_minor ?? advanceMinor) : 0) +
    (final.state === "paid" ? (final.activePayment?.amount_minor ?? finalMinor) : 0);

  return {
    hasAcceptedQuotation,
    quotationId,
    quoteNumber: acceptedQuotation?.quote_number ?? null,
    totalMinor,
    currency,
    paidMinor,
    remainingMinor: Math.max(0, totalMinor - paidMinor),
    allSettled:
      hasAcceptedQuotation &&
      advance.state === "paid" &&
      (finalMinor === 0 || final.state === "paid"),
    advance,
    final,
  };
}
