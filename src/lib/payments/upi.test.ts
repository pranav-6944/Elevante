import assert from "node:assert/strict";
import test from "node:test";
import { buildUpiPaymentUri, createUpiQrMatrix, UPI_PAYMENT_CONFIG } from "./upi.ts";

test("buildUpiPaymentUri uses ELEVANTE UPI ID and formats optional INR amounts safely", () => {
  const baseUri = buildUpiPaymentUri();
  assert.equal(baseUri, "upi://pay?pa=7822099005-2@ybl&pn=ELEVANTE&cu=INR");
  assert.ok(baseUri.includes(UPI_PAYMENT_CONFIG.upiId));

  const quoteUri = buildUpiPaymentUri({
    amountMinor: 2500000,
    currency: "INR",
    transactionNote: "QT-1001 · ELV-1001",
  });
  assert.equal(
    quoteUri,
    "upi://pay?pa=7822099005-2@ybl&pn=ELEVANTE&cu=INR&am=25000.00&tn=QT-1001%20%C2%B7%20ELV-1001"
  );

  // Non-INR currencies must not emit an INR `am=` field.
  const usdUri = buildUpiPaymentUri({
    amountMinor: 50000,
    currency: "USD",
    transactionNote: "QT-1002",
  });
  assert.equal(usdUri, "upi://pay?pa=7822099005-2@ybl&pn=ELEVANTE&cu=INR&tn=QT-1002");
});

test("createUpiQrMatrix generates a scannable square ISO QR module grid", () => {
  const matrix = createUpiQrMatrix(buildUpiPaymentUri());
  assert.ok(matrix.size >= 21);
  assert.equal(matrix.modules.length, matrix.size);
  assert.equal(matrix.modules[0]?.[0], true, "Top-left finder pattern corner must be dark");
  assert.ok(matrix.pathData.startsWith("M0 0h1v1h-1z"));
});
