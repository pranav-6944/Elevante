"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import {
  clearServiceBriefDraft,
  parseServiceBriefDraftRaw,
  readServiceBriefDraftRaw,
  subscribeBriefDraft,
  writeServiceBriefDraft,
} from "@/lib/services/brief-draft";
import type { DynamicFieldSpec } from "@/lib/validations/dynamic-form";
import { DynamicServiceForm } from "@/components/services/DynamicServiceForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const EMPTY_SUBSCRIBE = () => () => {};

export function ServiceBriefDraftCard({
  serviceSlug,
  serviceTitle,
  fields,
}: {
  serviceSlug: string;
  serviceTitle: string;
  fields: DynamicFieldSpec[];
}) {
  const [clearCount, setClearCount] = useState(0);
  const hydrated = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );
  const rawDraft = useSyncExternalStore(
    subscribeBriefDraft,
    () => readServiceBriefDraftRaw(serviceSlug),
    () => null
  );

  const parsedDraft = useMemo(
    () => parseServiceBriefDraftRaw(serviceSlug, rawDraft),
    [rawDraft, serviceSlug]
  );
  const hasSavedDraft = Boolean(parsedDraft);
  const draftSyncKey = hydrated
    ? `${serviceSlug}:${clearCount}:${hasSavedDraft ? "loaded" : "empty"}`
    : undefined;

  const fileKeys = useMemo(
    () => new Set(fields.filter((f) => f.fieldType === "file").map((f) => f.fieldKey)),
    [fields]
  );

  const handleValuesChange = useCallback(
    (values: Record<string, unknown>) => {
      writeServiceBriefDraft(serviceSlug, values, fileKeys);
    },
    [fileKeys, serviceSlug]
  );

  function handleClearDraft() {
    clearServiceBriefDraft(serviceSlug);
    setClearCount((c) => c + 1);
  }

  return (
    <div className="space-y-4">
      {fields.length > 0 && hasSavedDraft ? (
        <div className="bg-background flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 px-3 py-2 text-xs">
          <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="text-brand-green size-3.5 shrink-0" aria-hidden="true" />
            <span>Draft saved — persists cleanly across sign-in or account creation.</span>
          </span>
          <button
            type="button"
            onClick={handleClearDraft}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 underline"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      ) : null}

      <DynamicServiceForm
        fields={fields}
        mode={fields.length > 0 ? "draft" : "preview"}
        initialValues={parsedDraft?.dynamicResponses}
        draftSyncKey={draftSyncKey}
        onValuesChange={fields.length > 0 ? handleValuesChange : undefined}
      />

      {fields.length > 0 ? (
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[11px] font-normal">
            No login required to draft above
          </Badge>
        </div>
      ) : null}

      <div className="space-y-2.5 pt-1">
        <Button asChild className="bg-brand-gradient w-full text-white">
          <Link
            href={`/dashboard/projects/new?service=${encodeURIComponent(serviceSlug)}`}
            className="inline-flex items-center gap-2"
          >
            <span>
              {hasSavedDraft ? "Continue With Saved Draft →" : "Proceed to Brief Submission"}
            </span>
            {!hasSavedDraft ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
          </Link>
        </Button>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/contact?service=${encodeURIComponent(serviceTitle)}`}>
            Ask Questions First (No Sign-Up Needed)
          </Link>
        </Button>
        <p className="text-muted-foreground text-center text-xs leading-relaxed">
          Prefer to verify scope or build trust before creating an account? Message us directly.
        </p>
      </div>
    </div>
  );
}
