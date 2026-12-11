"use client";

import Link from "next/link";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function LegalConsentCheckbox({
  id,
  checked,
  onCheckedChange,
  error,
  emphasisText = "I agree to the",
}: {
  id: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  error?: string;
  emphasisText?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div
        className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed transition-colors ${
          error ? "border-destructive/70 bg-destructive/5" : "border-border/80 bg-muted/25"
        }`}
      >
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(val) => onCheckedChange(val === true)}
          aria-invalid={Boolean(error)}
          className="mt-0.5"
        />
        <Label
          htmlFor={id}
          className="text-muted-foreground block cursor-pointer leading-relaxed font-normal select-none"
        >
          {emphasisText}{" "}
          <Link
            href="/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Privacy Policy
          </Link>
          ,{" "}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Terms &amp; Conditions
          </Link>
          , and{" "}
          <Link
            href="/terms#acceptable-use"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Acceptable Use Policy
          </Link>
          , confirming lawful usage under Indian and applicable international laws.
        </Label>
      </div>
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </div>
  );
}
