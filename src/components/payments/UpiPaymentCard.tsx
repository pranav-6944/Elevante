"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { buildUpiPaymentUri, createUpiQrMatrix, UPI_PAYMENT_CONFIG } from "@/lib/payments/upi";
import { formatMoneyMinor } from "@/lib/utils/format";

interface UpiPaymentCardProps {
  amountMinor?: number | null;
  currency?: string | null;
  referenceLabel?: string | null;
  headline?: string | null;
  variant?: "showcase" | "compact";
}

export function UpiPaymentCard({
  amountMinor,
  currency = "INR",
  referenceLabel,
  headline,
  variant = "showcase",
}: UpiPaymentCardProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const upiUri = useMemo(
    () =>
      buildUpiPaymentUri({
        amountMinor,
        currency,
        transactionNote: referenceLabel,
      }),
    [amountMinor, currency, referenceLabel]
  );

  const qr = useMemo(() => createUpiQrMatrix(upiUri), [upiUri]);
  const formattedAmount =
    amountMinor && amountMinor > 0 ? formatMoneyMinor(amountMinor, currency || "INR") : null;
  const showConvertedHint =
    Boolean(formattedAmount) && Boolean(currency) && currency?.toUpperCase() !== "INR";
  const quietZone = 3;
  const viewBoxSize = qr.size + quietZone * 2;
  const isCompact = variant === "compact";

  async function handleCopyUpi() {
    try {
      await navigator.clipboard.writeText(UPI_PAYMENT_CONFIG.upiId);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#081526] via-[#0c2134] to-[#0a2f35] text-white shadow-[0_20px_48px_rgba(8,22,33,0.34),0_0_26px_rgba(49,156,120,0.14)] ${
        isCompact ? "p-5" : "p-6 sm:p-8"
      }`}
    >
      {/* Subtle studio glow orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.2),transparent_68%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 size-48 rounded-full bg-[radial-gradient(circle,rgba(36,91,112,0.22),transparent_68%)] blur-2xl"
      />

      <div
        className={`relative z-10 grid items-center gap-6 ${
          isCompact ? "md:grid-cols-[1fr_auto]" : "lg:grid-cols-[1.15fr_auto] lg:gap-8"
        }`}
      >
        {/* Left Details Column */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-emerald-300 uppercase">
              <QrCode className="size-3.5" aria-hidden="true" />
              <span>Verified UPI Settlement</span>
            </span>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200">
              No Cash on Delivery
            </span>
          </div>

          <div className="space-y-1.5">
            <h3
              className={`font-heading font-bold tracking-tight text-white ${
                isCompact ? "text-lg" : "text-2xl sm:text-[1.65rem]"
              }`}
            >
              {headline || "Scan & Pay Securely via UPI"}
            </h3>
            <p className="max-w-xl text-xs leading-relaxed text-slate-200/85 sm:text-sm">
              {UPI_PAYMENT_CONFIG.policySummary}
            </p>
          </div>

          {referenceLabel || formattedAmount ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs">
              {referenceLabel ? (
                <span className="font-mono font-semibold text-emerald-300">{referenceLabel}</span>
              ) : null}
              {formattedAmount ? (
                <span className="font-semibold text-white">
                  Payable Amount: {formattedAmount}
                  {showConvertedHint ? " (confirm INR equivalent prior to UPI transfer)" : ""}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Copyable UPI ID Bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-[#06101c]/80 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-slate-300/80 uppercase">
                  Official UPI ID
                </p>
                <p className="truncate font-mono text-sm font-bold tracking-wide text-emerald-300 sm:text-base">
                  {UPI_PAYMENT_CONFIG.upiId}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                aria-label={copied ? "UPI ID copied" : "Copy UPI ID"}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                {copied ? (
                  <>
                    <Check className="size-3.5 text-emerald-300" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>

            <a
              href={upiUri}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22c58b] to-[#1e9c83] px-4 py-3 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(34,197,139,0.28)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
            >
              <Smartphone className="size-4" aria-hidden="true" />
              <span>Open in UPI App</span>
            </a>
          </div>

          {/* Supported Apps & Verification Note */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5 text-[11px] text-slate-300/85">
            <div className="flex flex-wrap items-center gap-1.5">
              {UPI_PAYMENT_CONFIG.acceptedApps.map((app) => (
                <span
                  key={app}
                  className="rounded-md border border-white/12 bg-white/[0.05] px-2 py-0.5 font-medium text-slate-200"
                >
                  {app}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-emerald-300/95">
              <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Submit UTR reference below after paying</span>
            </span>
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? "Copied UPI ID 7822099005-2@ybl to clipboard." : ""}
          </span>
        </div>

        {/* Right Crisp High-Contrast QR Stand */}
        <div className="mx-auto flex flex-col items-center">
          <div className="relative rounded-2xl border border-emerald-300/45 bg-gradient-to-b from-white to-[#f3fbf7] p-3.5 shadow-[0_18px_36px_rgba(0,0,0,0.38),0_0_24px_rgba(52,211,153,0.2)]">
            {/* Corner framing brackets outside QR quiet zone */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 size-3 rounded-tl-md border-t-2 border-l-2 border-[#319C78]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-2 size-3 rounded-tr-md border-t-2 border-r-2 border-[#319C78]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 size-3 rounded-bl-md border-b-2 border-l-2 border-[#319C78]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 bottom-2 size-3 rounded-br-md border-r-2 border-b-2 border-[#319C78]"
            />

            <div className="rounded-xl bg-white p-1.5 ring-1 ring-[#17264F]/10">
              <svg
                role="img"
                aria-label={`UPI QR Code for ${UPI_PAYMENT_CONFIG.payeeName} (${UPI_PAYMENT_CONFIG.upiId})`}
                viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
                shapeRendering="crispEdges"
                className={isCompact ? "size-36 sm:size-40" : "size-44 sm:size-48"}
              >
                <rect width={viewBoxSize} height={viewBoxSize} fill="#FFFFFF" />
                <g transform={`translate(${quietZone}, ${quietZone})`}>
                  <path d={qr.pathData} fill="#0F1F3D" />
                </g>
              </svg>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#17264F]/10 pt-2 text-[10px] font-bold tracking-[0.1em] text-[#17264F] uppercase">
              <span>{UPI_PAYMENT_CONFIG.payeeName}</span>
              <span className="rounded bg-[#319C78]/15 px-1.5 py-0.5 text-[#176c52]">
                SCAN &amp; PAY
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
