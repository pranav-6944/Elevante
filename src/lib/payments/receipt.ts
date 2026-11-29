import { escapeHtml } from "../email/templates.ts";
import { formatMoneyMinor, formatShortDate } from "../utils/format.ts";

export interface PaymentReceiptDetails {
  receiptNumber: string;
  projectCode: string;
  projectTitle: string;
  quoteNumber: string | null;
  milestoneLabel: string;
  customerName: string;
  customerEmail: string;
  customerCompany: string | null;
  utrReference: string;
  payerUpiApp: string | null;
  amountMinor: number;
  currency: string;
  totalQuotationMinor: number;
  paidAt: string;
  agencyEmail: string;
  siteUrl: string;
}

export function buildPaymentReceiptHtml(data: PaymentReceiptDetails): string {
  const receiptNo = escapeHtml(data.receiptNumber);
  const projectCode = escapeHtml(data.projectCode);
  const projectTitle = escapeHtml(data.projectTitle);
  const quoteNo = escapeHtml(data.quoteNumber ?? "—");
  const milestoneLabel = escapeHtml(data.milestoneLabel);
  const customerName = escapeHtml(data.customerName);
  const customerEmail = escapeHtml(data.customerEmail);
  const customerCompany = data.customerCompany ? escapeHtml(data.customerCompany) : null;
  const utrReference = escapeHtml(data.utrReference);
  const payerApp = escapeHtml(data.payerUpiApp ?? "UPI Transfer");
  const amountFormatted = escapeHtml(
    formatMoneyMinor(data.amountMinor, data.currency) ?? `${data.currency} ${data.amountMinor}`
  );
  const totalFormatted = escapeHtml(
    data.totalQuotationMinor > 0
      ? (formatMoneyMinor(data.totalQuotationMinor, data.currency) ?? amountFormatted)
      : amountFormatted
  );
  const paidDate = escapeHtml(formatShortDate(data.paidAt));
  const agencyEmail = escapeHtml(data.agencyEmail);
  const siteUrl = escapeHtml(data.siteUrl);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Payment Receipt ${receiptNo} — ELEVANTE</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f5f6f2; color: #17264f; margin: 0; padding: 28px 16px; }
    .card { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #d8ddd6; border-radius: 16px; overflow: hidden; }
    .header { background: linear-gradient(100deg, #17264F 0%, #245B70 52%, #319C78 100%); color: #ffffff; padding: 26px 28px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .header h1 { margin: 4px 0 0; font-size: 22px; }
    .badge { display: inline-block; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.35); border-radius: 999px; padding: 4px 12px; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
    .body { padding: 28px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 22px; }
    .box { background: #f8faf8; border: 1px solid #e4eae5; border-radius: 12px; padding: 14px 16px; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #52617a; font-weight: 600; margin: 0 0 4px; }
    .val { font-size: 14px; font-weight: 600; margin: 0; color: #17264f; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid #e4eae5; font-size: 14px; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #52617a; }
    .right { text-align: right; }
    .total-row td { font-size: 16px; font-weight: 700; border-bottom: none; background: #f3fbf7; }
    .footer { border-top: 1px solid #e4eae5; padding: 18px 28px; font-size: 12px; color: #52617a; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    @media print { body { background: #ffffff; padding: 0; } .card { border: none; } }
  </style>
</head>
<body>
  <main class="card">
    <header class="header">
      <div>
        <div style="font-size:12px;letter-spacing:0.14em;font-weight:700;opacity:0.9;">ELEVANTE · OFFICIAL PAYMENT RECEIPT</div>
        <h1>Receipt #${receiptNo}</h1>
        <p style="margin:6px 0 0;font-size:13px;opacity:0.92;">Verified UPI Digital Settlement</p>
      </div>
      <span class="badge">PAID &amp; VERIFIED</span>
    </header>
    <section class="body">
      <div class="grid">
        <div class="box">
          <p class="label">Billed To</p>
          <p class="val">${customerName}</p>
          <p style="margin:4px 0 0;font-size:13px;color:#52617a;">${customerEmail}${customerCompany ? `<br />${customerCompany}` : ""}</p>
        </div>
        <div class="box">
          <p class="label">Transaction Details</p>
          <p class="val">UTR: ${utrReference}</p>
          <p style="margin:4px 0 0;font-size:13px;color:#52617a;">Method: Verified UPI (${payerApp})<br />Verified Date: ${paidDate}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Project &amp; Milestone</th>
            <th>Quote Ref</th>
            <th class="right">Amount Paid</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>${projectTitle}</strong> (${projectCode})<br /><span style="font-size:12px;color:#52617a;">${milestoneLabel}</span></td>
            <td>${quoteNo}</td>
            <td class="right">${amountFormatted}</td>
          </tr>
          <tr class="total-row">
            <td colspan="2">Verified Amount Settled (Total Quoted Value: ${totalFormatted})</td>
            <td class="right">${amountFormatted}</td>
          </tr>
        </tbody>
      </table>
    </section>
    <footer class="footer">
      <span>ELEVANTE · ${siteUrl} · ${agencyEmail}</span>
      <span>Computer-generated receipt after verified UPI confirmation.</span>
    </footer>
  </main>
</body>
</html>`;
}
