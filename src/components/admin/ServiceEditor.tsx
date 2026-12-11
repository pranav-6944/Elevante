"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Layers,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { deleteServiceAction, upsertServiceAction } from "@/actions/catalog.actions";
import {
  resolveServicePackages,
  SERVICE_BLUEPRINTS,
  SERVICE_DELIVERABLE_PRESETS,
  SERVICE_FEATURE_PRESETS,
  SERVICE_TECH_STACK_PRESETS,
  TIMELINE_PRESETS,
  type ServicePackageTier,
} from "@/lib/admin/presets";
import type { CategoryRow, MediaAssetRow, ServiceRow } from "@/lib/services/catalog.service";
import { slugify } from "@/lib/validations/services";
import type { PricingMode } from "@/types/database";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const CUSTOM_TIMELINE_VALUE = "__custom__";

function toLineArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function toggleTextLine(text: string, line: string): string {
  const lines = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.includes(line)) {
    return lines.filter((s) => s !== line).join("\n");
  }
  return [...lines, line].join("\n");
}

function toggleCommaItem(text: string, token: string): string {
  const tokens = text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (tokens.includes(token)) {
    return tokens.filter((s) => s !== token).join(", ");
  }
  return [...tokens, token].join(", ");
}

export function ServiceEditor({
  service,
  categories,
  mediaAssets,
}: {
  service?: ServiceRow;
  categories: CategoryRow[];
  mediaAssets: MediaAssetRow[];
}) {
  const router = useRouter();
  const isEditing = Boolean(service);

  const initialDeliverables = toLineArray(service?.deliverables);
  const initialFeatures = toLineArray(service?.features);
  const initialTimeline = service?.estimated_timeline ?? TIMELINE_PRESETS[3];
  const isPresetTimeline = (TIMELINE_PRESETS as readonly string[]).includes(initialTimeline);

  const [categoryId, setCategoryId] = useState(service?.category_id ?? categories[0]?.id ?? "");
  const [blueprintId, setBlueprintId] = useState("");
  const [title, setTitle] = useState(service?.title ?? "");
  const [slug, setSlug] = useState(service?.slug ?? "");
  const [shortDescription, setShortDescription] = useState(service?.short_description ?? "");
  const [fullDescription, setFullDescription] = useState(service?.full_description ?? "");
  const [deliverablesText, setDeliverablesText] = useState(initialDeliverables.join("\n"));
  const [featuresText, setFeaturesText] = useState(initialFeatures.join("\n"));
  const [techStackText, setTechStackText] = useState((service?.tech_stack ?? []).join(", "));
  const [timelineSelect, setTimelineSelect] = useState(
    isPresetTimeline ? initialTimeline : CUSTOM_TIMELINE_VALUE
  );
  const [customTimeline, setCustomTimeline] = useState(isPresetTimeline ? "" : initialTimeline);
  const [pricingMode, setPricingMode] = useState<PricingMode>(
    service?.pricing_mode ?? "starting_from"
  );
  const [startingPriceMajor, setStartingPriceMajor] = useState(
    service?.starting_price_minor !== null && service?.starting_price_minor !== undefined
      ? String(Math.round(service.starting_price_minor / 100))
      : ""
  );
  const [currency, setCurrency] = useState<"INR" | "USD">(
    service?.currency === "USD" ? "USD" : "INR"
  );
  const [thumbnailMediaId, setThumbnailMediaId] = useState(service?.thumbnail_media_id ?? "");
  const [displayOrder, setDisplayOrder] = useState(service?.display_order ?? 0);
  const [isFeatured, setIsFeatured] = useState(service?.is_featured ?? false);
  const [isPublished, setIsPublished] = useState(service?.is_published ?? true);
  const [seoTitle, setSeoTitle] = useState(service?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(service?.seo_description ?? "");

  const [packages, setPackages] = useState<ServicePackageTier[]>(() =>
    resolveServicePackages({
      packagesJson: service?.packages_json,
      title: service?.title || "Service",
      pricingMode: service?.pricing_mode ?? "starting_from",
      startingPriceMinor: service?.starting_price_minor ?? 1500000,
      estimatedTimeline: service?.estimated_timeline ?? "2–4 weeks",
      deliverables: initialDeliverables,
    })
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resolvedTimeline =
    timelineSelect === CUSTOM_TIMELINE_VALUE ? customTimeline.trim() : timelineSelect;

  const activeDeliverableLines = deliverablesText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const activeFeatureLines = featuresText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const activeStackItems = techStackText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  function applyBlueprint(nextId: string) {
    if (nextId === "__none__") {
      setBlueprintId("");
      return;
    }
    const bp = SERVICE_BLUEPRINTS.find((b) => b.id === nextId);
    if (!bp) return;

    setBlueprintId(bp.id);
    if ((TIMELINE_PRESETS as readonly string[]).includes(bp.estimatedTimeline)) {
      setTimelineSelect(bp.estimatedTimeline);
      setCustomTimeline("");
    }
    setPricingMode(bp.pricingMode);
    if (!shortDescription.trim()) {
      setShortDescription(bp.shortDescription);
    }
    if (!fullDescription.trim()) {
      setFullDescription(
        `${bp.shortDescription}\n\nEvery engagement begins with a written quotation, milestone payment clarity, and transparent review checkpoints inside your ELEVANTE Client Portal.`
      );
    }
    setDeliverablesText(bp.deliverables.join("\n"));
    setFeaturesText(bp.features.join("\n"));
    setTechStackText(bp.techStack.join(", "));
    setNotice(`Applied "${bp.label}" preset cleanly — adjust title or prices as needed.`);
  }

  function autoFillSeo() {
    if (!title.trim()) return;
    setSeoTitle(`${title.trim()} | ELEVANTE Services`.slice(0, 115));
    setSeoDescription((shortDescription.trim() || fullDescription.trim()).slice(0, 155));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    const parsedMajor = Number(startingPriceMajor);
    const startingPriceMinor =
      startingPriceMajor.trim() !== "" && Number.isFinite(parsedMajor) && parsedMajor >= 0
        ? Math.round(parsedMajor * 100)
        : null;

    try {
      const res = await upsertServiceAction({
        ...(service?.id ? { id: service.id } : {}),
        categoryId,
        title,
        slug,
        shortDescription,
        fullDescription,
        deliverables: activeDeliverableLines,
        features: activeFeatureLines,
        techStack: activeStackItems,
        packages,
        estimatedTimeline: resolvedTimeline,
        pricingMode,
        startingPriceMinor,
        currency,
        thumbnailMediaId: thumbnailMediaId || null,
        displayOrder,
        isFeatured,
        isPublished,
        seoTitle,
        seoDescription,
      });

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      setNotice("Service saved successfully.");
      if (!isEditing) {
        router.push(`/admin/services/${res.data.id}`);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleArchive() {
    if (!service) return;
    setBusy(true);
    setError(null);
    try {
      const res = await deleteServiceAction(service.id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.push("/admin/services");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isEditing ? `Edit Service: ${service?.title}` : "Create Service Offering"}
          </h1>
          <p className="text-muted-foreground text-sm">
            Use smart blueprints, timeline dropdowns, and clickable preset pills to configure
            catalog items fast.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {service?.id ? (
            <Button asChild type="button" variant="outline" size="sm">
              <Link href={`/admin/services/${service.id}/form`}>
                <ClipboardList className="mr-1.5 h-4 w-4" />
                Dynamic Form Builder
              </Link>
            </Button>
          ) : null}
          <Button type="submit" disabled={busy}>
            <Save className="mr-1.5 h-4 w-4" />
            {busy ? "Saving..." : isEditing ? "Save Service" : "Publish / Save Service"}
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {notice ? (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {/* Smart 1-Click Blueprint Strip */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Wand2 className="text-primary h-4 w-4" />
              1-Click Service Blueprint Auto-Fill
            </p>
            <p className="text-muted-foreground text-xs">
              Select a preset blueprint to instantly populate timeline, deliverables, features, and
              tech stack.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <Select value={blueprintId || "__none__"} onValueChange={applyBlueprint}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a blueprint preset..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No preset (Manual setup)</SelectItem>
                {SERVICE_BLUEPRINTS.map((bp) => (
                  <SelectItem key={bp.id} value={bp.id}>
                    {bp.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Core Identity & Presets */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-lg">Service Core & Scope Presets</CardTitle>
            <CardDescription>
              Keep unique titles/descriptions manual while tapping presets for stack & deliverables.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Estimated Timeline</Label>
                <Select value={timelineSelect} onValueChange={setTimelineSelect}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select timeline" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMELINE_PRESETS.map((tl) => (
                      <SelectItem key={tl} value={tl}>
                        {tl}
                      </SelectItem>
                    ))}
                    <SelectItem value={CUSTOM_TIMELINE_VALUE}>Custom timeline...</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {timelineSelect === CUSTOM_TIMELINE_VALUE ? (
              <div className="space-y-1.5">
                <Label htmlFor="svc-tl-custom">Custom Timeline Text</Label>
                <Input
                  id="svc-tl-custom"
                  value={customTimeline}
                  onChange={(e) => setCustomTimeline(e.target.value)}
                  placeholder="e.g. 5–7 business days"
                />
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="svc-title">Service Title</Label>
                <Input
                  id="svc-title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!isEditing) setSlug(slugify(e.target.value));
                  }}
                  placeholder="Custom Web Application Engineering"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="svc-slug">URL Slug</Label>
                <Input
                  id="svc-slug"
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-short">Short Card Description</Label>
              <Textarea
                id="svc-short"
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-full">Detailed Service Overview</Label>
              <Textarea
                id="svc-full"
                rows={4}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                required
              />
            </div>

            {/* Deliverable Preset Pills */}
            <div className="space-y-2 rounded-xl border p-3.5">
              <Label className="flex items-center gap-1.5 text-xs font-semibold">
                <Sparkles className="text-primary h-3.5 w-3.5" />
                Deliverables (Click pills to add/remove + customize below)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_DELIVERABLE_PRESETS.map((preset) => {
                  const active = activeDeliverableLines.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDeliverablesText((prev) => toggleTextLine(prev, preset))}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <Textarea
                rows={3}
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                placeholder="One deliverable per line..."
              />
            </div>

            {/* Feature Preset Pills */}
            <div className="space-y-2 rounded-xl border p-3.5">
              <Label className="text-xs font-semibold">
                Capabilities & Quality Highlights (Click pills to toggle)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_FEATURE_PRESETS.map((preset) => {
                  const active = activeFeatureLines.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFeaturesText((prev) => toggleTextLine(prev, preset))}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
              <Textarea
                rows={2}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder="One feature highlight per line..."
              />
            </div>

            {/* Tech Stack Chips */}
            <div className="space-y-2 rounded-xl border p-3.5">
              <Label className="text-xs font-semibold">
                Tech Stack Badges (Click chips to toggle)
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_TECH_STACK_PRESETS.map((tech) => {
                  const active = activeStackItems.includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      onClick={() => setTechStackText((prev) => toggleCommaItem(prev, tech))}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {tech}
                    </button>
                  );
                })}
              </div>
              <Input
                value={techStackText}
                onChange={(e) => setTechStackText(e.target.value)}
                placeholder="Next.js, TypeScript, Cloudflare Workers..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Pricing, Packages, Media, Visibility, SEO */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Pricing, Media & Visibility</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Pricing Mode</Label>
                  <Select
                    value={pricingMode}
                    onValueChange={(v) => setPricingMode(v as PricingMode)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quote_only">Custom Quotation Only</SelectItem>
                      <SelectItem value="starting_from">Starting From Price</SelectItem>
                      <SelectItem value="fixed_estimate">Fixed Base Estimate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Default Currency</Label>
                  <Select value={currency} onValueChange={(v) => setCurrency(v as "INR" | "USD")}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="svc-price">Starting Price ({currency})</Label>
                  <Input
                    id="svc-price"
                    type="number"
                    min={0}
                    value={startingPriceMajor}
                    onChange={(e) => setStartingPriceMajor(e.target.value)}
                    placeholder="15000"
                    disabled={pricingMode === "quote_only"}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="svc-order">Display Order</Label>
                  <Input
                    id="svc-order"
                    type="number"
                    min={0}
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Thumbnail Media Asset</Label>
                <Select
                  value={thumbnailMediaId || "__none__"}
                  onValueChange={(v) => setThumbnailMediaId(v === "__none__" ? "" : v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No thumbnail selected" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No thumbnail selected</SelectItem>
                    {mediaAssets.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.file_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-xs font-medium">Featured Card</span>
                  <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <span className="text-xs font-medium">Published Live</span>
                  <Switch checked={isPublished} onCheckedChange={setIsPublished} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Service Tiers (Marketplace Comparison) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="text-primary h-4 w-4" />
                Marketplace Scope Tiers (Starter / Growth / Custom)
              </CardTitle>
              <CardDescription>
                Pre-fills client tier selection & included revision rounds on the public service
                page.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {packages.map((pkg, idx) => (
                <div key={pkg.tier} className="space-y-2 rounded-xl border p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold tracking-wide uppercase">{pkg.name}</span>
                    <span className="text-muted-foreground">{pkg.revisions} revisions</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Base Price ({currency})</Label>
                      <Input
                        type="number"
                        min={0}
                        className="h-8 text-xs"
                        placeholder="Custom quote"
                        value={
                          pkg.priceMinor !== null && pkg.priceMinor !== undefined
                            ? String(Math.round(pkg.priceMinor / 100))
                            : ""
                        }
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          const priceMinor =
                            val === "" ? null : Math.max(0, Math.round(Number(val) * 100));
                          setPackages((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, priceMinor } : row))
                          );
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Included Revisions</Label>
                      <Select
                        value={String(pkg.revisions)}
                        onValueChange={(v) =>
                          setPackages((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, revisions: Number(v) } : row
                            )
                          )
                        }
                      >
                        <SelectTrigger className="h-8 w-full text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[1, 2, 3, 5, 10].map((r) => (
                            <SelectItem key={r} value={String(r)}>
                              {r} rounds
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* SEO Metadata */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">SEO Metadata</CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={autoFillSeo}>
                Auto-Fill SEO
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="svc-seo-t">SEO Title</Label>
                <Input
                  id="svc-seo-t"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="Title | ELEVANTE"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="svc-seo-d">SEO Description</Label>
                <Textarea
                  id="svc-seo-d"
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                />
              </div>

              {isEditing ? (
                <div className="border-t pt-3">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={handleArchive}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Archive Service
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
