"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintReceiptButton() {
  return (
    <Button
      type="button"
      size="sm"
      className="bg-brand-gradient text-white"
      onClick={() => window.print()}
    >
      <Printer className="size-3.5" aria-hidden="true" />
      <span>Print / Save as PDF</span>
    </Button>
  );
}
