import QRCode from "qrcode";

export const UPI_PAYMENT_CONFIG = {
  upiId: "7822099005-2@ybl",
  payeeName: "ELEVANTE",
  currency: "INR",
  acceptedApps: ["PhonePe", "Google Pay", "Paytm", "BHIM UPI"],
  policyHeadline: "Verified UPI 50% / 50% Milestone Settlement — Cash on Delivery Not Accepted",
  policySummary:
    "Scan the QR or tap Open in UPI App to pay this exact milestone, then submit your 12-digit UPI UTR reference below for confirmation and official receipt download.",
} as const;

export interface UpiPaymentUriOptions {
  amountMinor?: number | null;
  currency?: string | null;
  transactionNote?: string | null;
}

export function buildUpiPaymentUri(options: UpiPaymentUriOptions = {}): string {
  const params: string[] = [
    // Keep UPI VPA unencoded because multiple Indian UPI apps reject `%40` inside `pa`.
    `pa=${UPI_PAYMENT_CONFIG.upiId}`,
    `pn=${encodeURIComponent(UPI_PAYMENT_CONFIG.payeeName)}`,
    `cu=${UPI_PAYMENT_CONFIG.currency}`,
  ];

  const isInr = !options.currency || options.currency.toUpperCase() === UPI_PAYMENT_CONFIG.currency;
  if (isInr && typeof options.amountMinor === "number" && options.amountMinor > 0) {
    params.push(`am=${(options.amountMinor / 100).toFixed(2)}`);
  }

  const trimmedNote = options.transactionNote?.trim();
  if (trimmedNote) {
    params.push(`tn=${encodeURIComponent(trimmedNote.slice(0, 50))}`);
  }

  return `upi://pay?${params.join("&")}`;
}

export interface QrMatrixResult {
  size: number;
  pathData: string;
  modules: boolean[][];
}

export function createUpiQrMatrix(upiUri: string): QrMatrixResult {
  const qr = QRCode.create(upiUri, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const modules: boolean[][] = [];
  const pathParts: string[] = [];

  for (let y = 0; y < size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < size; x++) {
      const dark = Boolean(data[y * size + x]);
      row.push(dark);
      if (dark) {
        pathParts.push(`M${x} ${y}h1v1h-1z`);
      }
    }
    modules.push(row);
  }

  return {
    size,
    pathData: pathParts.join(""),
    modules,
  };
}
