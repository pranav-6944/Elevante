"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Download, FileCheck2, Lock, Send } from "lucide-react";
import { submitUpiUtrAction } from "@/actions/workflow.actions";
import {
  resolveMilestoneSchedule,
  type MilestoneSlot,
  type PaymentMilestoneKey,
  type ProjectPaymentRecord,
} from "@/lib/payments/milestones";
import { PAYER_UPI_APPS } from "@/lib/validations/workflow";
import { formatMoneyMinor, formatShortDate } from "@/lib/utils/format";
import { UpiPaymentCard } from "@/components/payments/UpiPaymentCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectStatus } from "@/types/database";

function MilestoneSlotCard({
  slot,
  projectId,
  projectCode,
  quotationId,
  quoteNumber,
}: {
  slot: MilestoneSlot;
  projectId: string;
  projectCode: string;
  quotationId: string;
  quoteNumber: string;
}) {
  const router = useRouter();
  const [utrReference, setUtrReference] = useState("");
  const [payerUpiApp, setPayerUpiApp] = useState<(typeof PAYER_UPI_APPS)[number]>("PhonePe");
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; message: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent, milestone: PaymentMilestoneKey) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await submitUpiUtrAction({
        projectId,
        quotationId,
        milestone,
        utrReference,
        payerUpiApp,
        note,
      });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error.message });
        return;
      }

      setUtrReference("");
      setNote("");
      setFeedback({
        type: "success",
        message: "UTR reference submitted. We will confirm and generate your receipt shortly.",
      });
      router.refresh();
    });
  }

  return (
    <Card className="bg-card">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="text-base">{slot.title}</CardTitle>
            <CardDescription className="text-xs">{slot.description}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-foreground text-base font-bold">
              {formatMoneyMinor(slot.amountMinor, slot.currency)}
            </span>
            {slot.state === "paid" ? (
              <Badge className="bg-emerald-600 text-white">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Paid &amp; Verified</span>
              </Badge>
            ) : slot.state === "pending_verification" ? (
              <Badge variant="outline" className="border-amber-500/40 text-amber-700">
                <Clock className="size-3.5" aria-hidden="true" />
                <span>Verifying UTR</span>
              </Badge>
            ) : slot.state === "due" ? (
              <Badge variant="secondary">Payment Due</Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                <span>Locked</span>
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {slot.state === "due" ? (
          <>
            {slot.lastRejectedPayment ? (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">
                  Previous UTR (<code>{slot.lastRejectedPayment.provider_payment_id}</code>) was not
                  accepted:{" "}
                  {slot.lastRejectedPayment.metadata.rejectionReason ??
                    "Please verify your bank reference and submit again."}
                </AlertDescription>
              </Alert>
            ) : null}

            <UpiPaymentCard
              variant="compact"
              amountMinor={slot.amountMinor}
              currency={slot.currency}
              referenceLabel={`${quoteNumber} · ${slot.shortLabel} · ${projectCode}`}
              headline={slot.title}
            />

            <form
              onSubmit={(e) => handleSubmit(e, slot.key)}
              className="bg-background space-y-3 rounded-xl border p-4"
            >
              <p className="text-foreground text-xs font-semibold tracking-wide uppercase">
                Confirm Your UPI Transfer (Submit UTR / Reference No.)
              </p>

              {feedback ? (
                <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
                  <AlertDescription className="text-xs">{feedback.message}</AlertDescription>
                </Alert>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <div className="space-y-1">
                  <Label htmlFor={`utr-${slot.key}`} className="text-xs">
                    UPI UTR / Reference Number (12 digits)
                  </Label>
                  <Input
                    id={`utr-${slot.key}`}
                    required
                    minLength={8}
                    maxLength={40}
                    value={utrReference}
                    disabled={isPending}
                    onChange={(e) => setUtrReference(e.target.value.toUpperCase())}
                    placeholder="e.g. 412345678901"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`app-${slot.key}`} className="text-xs">
                    Paid Using
                  </Label>
                  <Select
                    value={payerUpiApp}
                    onValueChange={(v) => setPayerUpiApp(v as (typeof PAYER_UPI_APPS)[number])}
                    disabled={isPending}
                  >
                    <SelectTrigger id={`app-${slot.key}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYER_UPI_APPS.map((app) => (
                        <SelectItem key={app} value={app}>
                          {app}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor={`note-${slot.key}`} className="text-xs">
                  Optional Note
                </Label>
                <Input
                  id={`note-${slot.key}`}
                  maxLength={300}
                  value={note}
                  disabled={isPending}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Account holder name or payment time (optional)"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-brand-gradient text-white"
              >
                <Send className="size-3.5" aria-hidden="true" />
                <span>{isPending ? "Submitting UTR..." : "Submit UPI UTR Reference"}</span>
              </Button>
            </form>
          </>
        ) : null}

        {slot.state === "pending_verification" && slot.activePayment ? (
          <div className="bg-background rounded-xl border border-amber-500/30 p-4 text-xs">
            <p className="text-foreground font-semibold">
              UTR Reference Submitted:{" "}
              <span className="font-mono">{slot.activePayment.provider_payment_id}</span>
            </p>
            <p className="text-muted-foreground mt-1">
              Paid via {slot.activePayment.metadata.payerUpiApp ?? "UPI"} on{" "}
              {formatShortDate(slot.activePayment.created_at)}. ELEVANTE is verifying this
              transaction—your payment receipt will unlock right here once confirmed.
            </p>
          </div>
        ) : null}

        {slot.state === "paid" && slot.activePayment ? (
          <div className="bg-background flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/30 p-4 sm:flex-row sm:items-center">
            <div className="space-y-0.5 text-xs">
              <p className="text-foreground font-semibold">
                Receipt {slot.activePayment.metadata.receiptNumber ?? "Verified"} · UTR{" "}
                <span className="font-mono">{slot.activePayment.provider_payment_id}</span>
              </p>
              <p className="text-muted-foreground">
                Verified on{" "}
                {formatShortDate(
                  slot.activePayment.metadata.verifiedAt ?? slot.activePayment.updated_at
                )}{" "}
                via {slot.activePayment.metadata.payerUpiApp ?? "UPI"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link
                  href={`/dashboard/projects/${projectId}/receipts/${slot.activePayment.id}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <FileCheck2 className="size-3.5" aria-hidden="true" />
                  <span>View / PDF Receipt</span>
                </Link>
              </Button>
              <Button asChild size="sm" className="bg-brand-gradient text-white">
                <a
                  href={`/api/projects/payments/${slot.activePayment.id}/receipt?download=1`}
                  className="inline-flex items-center gap-1.5"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  <span>Download Receipt</span>
                </a>
              </Button>
            </div>
          </div>
        ) : null}

        {slot.state === "locked" ? (
          <div className="bg-background text-muted-foreground rounded-xl border border-dashed p-3.5 text-xs">
            UPI QR and payment instructions for this milestone will appear here automatically when
            it is due.
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function MilestonePaymentsPanel({
  projectId,
  projectCode,
  projectStatus,
  acceptedQuotation,
  payments,
}: {
  projectId: string;
  projectCode: string;
  projectStatus: ProjectStatus;
  acceptedQuotation: {
    id: string;
    quote_number: string;
    total_minor: number;
    currency: string;
  } | null;
  payments: ProjectPaymentRecord[];
}) {
  const schedule = resolveMilestoneSchedule({
    projectStatus,
    acceptedQuotation,
    payments,
  });

  if (!schedule.hasAcceptedQuotation || !acceptedQuotation) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="bg-card grid gap-3 rounded-2xl border p-4 sm:grid-cols-3">
        <div>
          <p className="text-muted-foreground text-xs uppercase">Accepted Quotation</p>
          <p className="text-foreground text-base font-bold">
            {formatMoneyMinor(schedule.totalMinor, schedule.currency)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs uppercase">Verified Paid</p>
          <p className="text-brand-green text-base font-bold">
            {formatMoneyMinor(schedule.paidMinor, schedule.currency)}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs uppercase">Remaining Balance</p>
          <p className="text-foreground text-base font-bold">
            {formatMoneyMinor(schedule.remainingMinor, schedule.currency)}
          </p>
        </div>
      </div>

      <MilestoneSlotCard
        slot={schedule.advance}
        projectId={projectId}
        projectCode={projectCode}
        quotationId={acceptedQuotation.id}
        quoteNumber={acceptedQuotation.quote_number}
      />

      <MilestoneSlotCard
        slot={schedule.final}
        projectId={projectId}
        projectCode={projectCode}
        quotationId={acceptedQuotation.id}
        quoteNumber={acceptedQuotation.quote_number}
      />
    </div>
  );
}
