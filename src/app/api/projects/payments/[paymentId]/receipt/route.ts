import { NextResponse } from "next/server";
import { z } from "zod";
import { AGENCY_CONTACT } from "@/lib/content/public-defaults";
import { getPublicEnv } from "@/config/env";
import { requireAuth } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/auth/rbac";
import { isD1Configured, queryOne } from "@/lib/db/d1";
import { parsePaymentMetadata } from "@/lib/payments/milestones";
import { buildPaymentReceiptHtml } from "@/lib/payments/receipt";
import { AppError, normalizeActionError } from "@/lib/utils/errors";
import type { Json } from "@/types/database";

const paymentIdSchema = z.string().uuid("Invalid payment ID.");

export async function GET(request: Request, context: { params: Promise<{ paymentId: string }> }) {
  try {
    const actor = await requireAuth();
    if (!(await isD1Configured())) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "CONFIGURATION_ERROR", message: "Cloudflare D1 is required." },
        },
        { status: 503 }
      );
    }

    const { paymentId: rawPaymentId } = await context.params;
    const parsedId = paymentIdSchema.safeParse(rawPaymentId);
    if (!parsedId.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid payment ID." } },
        { status: 400 }
      );
    }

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
    }>(`SELECT * FROM payment_records WHERE id = ?1`, [parsedId.data]);

    if (!payment) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Payment record not found." } },
        { status: 404 }
      );
    }

    if (payment.customer_id !== actor.id && !isAdminRole(actor.role)) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Access denied for this receipt." } },
        { status: 403 }
      );
    }

    if (payment.status !== "paid") {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "CONFLICT",
            message: "Official receipts are issued once UPI payment is verified.",
          },
        },
        { status: 409 }
      );
    }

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
    const safeFilenameSlug = receiptNumber.replace(/[^A-Za-z0-9_-]/g, "");
    const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();

    const html = buildPaymentReceiptHtml({
      receiptNumber,
      projectCode: project?.project_code ?? "ELV",
      projectTitle: project?.title ?? "Project Engagement",
      quoteNumber: quotation?.quote_number ?? null,
      milestoneLabel: meta.milestoneLabel,
      customerName: customer?.full_name ?? actor.fullName,
      customerEmail: customer?.email ?? actor.email,
      customerCompany: customer?.company_name ?? null,
      utrReference: payment.provider_payment_id ?? "VERIFIED",
      payerUpiApp: meta.payerUpiApp,
      amountMinor: Number(payment.amount_minor),
      currency: payment.currency || "INR",
      totalQuotationMinor: Number(quotation?.total_minor ?? payment.amount_minor),
      paidAt: meta.verifiedAt ?? payment.updated_at,
      agencyEmail: AGENCY_CONTACT.email,
      siteUrl: NEXT_PUBLIC_SITE_URL,
    });

    const url = new URL(request.url);
    const download = url.searchParams.get("download") === "1";

    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(download
          ? {
              "Content-Disposition": `attachment; filename="ELEVANTE-Receipt-${safeFilenameSlug}.html"`,
            }
          : {}),
      },
    });
  } catch (error) {
    const status = error instanceof AppError ? error.statusCode : 500;
    return NextResponse.json({ ok: false, error: normalizeActionError(error) }, { status });
  }
}
