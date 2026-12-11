"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, RotateCcw, ShieldCheck, Star } from "lucide-react";
import {
  submitClientTestimonialAction,
  submitProjectDeliveryReviewAction,
} from "@/actions/workflow.actions";
import { CLIENT_ALL_RATINGS } from "@/lib/admin/presets";
import type { CustomerProjectReviewSummary } from "@/lib/services/portal.service";
import type { ProjectStatus } from "@/types/database";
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
import { Textarea } from "@/components/ui/textarea";

export function DeliveryReviewPanel({
  projectId,
  projectStatus,
  revisionsIncluded,
  revisionsUsed,
  existingReview,
}: {
  projectId: string;
  projectStatus: ProjectStatus;
  revisionsIncluded: number;
  revisionsUsed: number;
  existingReview: CustomerProjectReviewSummary | null;
}) {
  const router = useRouter();
  const [feedbackNote, setFeedbackNote] = useState("");
  const [busyDecision, setBusyDecision] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<string | null>(null);

  const [rating, setRating] = useState<string>(
    existingReview?.rating !== null && existingReview?.rating !== undefined
      ? Number(existingReview.rating).toFixed(1)
      : "5.0"
  );
  const [authorRole, setAuthorRole] = useState(existingReview?.author_role ?? "");
  const [company, setCompany] = useState(existingReview?.company ?? "");
  const [quote, setQuote] = useState(existingReview?.quote ?? "");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const revisionsRemaining = Math.max(0, revisionsIncluded - revisionsUsed);
  const showRevisionTracker = [
    "quote_accepted",
    "in_progress",
    "review_ready",
    "completed",
  ].includes(projectStatus);

  async function submitDecision(decision: "approved" | "revision_requested") {
    setBusyDecision(decision);
    setDeliveryError(null);
    setDeliveryNotice(null);
    try {
      const res = await submitProjectDeliveryReviewAction({
        projectId,
        decision,
        note: feedbackNote,
      });
      if (!res.ok) {
        setDeliveryError(res.error.message);
        return;
      }
      setDeliveryNotice(
        decision === "approved"
          ? "Final delivery approved! Your project is marked Completed and review submission is now unlocked."
          : `Revision request #${res.data.revisionsUsed} sent to your delivery lead.`
      );
      setFeedbackNote("");
      router.refresh();
    } finally {
      setBusyDecision(null);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    setReviewBusy(true);
    setReviewError(null);
    setReviewNotice(null);
    try {
      const res = await submitClientTestimonialAction({
        projectId,
        rating: Number(rating),
        authorRole,
        company,
        quote,
      });
      if (!res.ok) {
        setReviewError(res.error.message);
        return;
      }
      setReviewNotice(
        "Thank you! Your verified review has been saved for moderation and client showcase."
      );
      router.refresh();
    } finally {
      setReviewBusy(false);
    }
  }

  if (!showRevisionTracker) return null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <RotateCcw className="text-primary h-4 w-4" />
              Revisions &amp; Delivery Acceptance
            </CardTitle>
            <CardDescription>
              Track included revision rounds and formally accept completed deliverables.
            </CardDescription>
          </div>
          <Badge variant={revisionsRemaining > 0 ? "outline" : "secondary"}>
            {revisionsUsed} / {revisionsIncluded} Revisions Used
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          {deliveryError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{deliveryError}</AlertDescription>
            </Alert>
          ) : null}

          {deliveryNotice ? (
            <Alert>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <AlertDescription>{deliveryNotice}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Revision Allowance Used</span>
              <span className="font-medium">
                {revisionsRemaining} round{revisionsRemaining === 1 ? "" : "s"} remaining
              </span>
            </div>
            <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
              <div
                className="bg-primary h-full rounded-full transition-all"
                style={{
                  width: `${
                    revisionsIncluded > 0
                      ? Math.min(100, Math.round((revisionsUsed / revisionsIncluded) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {projectStatus === "review_ready" ? (
            <div className="bg-muted/35 space-y-3 rounded-xl border p-4">
              <p className="text-sm font-semibold">Your deliverables are Ready for Review</p>
              <p className="text-muted-foreground text-xs">
                Inspect files under <strong>Files &amp; Deliverables</strong>. Approve final
                delivery to close the milestone cleanly, or describe requested adjustments below.
              </p>
              <Textarea
                rows={3}
                value={feedbackNote}
                onChange={(e) => setFeedbackNote(e.target.value)}
                placeholder="Share approval confirmation notes, or specify changes needed for revision..."
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busyDecision !== null}
                  onClick={() => submitDecision("approved")}
                >
                  <ShieldCheck className="mr-1.5 h-4 w-4" />
                  {busyDecision === "approved" ? "Approving..." : "Approve Final Delivery"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busyDecision !== null || revisionsRemaining === 0}
                  onClick={() => submitDecision("revision_requested")}
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  {busyDecision === "revision_requested"
                    ? "Submitting..."
                    : revisionsRemaining === 0
                      ? "0 Included Revisions Left"
                      : "Request Revision"}
                </Button>
              </div>
            </div>
          ) : projectStatus === "completed" ? (
            <p className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Final delivery approved — completed project archived safely.
            </p>
          ) : (
            <p className="text-muted-foreground text-xs">
              Approve / Request Revision controls unlock automatically once the team marks
              deliverables <strong>Ready for Review</strong>.
            </p>
          )}
        </CardContent>
      </Card>

      {projectStatus === "completed" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              Verified Client Experience Review
            </CardTitle>
            <CardDescription>
              {existingReview?.is_published
                ? "Published as a verified client testimonial."
                : "Share your rating and delivery feedback for ELEVANTE's verified portfolio."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {reviewError ? (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{reviewError}</AlertDescription>
              </Alert>
            ) : null}

            {reviewNotice ? (
              <Alert className="mb-4">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <AlertDescription>{reviewNotice}</AlertDescription>
              </Alert>
            ) : null}

            {existingReview?.is_published ? (
              <div className="bg-muted/35 space-y-2 rounded-xl border p-4 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="default">
                    {Number(existingReview.rating ?? 5).toFixed(1)} ★ Published Review
                  </Badge>
                </div>
                <p className="text-muted-foreground italic">“{existingReview.quote}”</p>
              </div>
            ) : (
              <form onSubmit={submitReview} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Overall Rating</Label>
                    <Select value={rating} onValueChange={setRating}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CLIENT_ALL_RATINGS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rev-role">Your Role (Optional)</Label>
                    <Input
                      id="rev-role"
                      value={authorRole}
                      onChange={(e) => setAuthorRole(e.target.value)}
                      placeholder="Founder / Director"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rev-comp">Company (Optional)</Label>
                    <Input
                      id="rev-comp"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Company Pvt Ltd"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rev-quote">Your Review</Label>
                  <Textarea
                    id="rev-quote"
                    rows={3}
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="What stood out about engineering quality, communication, or delivery?"
                    required
                  />
                </div>
                <Button type="submit" disabled={reviewBusy}>
                  {reviewBusy
                    ? "Submitting..."
                    : existingReview
                      ? "Update Pending Review"
                      : "Submit Verified Review"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
