import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Download } from "lucide-react";
import { z } from "zod";
import { requireAuthOrRedirect } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import { AGENCY_CONTACT } from "@/lib/content/public-defaults";
import { isD1Configured, queryOne } from "@/lib/db/d1";
import { parsePaymentMetadata } from "@/lib/payments/milestones";
import { buildMetadata } from "@/lib/seo/metadata";
import { formatMoneyMinor, formatShortDate } from "@/lib/utils/format";
import { PrintReceiptButton } from "@/components/payments/PrintReceiptButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { Json } from "@/types/database";

export const metadata = buildMetadata({
  title: "Payment Receipt",
  description: "Official ELEVANTE verified UPI milestone payment receipt.",
  path: "/dashboard/projects",
  noIndex: true,
});

const uuidSchema = z.string().uuid();

async function ReceiptBody({ params }: { params: Promise<{ id: string; paymentId: string }> }) {
  const { id, paymentId } = await params;
  const actor = await requireAuthOrRedirect(`/dashboard/projects/${id}/receipts/${paymentId}`);

  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(paymentId).success) {
    notFound();
  }
  if (!(await isD1Configured())) notFound();

  const payment = await queryOne<{
    id: string;
    project_id: string;
    quotation_id: string | null;
    customer_id: string;
    provider_payment_id: string | null;
    amount_minor: number;
    currency: string;
    status: string;
    metadata: string | Json;
    updated_at: string;
  }>(`SELECT * FROM payment_records WHERE id = ?1 AND project_id = ?2`, [paymentId, id]);

  if (!payment || payment.status !== "paid") notFound();
  if (payment.customer_id !== actor.id && !isAdminRole(actor.role)) notFound();

  const [project, customer, quotation] = await Promise.all([
    queryOne<{ project_code: string; title: string }>(
      `SELECT project_code, title FROM project_requests WHERE id = ?1`,
      [payment.project_id]
    ),
    queryOne<{ full_name: string; email: string; company_name: string | null }>(
      `SELECT full_name, email, company_name FROM profiles WHERE id = ?1`,
      [payment.customer_id]
    ),
    payment.quotation_id
      ? queryOne<{ quote_number: string; total_minor: number }>(
          `SELECT quote_number, total_minor FROM quotations WHERE id = ?1`,
          [payment.quotation_id]
        )
      : Promise.resolve(null),
  ]);

  const meta = parsePaymentMetadata(payment.metadata);
  const receiptNumber = meta.receiptNumber ?? `RCP-${payment.id.slice(0, 8).toUpperCase()}`;
  const backHref = isAdminRole(actor.role) ? `/admin/projects/${id}` : `/dashboard/projects/${id}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Project</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          <PrintReceiptButton />
          <Button asChild size="sm" variant="outline">
            <a
              href={`/api/projects/payments/${payment.id}/receipt?download=1`}
              className="inline-flex items-center gap-1.5"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Download Receipt (.html)</span>
            </a>
          </Button>
        </div>
      </div>

      <Card className="bg-card overflow-hidden border print:border-0 print:shadow-none">
        <div className="bg-brand-gradient flex flex-wrap items-start justify-between gap-4 p-6 text-white sm:p-8">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] uppercase opacity-90">
              ELEVANTE · Official Payment Receipt
            </p>
            <h1 className="mt-1 text-2xl font-bold">Receipt #{receiptNumber}</h1>
            <p className="mt-1 text-xs opacity-90">Verified UPI Digital Milestone Settlement</p>
          </div>
          <Badge className="border border-white/30 bg-white/15 text-white">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            <span>Paid &amp; Verified</span>
          </Badge>
        </div>

        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="bg-background rounded-xl border p-4 text-sm">
              <p className="text-muted-foreground text-xs font-semibold uppercase">Billed To</p>
              <p className="text-foreground mt-1 font-semibold">
                {customer?.full_name ?? actor.fullName}
              </p>
              <p className="text-muted-foreground text-xs">
                {customer?.email ?? actor.email}
                {customer?.company_name ? ` · ${customer.company_name}` : ""}
              </p>
            </div>
            <div className="bg-background rounded-xl border p-4 text-sm">
              <p className="text-muted-foreground text-xs font-semibold uppercase">
                UPI Transaction Info
              </p>
              <p className="text-foreground mt-1 font-mono font-semibold">
                UTR: {payment.provider_payment_id ?? "VERIFIED"}
              </p>
              <p className="text-muted-foreground text-xs">
                Method: UPI ({meta.payerUpiApp ?? "Verified App"}) ·{" "}
                {formatShortDate(meta.verifiedAt ?? payment.updated_at)}
              </p>
            </div>
          </div>

          <div className="bg-background overflow-hidden rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-muted-foreground border-b text-xs uppercase">
                <tr>
                  <th className="p-3.5 font-semibold">Project &amp; Milestone</th>
                  <th className="p-3.5 font-semibold">Quotation</th>
                  <th className="p-3.5 text-right font-semibold">Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="p-3.5">
                    <p className="font-semibold">
                      {project?.title ?? "Project"} ({project?.project_code ?? "ELV"})
                    </p>
                    <p className="text-muted-foreground text-xs">{meta.milestoneLabel}</p>
                  </td>
                  <td className="p-3.5 font-mono text-xs">{quotation?.quote_number ?? "—"}</td>
                  <td className="p-3.5 text-right font-semibold">
                    {formatMoneyMinor(payment.amount_minor, payment.currency)}
                  </td>
                </tr>
                <tr className="bg-emerald-50/70 dark:bg-emerald-950/20">
                  <td colSpan={2} className="p-3.5 font-semibold">
                    Total Verified Settlement
                    {quotation?.total_minor
                      ? ` (Project Quote: ${formatMoneyMinor(quotation.total_minor, payment.currency)})`
                      : ""}
                  </td>
                  <td className="p-3.5 text-right text-base font-bold">
                    {formatMoneyMinor(payment.amount_minor, payment.currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="text-muted-foreground flex flex-wrap justify-between gap-2 border-t pt-4 text-xs">
            <span>ELEVANTE · {AGENCY_CONTACT.email}</span>
            <span>Computer-generated receipt upon administrative UTR verification.</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ProjectReceiptPage({
  params,
}: {
  params: Promise<{ id: string; paymentId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl rounded-2xl" />}>
      <ReceiptBody params={params} />
    </Suspense>
  );
}
