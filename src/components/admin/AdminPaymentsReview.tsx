"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Download, FileCheck2, XCircle } from "lucide-react";
import { verifyUpiPaymentAction } from "@/actions/workflow.actions";
import type { ProjectPaymentRecord } from "@/lib/payments/milestones";
import { formatMoneyMinor, formatShortDate } from "@/lib/utils/format";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface AdminPaymentReviewItem extends ProjectPaymentRecord {
  projectCode?: string;
  projectTitle?: string;
  customerName?: string;
  customerEmail?: string;
  quoteNumber?: string | null;
}

export function AdminPaymentsReview({
  payments,
  title = "UPI Milestone Payments & UTR Verification",
  description = "Verify customer UTR references to confirm 50% advance and 50% final settlements and issue official receipts.",
  compact = false,
}: {
  payments: AdminPaymentReviewItem[];
  title?: string;
  description?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; message: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  function handleDecision(paymentId: string, decision: "paid" | "failed") {
    setFeedback(null);
    startTransition(async () => {
      const res = await verifyUpiPaymentAction({
        paymentId,
        decision,
        note: notes[paymentId] ?? "",
      });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.error.message });
        return;
      }

      setFeedback({
        type: "success",
        message:
          res.data.status === "paid"
            ? `Payment verified. Receipt ${res.data.receiptNumber ?? ""} issued to client.`
            : "UTR rejected and client notified to resubmit.",
      });
      router.refresh();
    });
  }

  const pendingCount = payments.filter((p) => p.status === "pending").length;

  return (
    <Card className="bg-card">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className={compact ? "text-base" : "text-lg"}>{title}</CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
          {pendingCount > 0 ? (
            <Badge className="bg-amber-600 text-white">{pendingCount} Pending Verification</Badge>
          ) : (
            <Badge variant="outline">All Caught Up</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {feedback ? (
          <Alert variant={feedback.type === "error" ? "destructive" : "default"}>
            <AlertDescription className="text-xs">{feedback.message}</AlertDescription>
          </Alert>
        ) : null}

        {payments.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            No UPI UTR payment submissions recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {payments.map((p) => (
              <div
                key={p.id}
                className={`bg-background space-y-3 rounded-xl border p-3.5 text-xs ${
                  p.status === "pending" ? "border-amber-500/45 ring-1 ring-amber-500/15" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {p.projectCode ? (
                        <Link
                          href={`/admin/projects/${p.project_id}`}
                          className="text-secondary font-mono font-semibold hover:underline"
                        >
                          {p.projectCode}
                        </Link>
                      ) : null}
                      <span className="text-foreground font-semibold">
                        {p.metadata.milestoneLabel}
                      </span>
                      {p.status === "paid" ? (
                        <Badge className="bg-emerald-600 text-white">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          <span>Paid · {p.metadata.receiptNumber ?? "Verified"}</span>
                        </Badge>
                      ) : p.status === "pending" ? (
                        <Badge variant="outline" className="border-amber-500/50 text-amber-700">
                          <Clock className="size-3" aria-hidden="true" />
                          <span>Pending Review</span>
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="size-3" aria-hidden="true" />
                          <span>Rejected</span>
                        </Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground">
                      UTR:{" "}
                      <span className="text-foreground font-mono font-semibold">
                        {p.provider_payment_id ?? "—"}
                      </span>
                      {" · "}
                      {p.metadata.payerUpiApp ?? "UPI"}
                      {p.customerName ? ` · ${p.customerName}` : ""}
                      {p.quoteNumber ? ` · ${p.quoteNumber}` : ""}
                      {" · "}
                      {formatShortDate(p.created_at)}
                    </p>
                    {p.metadata.customerNote ? (
                      <p className="text-muted-foreground">
                        Client note: {p.metadata.customerNote}
                      </p>
                    ) : null}
                    {p.metadata.rejectionReason ? (
                      <p className="text-destructive">Reason: {p.metadata.rejectionReason}</p>
                    ) : null}
                  </div>

                  <span className="text-foreground text-sm font-bold">
                    {formatMoneyMinor(p.amount_minor, p.currency)}
                  </span>
                </div>

                {p.status === "pending" ? (
                  <div className="flex flex-col gap-2 border-t pt-2.5 sm:flex-row sm:items-center">
                    <Input
                      value={notes[p.id] ?? ""}
                      disabled={isPending}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Verification note (required if rejecting UTR)"
                      className="h-8 flex-1 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        className="bg-brand-gradient h-8 text-xs text-white"
                        onClick={() => handleDecision(p.id, "paid")}
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Verify &amp; Issue Receipt</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        className="text-destructive hover:text-destructive h-8 text-xs"
                        onClick={() => handleDecision(p.id, "failed")}
                      >
                        <XCircle className="size-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  </div>
                ) : null}

                {p.status === "paid" ? (
                  <div className="flex flex-wrap gap-2 border-t pt-2.5">
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                      <Link
                        href={`/dashboard/projects/${p.project_id}/receipts/${p.id}`}
                        className="inline-flex items-center gap-1"
                      >
                        <FileCheck2 className="size-3" aria-hidden="true" />
                        <span>View Receipt</span>
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
                      <a
                        href={`/api/projects/payments/${p.id}/receipt?download=1`}
                        className="inline-flex items-center gap-1"
                      >
                        <Download className="size-3" aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
