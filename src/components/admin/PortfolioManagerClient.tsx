"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  deletePortfolioProjectAction,
  deleteTestimonialAction,
  togglePortfolioPublishAction,
  upsertPortfolioProjectAction,
  upsertTestimonialAction,
} from "@/actions/portfolio.actions";
import {
  CASE_STUDY_TEMPLATES,
  GOOD_TESTIMONIAL_RATINGS,
  INDUSTRY_OPTIONS,
  TESTIMONIAL_TEMPLATES,
} from "@/lib/admin/presets";
import type { AdminPortfolioClientSource } from "@/lib/services/admin.service";
import type {
  MediaAssetRow,
  PortfolioProjectRow,
  ServiceRow,
  TestimonialRow,
} from "@/lib/services/catalog.service";
import { slugify } from "@/lib/validations/services";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const CUSTOM_INDUSTRY_VALUE = "__custom__";

function normalizeGoodRatingValue(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating)) return "5.0";
  const clamped = Math.max(3, Math.min(5, Math.round(rating * 2) / 2));
  return clamped.toFixed(1);
}

export function PortfolioManagerClient({
  portfolio,
  testimonials,
  services,
  mediaAssets,
  clientSources,
}: {
  portfolio: PortfolioProjectRow[];
  testimonials: TestimonialRow[];
  services: ServiceRow[];
  mediaAssets: MediaAssetRow[];
  clientSources: AdminPortfolioClientSource[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Portfolio Case Study State
  const [pfEditingId, setPfEditingId] = useState<string | null>(null);
  const [pfSourceProjectId, setPfSourceProjectId] = useState("");
  const [pfTemplateId, setPfTemplateId] = useState("");
  const [pfTitle, setPfTitle] = useState("");
  const [pfSlug, setPfSlug] = useState("");
  const [pfServiceId, setPfServiceId] = useState("");
  const [pfClientName, setPfClientName] = useState("");
  const [pfIndustrySelect, setPfIndustrySelect] = useState<string>(INDUSTRY_OPTIONS[0]);
  const [pfCustomIndustry, setPfCustomIndustry] = useState("");
  const [pfSummary, setPfSummary] = useState("");
  const [pfChallenge, setPfChallenge] = useState("");
  const [pfSolution, setPfSolution] = useState("");
  const [pfOutcomesText, setPfOutcomesText] = useState("");
  const [pfTechStackText, setPfTechStackText] = useState("");
  const [pfLiveUrl, setPfLiveUrl] = useState("");
  const [pfCoverMediaId, setPfCoverMediaId] = useState("");
  const [pfOrder, setPfOrder] = useState(0);
  const [pfFeatured, setPfFeatured] = useState(false);
  const [pfPublished, setPfPublished] = useState(false);
  const [pfSeoTitle, setPfSeoTitle] = useState("");
  const [pfSeoDesc, setPfSeoDesc] = useState("");

  // Testimonial State
  const [tEditingId, setTEditingId] = useState<string | null>(null);
  const [tSourceProjectId, setTSourceProjectId] = useState("");
  const [tCustomerId, setTCustomerId] = useState("");
  const [tTemplateId, setTTemplateId] = useState("");
  const [tPortfolioId, setTPortfolioId] = useState("");
  const [tAuthorName, setTAuthorName] = useState("");
  const [tAuthorRole, setTAuthorRole] = useState("");
  const [tCompany, setTCompany] = useState("");
  const [tQuote, setTQuote] = useState("");
  const [tRating, setTRating] = useState<string>("5.0");
  const [tOrder, setTOrder] = useState(0);
  const [tFeatured, setTFeatured] = useState(false);
  const [tPublished, setTPublished] = useState(true);

  const clientReviewsPending = useMemo(
    () => testimonials.filter((t) => !t.is_published && Boolean(t.source_project_id)),
    [testimonials]
  );

  const resolvedIndustry =
    pfIndustrySelect === CUSTOM_INDUSTRY_VALUE ? pfCustomIndustry.trim() : pfIndustrySelect;

  function resetPortfolioForm() {
    setPfEditingId(null);
    setPfSourceProjectId("");
    setPfTemplateId("");
    setPfTitle("");
    setPfSlug("");
    setPfServiceId("");
    setPfClientName("");
    setPfIndustrySelect(INDUSTRY_OPTIONS[0]);
    setPfCustomIndustry("");
    setPfSummary("");
    setPfChallenge("");
    setPfSolution("");
    setPfOutcomesText("");
    setPfTechStackText("");
    setPfLiveUrl("");
    setPfCoverMediaId("");
    setPfOrder(0);
    setPfFeatured(false);
    setPfPublished(false);
    setPfSeoTitle("");
    setPfSeoDesc("");
  }

  function loadPortfolioItem(p: PortfolioProjectRow) {
    setPfEditingId(p.id);
    setPfSourceProjectId("");
    setPfTemplateId("");
    setPfTitle(p.title);
    setPfSlug(p.slug);
    setPfServiceId(p.service_id ?? "");
    setPfClientName(p.client_name ?? "");
    const ind = p.industry ?? INDUSTRY_OPTIONS[0];
    if ((INDUSTRY_OPTIONS as readonly string[]).includes(ind)) {
      setPfIndustrySelect(ind);
      setPfCustomIndustry("");
    } else {
      setPfIndustrySelect(CUSTOM_INDUSTRY_VALUE);
      setPfCustomIndustry(ind);
    }
    setPfSummary(p.summary);
    setPfChallenge(p.challenge ?? "");
    setPfSolution(p.solution ?? "");
    setPfOutcomesText(Array.isArray(p.outcomes) ? (p.outcomes as string[]).join("\n") : "");
    setPfTechStackText((p.tech_stack ?? []).join(", "));
    setPfLiveUrl(p.live_url ?? "");
    setPfCoverMediaId(p.cover_media_id ?? "");
    setPfOrder(p.display_order);
    setPfFeatured(p.is_featured);
    setPfPublished(p.is_published);
    setPfSeoTitle(p.seo_title ?? "");
    setPfSeoDesc(p.seo_description ?? "");
  }

  function handleSelectClientSourceForCaseStudy(projectId: string) {
    if (projectId === "__none__") {
      setPfSourceProjectId("");
      return;
    }
    const src = clientSources.find((c) => c.projectId === projectId);
    if (!src) return;

    setPfSourceProjectId(src.projectId);
    setPfServiceId(src.serviceId);
    setPfTitle(src.title);
    setPfSlug(slugify(src.title));
    setPfClientName(src.companyName || src.customerName);
    setPfSummary(src.summary.replace(/\s+/g, " ").trim().slice(0, 460));
    if (src.techStack.length > 0) {
      setPfTechStackText(src.techStack.join(", "));
    }
    if (src.deliverables.length > 0 && !pfOutcomesText.trim()) {
      setPfOutcomesText(src.deliverables.join("\n"));
    }
    setPfSeoTitle(`${src.title} | ELEVANTE Case Study`.slice(0, 110));
    setPfSeoDesc(src.summary.replace(/\s+/g, " ").trim().slice(0, 155));
    setNotice(`Auto-filled brief details from ${src.projectCode} (${src.customerName}).`);
  }

  function handleApplyCaseStudyTemplate(templateId: string) {
    if (templateId === "__none__") {
      setPfTemplateId("");
      return;
    }
    const tpl = CASE_STUDY_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;

    setPfTemplateId(tpl.id);
    setPfIndustrySelect(tpl.industry);
    setPfCustomIndustry("");
    setPfChallenge(tpl.challenge);
    setPfSolution(tpl.solution);
    setPfOutcomesText(tpl.outcomes.join("\n"));
    if (!pfTechStackText.trim()) {
      setPfTechStackText(tpl.techStack.join(", "));
    }
    setNotice(`Applied "${tpl.label}" template — customize specific client results if needed.`);
  }

  function generateCaseStudySeo() {
    if (!pfTitle.trim()) return;
    setPfSeoTitle(`${pfTitle.trim()} — ${resolvedIndustry} Case Study | ELEVANTE`.slice(0, 115));
    setPfSeoDesc(
      (
        pfSummary.trim() ||
        `${pfTitle.trim()} engineered by ELEVANTE for ${pfClientName || "enterprise clients"}.`
      ).slice(0, 155)
    );
  }

  function resetTestimonialForm() {
    setTEditingId(null);
    setTSourceProjectId("");
    setTCustomerId("");
    setTTemplateId("");
    setTPortfolioId("");
    setTAuthorName("");
    setTAuthorRole("");
    setTCompany("");
    setTQuote("");
    setTRating("5.0");
    setTOrder(0);
    setTFeatured(false);
    setTPublished(true);
  }

  function loadTestimonial(t: TestimonialRow) {
    setTEditingId(t.id);
    setTSourceProjectId(t.source_project_id ?? "");
    setTCustomerId(t.customer_id ?? "");
    setTTemplateId("");
    setTPortfolioId(t.portfolio_project_id ?? "");
    setTAuthorName(t.author_name);
    setTAuthorRole(t.author_role ?? "");
    setTCompany(t.company ?? "");
    setTQuote(t.quote);
    setTRating(normalizeGoodRatingValue(t.rating));
    setTOrder(t.display_order);
    setTFeatured(t.is_featured);
    setTPublished(t.is_published);
  }

  function handleSelectClientForTestimonial(projectId: string) {
    if (projectId === "__none__") {
      setTSourceProjectId("");
      setTCustomerId("");
      return;
    }
    const src = clientSources.find((c) => c.projectId === projectId);
    if (!src) return;

    setTSourceProjectId(src.projectId);
    setTCustomerId(src.customerId);
    setTAuthorName(src.customerName);
    setTCompany(src.companyName ?? "");
    if (src.jobTitle) {
      setTAuthorRole(src.jobTitle);
    }
    if (src.existingCaseStudyId && !tPortfolioId) {
      setTPortfolioId(src.existingCaseStudyId);
    }
    if (tTemplateId) {
      const tpl = TESTIMONIAL_TEMPLATES.find((x) => x.id === tTemplateId);
      if (tpl) {
        setTQuote(tpl.quoteTemplate.replace("{service}", src.serviceTitle));
      }
    }
    setNotice(`Auto-fetched client details for ${src.customerName} (${src.projectCode}).`);
  }

  function handleApplyTestimonialTemplate(templateId: string) {
    if (templateId === "__none__") {
      setTTemplateId("");
      return;
    }
    const tpl = TESTIMONIAL_TEMPLATES.find((x) => x.id === templateId);
    if (!tpl) return;

    setTTemplateId(tpl.id);
    const linkedSource = clientSources.find((c) => c.projectId === tSourceProjectId);
    const serviceName = linkedSource?.serviceTitle || "digital engineering project";
    setTQuote(tpl.quoteTemplate.replace("{service}", serviceName));
    if (!tAuthorRole.trim()) {
      setTAuthorRole(tpl.defaultRole);
    }
    setTRating(tpl.recommendedRating);
    setNotice(`Applied "${tpl.label}" template cleanly.`);
  }

  async function savePortfolioProject(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("save_pf");
    setError(null);
    setNotice(null);
    try {
      const res = await upsertPortfolioProjectAction({
        id: pfEditingId ?? undefined,
        serviceId: pfServiceId || undefined,
        sourceProjectId: pfSourceProjectId || undefined,
        title: pfTitle,
        slug: pfSlug,
        clientName: pfClientName,
        industry: resolvedIndustry,
        summary: pfSummary,
        challenge: pfChallenge,
        solution: pfSolution,
        outcomes: pfOutcomesText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        techStack: pfTechStackText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        liveUrl: pfLiveUrl,
        coverMediaId: pfCoverMediaId || undefined,
        displayOrder: pfOrder,
        isFeatured: pfFeatured,
        isPublished: pfPublished,
        seoTitle: pfSeoTitle,
        seoDescription: pfSeoDesc,
      });

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      setNotice(pfEditingId ? "Case study updated." : "Case study saved.");
      resetPortfolioForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function togglePublish(p: PortfolioProjectRow) {
    setBusyKey(`pub:${p.id}`);
    setError(null);
    try {
      const res = await togglePortfolioPublishAction(p.id, p.slug, !p.is_published);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function removePortfolio(p: PortfolioProjectRow) {
    setBusyKey(`del_pf:${p.id}`);
    setError(null);
    try {
      const res = await deletePortfolioProjectAction(p.id, p.slug);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      if (pfEditingId === p.id) resetPortfolioForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function saveTestimonial(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("save_test");
    setError(null);
    setNotice(null);
    try {
      const res = await upsertTestimonialAction({
        id: tEditingId ?? undefined,
        portfolioProjectId: tPortfolioId || undefined,
        sourceProjectId: tSourceProjectId || undefined,
        customerId: tCustomerId || undefined,
        authorName: tAuthorName,
        authorRole: tAuthorRole,
        company: tCompany,
        quote: tQuote,
        rating: Number(tRating),
        displayOrder: tOrder,
        isFeatured: tFeatured,
        isPublished: tPublished,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(tEditingId ? "Testimonial updated." : "Testimonial saved.");
      resetTestimonialForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function removeTestimonial(id: string) {
    setBusyKey(`del_t:${id}`);
    setError(null);
    try {
      const res = await deleteTestimonialAction(id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      if (tEditingId === id) resetTestimonialForm();
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Portfolio Case Studies & Testimonials
        </h1>
        <p className="text-muted-foreground text-sm">
          Auto-fill from completed client projects, apply curated templates, and curate verified
          3.0–5.0★ client reviews.
        </p>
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

      <Tabs defaultValue="portfolio" className="space-y-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="portfolio">Case Studies ({portfolio.length})</TabsTrigger>
          <TabsTrigger value="testimonials">
            Client Testimonials ({testimonials.length})
            {clientReviewsPending.length > 0 ? (
              <Badge variant="secondary" className="ml-1.5 px-1.5 text-[10px]">
                {clientReviewsPending.length} draft
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: CASE STUDIES */}
        <TabsContent value="portfolio">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="h-fit lg:col-span-6">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">
                    {pfEditingId ? "Edit Case Study" : "Quick-Create Case Study"}
                  </CardTitle>
                  <CardDescription>
                    Pick a client project to auto-fill details, then apply a structure template.
                  </CardDescription>
                </div>
                {pfEditingId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetPortfolioForm}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    New
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent>
                <form onSubmit={savePortfolioProject} className="space-y-4">
                  {/* Auto-fetch Client Project + Template Picker */}
                  <div className="bg-muted/35 grid gap-3 rounded-xl border p-3.5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5 text-xs font-semibold">
                        <Sparkles className="text-primary h-3.5 w-3.5" />
                        Auto-Fill from Client Project
                      </Label>
                      <Select
                        value={pfSourceProjectId || "__none__"}
                        onValueChange={handleSelectClientSourceForCaseStudy}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose a project..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Manual entry</SelectItem>
                          {clientSources.map((src) => (
                            <SelectItem key={src.projectId} value={src.projectId}>
                              {src.projectCode} · {src.customerName} ({src.serviceTitle})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5 text-xs font-semibold">
                        <Wand2 className="text-accent h-3.5 w-3.5" />
                        Apply Story Template
                      </Label>
                      <Select
                        value={pfTemplateId || "__none__"}
                        onValueChange={handleApplyCaseStudyTemplate}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a narrative template..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Choose template...</SelectItem>
                          {CASE_STUDY_TEMPLATES.map((tpl) => (
                            <SelectItem key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-title">Project Title</Label>
                      <Input
                        id="pf-title"
                        value={pfTitle}
                        onChange={(e) => {
                          setPfTitle(e.target.value);
                          if (!pfEditingId) setPfSlug(slugify(e.target.value));
                        }}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-slug">URL Slug</Label>
                      <Input
                        id="pf-slug"
                        value={pfSlug}
                        onChange={(e) => setPfSlug(slugify(e.target.value))}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-client">Client Name</Label>
                      <Input
                        id="pf-client"
                        value={pfClientName}
                        onChange={(e) => setPfClientName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Industry Sector</Label>
                      <Select value={pfIndustrySelect} onValueChange={setPfIndustrySelect}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {INDUSTRY_OPTIONS.map((ind) => (
                            <SelectItem key={ind} value={ind}>
                              {ind}
                            </SelectItem>
                          ))}
                          <SelectItem value={CUSTOM_INDUSTRY_VALUE}>Other Industry...</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Linked Service</Label>
                      <Select
                        value={pfServiceId || "__none__"}
                        onValueChange={(v) => setPfServiceId(v === "__none__" ? "" : v)}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="None" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">None</SelectItem>
                          {services.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {pfIndustrySelect === CUSTOM_INDUSTRY_VALUE ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-custom-ind">Custom Industry Label</Label>
                      <Input
                        id="pf-custom-ind"
                        value={pfCustomIndustry}
                        onChange={(e) => setPfCustomIndustry(e.target.value)}
                        placeholder="e.g. Logistics & Supply Chain"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <Label htmlFor="pf-summary">Executive Summary</Label>
                    <Textarea
                      id="pf-summary"
                      rows={2}
                      value={pfSummary}
                      onChange={(e) => setPfSummary(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-challenge">Challenge (Template or Custom)</Label>
                      <Textarea
                        id="pf-challenge"
                        rows={3}
                        value={pfChallenge}
                        onChange={(e) => setPfChallenge(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-solution">Solution Architecture</Label>
                      <Textarea
                        id="pf-solution"
                        rows={3}
                        value={pfSolution}
                        onChange={(e) => setPfSolution(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-outcomes">Outcomes (One per line)</Label>
                      <Textarea
                        id="pf-outcomes"
                        rows={3}
                        value={pfOutcomesText}
                        onChange={(e) => setPfOutcomesText(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-stack">Tech Stack (Comma separated)</Label>
                      <Input
                        id="pf-stack"
                        value={pfTechStackText}
                        onChange={(e) => setPfTechStackText(e.target.value)}
                        placeholder="Next.js, TypeScript, Cloudflare D1"
                      />
                      <div className="space-y-1.5 pt-2">
                        <Label>Cover Media Asset</Label>
                        <Select
                          value={pfCoverMediaId || "__none__"}
                          onValueChange={(v) => setPfCoverMediaId(v === "__none__" ? "" : v)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="No Cover Selected" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">No Cover Selected</SelectItem>
                            {mediaAssets.map((m) => (
                              <SelectItem key={m.id} value={m.id}>
                                {m.file_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="pf-url">Live Deployment URL</Label>
                      <Input
                        id="pf-url"
                        value={pfLiveUrl}
                        onChange={(e) => setPfLiveUrl(e.target.value)}
                        placeholder="https://example.com"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="pf-seo">SEO Title</Label>
                        <button
                          type="button"
                          onClick={generateCaseStudySeo}
                          className="text-primary text-xs font-medium hover:underline"
                        >
                          Auto-Fill SEO
                        </button>
                      </div>
                      <Input
                        id="pf-seo"
                        value={pfSeoTitle}
                        onChange={(e) => setPfSeoTitle(e.target.value)}
                        placeholder="Title | ELEVANTE Case Study"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Featured</span>
                      <Switch checked={pfFeatured} onCheckedChange={setPfFeatured} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Published</span>
                      <Switch checked={pfPublished} onCheckedChange={setPfPublished} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-1.5">
                      <span className="text-xs font-medium">Order</span>
                      <Input
                        type="number"
                        className="h-7 w-16 text-xs"
                        value={pfOrder}
                        onChange={(e) => setPfOrder(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={busyKey !== null} className="w-full">
                    <Save className="mr-2 h-4 w-4" />
                    {busyKey === "save_pf"
                      ? "Saving..."
                      : pfEditingId
                        ? "Update Case Study"
                        : "Create Case Study"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle className="text-lg">
                  Showcase Case Studies ({portfolio.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="max-h-[760px] space-y-3 overflow-y-auto pr-1">
                {portfolio.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    No portfolio case studies created yet.
                  </p>
                ) : (
                  portfolio.map((p) => (
                    <div key={p.id} className="space-y-2 rounded-xl border p-4 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{p.title}</p>
                            <Badge variant={p.is_published ? "default" : "secondary"}>
                              {p.is_published ? "Published" : "Draft"}
                            </Badge>
                            {p.is_featured ? <Badge variant="outline">Featured</Badge> : null}
                          </div>
                          <p className="text-muted-foreground text-xs">
                            {p.client_name || "Agency Showcase"} · {p.industry || "Digital"} ·
                            /portfolio/{p.slug}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => loadPortfolioItem(p)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={busyKey !== null}
                            onClick={() => togglePublish(p)}
                            title={p.is_published ? "Unpublish" : "Publish"}
                          >
                            {p.is_published ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={busyKey !== null}
                            onClick={() => removePortfolio(p)}
                            title="Delete case study"
                          >
                            <Trash2 className="text-destructive h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-muted-foreground line-clamp-2 text-xs">{p.summary}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: TESTIMONIALS */}
        <TabsContent value="testimonials">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="h-fit lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">
                    {tEditingId ? "Edit Testimonial" : "Smart Testimonial Builder"}
                  </CardTitle>
                  <CardDescription>
                    Auto-fetch verified client details & apply curated 3.0★–5.0★ (0.5 step)
                    templates.
                  </CardDescription>
                </div>
                {tEditingId ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetTestimonialForm}>
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    New
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent>
                <form onSubmit={saveTestimonial} className="space-y-4">
                  <div className="bg-muted/35 space-y-3 rounded-xl border p-3.5">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5 text-xs font-semibold">
                        <Sparkles className="text-primary h-3.5 w-3.5" />
                        Auto-Fetch Client from Project
                      </Label>
                      <Select
                        value={tSourceProjectId || "__none__"}
                        onValueChange={handleSelectClientForTestimonial}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose client / completed project..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Manual author entry</SelectItem>
                          {clientSources.map((src) => (
                            <SelectItem key={src.projectId} value={src.projectId}>
                              {src.customerName} · {src.projectCode} ({src.serviceTitle})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1.5 text-xs font-semibold">
                        <Wand2 className="text-accent h-3.5 w-3.5" />
                        Pre-Written Review Template
                      </Label>
                      <Select
                        value={tTemplateId || "__none__"}
                        onValueChange={handleApplyTestimonialTemplate}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a curated template..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">Write manually</SelectItem>
                          {TESTIMONIAL_TEMPLATES.map((tpl) => (
                            <SelectItem key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="t-author">Author Name</Label>
                      <Input
                        id="t-author"
                        value={tAuthorName}
                        onChange={(e) => setTAuthorName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Verified Good Rating (3.0★ – 5.0★)</Label>
                      <Select value={tRating} onValueChange={setTRating}>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {GOOD_TESTIMONIAL_RATINGS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="t-role">Author Role</Label>
                      <Input
                        id="t-role"
                        value={tAuthorRole}
                        onChange={(e) => setTAuthorRole(e.target.value)}
                        placeholder="Founder & CEO"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="t-company">Company</Label>
                      <Input
                        id="t-company"
                        value={tCompany}
                        onChange={(e) => setTCompany(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="t-quote">Testimonial Quote</Label>
                    <Textarea
                      id="t-quote"
                      rows={4}
                      value={tQuote}
                      onChange={(e) => setTQuote(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Link to Case Study (Optional)</Label>
                    <Select
                      value={tPortfolioId || "__none__"}
                      onValueChange={(v) => setTPortfolioId(v === "__none__" ? "" : v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Standalone Testimonial" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Standalone Testimonial</SelectItem>
                        {portfolio.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Featured</span>
                      <Switch checked={tFeatured} onCheckedChange={setTFeatured} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-xs font-medium">Published</span>
                      <Switch checked={tPublished} onCheckedChange={setTPublished} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border px-3 py-1.5">
                      <span className="text-xs font-medium">Order</span>
                      <Input
                        type="number"
                        className="h-7 w-16 text-xs"
                        value={tOrder}
                        onChange={(e) => setTOrder(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={busyKey !== null} className="w-full">
                    <Save className="mr-2 h-4 w-4" />
                    {busyKey === "save_test"
                      ? "Saving..."
                      : tEditingId
                        ? "Update Testimonial"
                        : "Save Testimonial"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="text-lg">
                  Saved & Client-Submitted Reviews ({testimonials.length})
                </CardTitle>
                <CardDescription>
                  Verified client submissions arrive as drafts for moderation before going live.
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-[760px] space-y-3 overflow-y-auto pr-1">
                {testimonials.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No testimonials recorded yet.</p>
                ) : (
                  testimonials.map((t) => (
                    <div key={t.id} className="space-y-2 rounded-xl border p-4 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{t.author_name}</p>
                            {t.rating ? (
                              <Badge variant="outline" className="gap-1 text-xs">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                {Number(t.rating).toFixed(1)}
                              </Badge>
                            ) : null}
                            <Badge variant={t.is_published ? "default" : "secondary"}>
                              {t.is_published ? "Published" : "Pending Draft"}
                            </Badge>
                            {t.source_project_id ? (
                              <Badge variant="outline" className="text-[10px]">
                                Client Verified
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-muted-foreground text-xs">
                            {[t.author_role, t.company].filter(Boolean).join(" · ") || "Client"}
                          </p>
                        </div>

                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => loadTestimonial(t)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={busyKey !== null}
                            onClick={() => removeTestimonial(t.id)}
                          >
                            <Trash2 className="text-destructive h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-muted-foreground text-xs italic">“{t.quote}”</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
