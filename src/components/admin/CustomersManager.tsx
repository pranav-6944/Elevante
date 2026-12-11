"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { generateCustomerRecoveryLinkAction } from "@/actions/admin-gov.actions";
import { toggleCustomerActiveAction } from "@/actions/admin-ops.actions";
import {
  summarizeAndFilterCustomers,
  type CustomerSegment,
  type CustomerSegmentFilter,
  type CustomerSortKey,
  type EnrichedAdminCustomer,
} from "@/lib/analytics/customers";
import { buildCustomersExcelWorkbook } from "@/lib/analytics/excel-export";
import { formatMoneyMinor, formatShortDate } from "@/lib/utils/format";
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

const SEGMENT_BADGE_MAP: Record<
  CustomerSegment,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  repeat_vip: { label: "Repeat VIP", variant: "default" },
  active_client: { label: "Active Client", variant: "secondary" },
  prospect: { label: "Prospect", variant: "outline" },
  inactive: { label: "Deactivated", variant: "destructive" },
};

const SEGMENT_FILTER_OPTIONS: Array<{ value: CustomerSegmentFilter; label: string }> = [
  { value: "all", label: "All Customer Segments" },
  { value: "repeat_vip", label: "Repeat VIPs (2+ Projects)" },
  { value: "active_projects", label: "With Active Projects" },
  { value: "prospect", label: "Prospects (0 Briefs)" },
  { value: "deactivated", label: "Deactivated Accounts" },
];

const SORT_OPTIONS: Array<{ value: CustomerSortKey; label: string }> = [
  { value: "spent_desc", label: "Sort: Highest Verified Spend" },
  { value: "projects_desc", label: "Sort: Most Projects" },
  { value: "recent_desc", label: "Sort: Newest Joined" },
  { value: "name_asc", label: "Sort: Name (A–Z)" },
];

export function CustomersManager({
  customers,
  isSuperAdmin = false,
}: {
  customers: EnrichedAdminCustomer[];
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<CustomerSegmentFilter>("all");
  const [sortBy, setSortBy] = useState<CustomerSortKey>("spent_desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [recoveryUrl, setRecoveryUrl] = useState<{
    email: string;
    url: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { filtered, analytics } = useMemo(
    () =>
      summarizeAndFilterCustomers({
        customers,
        query,
        segmentFilter,
        sortBy,
      }),
    [customers, query, segmentFilter, sortBy]
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId]
  );

  async function toggleStatus(c: EnrichedAdminCustomer) {
    setBusyId(c.id);
    setError(null);
    setNotice(null);
    try {
      const res = await toggleCustomerActiveAction(c.id, !c.is_active);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setNotice(
        c.is_active
          ? `Deactivated portal access for ${c.full_name}.`
          : `Reactivated portal access for ${c.full_name}.`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function createRecoveryLink(c: EnrichedAdminCustomer) {
    setBusyId(`rec:${c.id}`);
    setError(null);
    setNotice(null);
    setCopied(false);
    try {
      const res = await generateCustomerRecoveryLinkAction(c.id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setRecoveryUrl({
        email: res.data.email,
        url: res.data.recoveryUrl,
        expiresAt: res.data.expiresAt,
      });
    } finally {
      setBusyId(null);
    }
  }

  async function copyRecovery() {
    if (!recoveryUrl) return;
    await navigator.clipboard.writeText(recoveryUrl.url);
    setCopied(true);
  }

  function exportCustomersExcel() {
    const bytes = buildCustomersExcelWorkbook(filtered);
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `elevante-customers-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${filtered.length} customer records to Excel (.xlsx).`);
  }

  const maxSegCount = Math.max(1, analytics.totalCustomers);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Customer Management</h1>
          <p className="text-muted-foreground text-sm">
            Customer intelligence, lifetime spend analytics, verification status, recovery support,
            and Excel exports.
          </p>
        </div>

        <Button type="button" size="sm" onClick={exportCustomersExcel}>
          <Download className="mr-1.5 h-4 w-4" />
          Export Directory (.xlsx)
        </Button>
      </div>

      {/* Customer Analytics KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Total Customers</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.totalCustomers}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {analytics.activeCustomers} active · {analytics.verifiedCustomers} verified email
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Repeat VIP Clients</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.repeatClients}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Customers with 2+ projects
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Active Workspaces</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{analytics.withActiveProjects}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Clients currently in delivery
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Collected Revenue (INR)</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatMoneyMinor(analytics.totalPaidInrMinor, "INR")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Verified UPI settlements
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Collected Revenue (USD)</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatMoneyMinor(analytics.totalPaidUsdMinor, "USD")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            International settlements
          </CardContent>
        </Card>
      </div>

      {/* Segment Breakdown Visual Bar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Customer Segment Distribution</CardTitle>
          <CardDescription>
            Click a segment card to filter the directory table below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                key: "repeat_vip" as CustomerSegmentFilter,
                label: analytics.segmentCounts[0]?.label ?? "Repeat VIP",
                count: analytics.segmentCounts[0]?.count ?? 0,
                color: "bg-[#319C78]",
              },
              {
                key: "active_projects" as CustomerSegmentFilter,
                label: analytics.segmentCounts[1]?.label ?? "Single-Project Client",
                count: analytics.segmentCounts[1]?.count ?? 0,
                color: "bg-[#245B70]",
              },
              {
                key: "prospect" as CustomerSegmentFilter,
                label: analytics.segmentCounts[2]?.label ?? "Registered Prospect",
                count: analytics.segmentCounts[2]?.count ?? 0,
                color: "bg-amber-500",
              },
              {
                key: "deactivated" as CustomerSegmentFilter,
                label: analytics.segmentCounts[3]?.label ?? "Deactivated",
                count: analytics.segmentCounts[3]?.count ?? 0,
                color: "bg-destructive",
              },
            ].map((seg) => {
              const pct = Math.round((seg.count / maxSegCount) * 100);
              const active = segmentFilter === seg.key;
              return (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => setSegmentFilter(active ? "all" : seg.key)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    active ? "border-primary bg-primary/5" : "hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span>{seg.label}</span>
                    <span className="font-bold tabular-nums">{seg.count}</span>
                  </div>
                  <div className="bg-muted mt-2 h-2 w-full overflow-hidden rounded-full">
                    <div
                      className={`h-full rounded-full ${seg.color}`}
                      style={{ width: `${Math.max(seg.count > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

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

      {recoveryUrl ? (
        <Alert>
          <KeyRound className="h-4 w-4" />
          <AlertDescription className="space-y-2">
            <p className="font-medium">
              Single-use password recovery link for {recoveryUrl.email} (expires{" "}
              {new Date(recoveryUrl.expiresAt).toLocaleTimeString()}):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="bg-muted max-w-full overflow-x-auto rounded px-2 py-1 text-xs">
                {recoveryUrl.url}
              </code>
              <Button type="button" size="sm" variant="outline" onClick={copyRecovery}>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy Link"}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cust-search" className="text-xs">
                Search Customers
              </Label>
              <div className="relative">
                <Search className="text-muted-foreground absolute top-2.5 left-3 h-4 w-4" />
                <Input
                  id="cust-search"
                  placeholder="Name, email, company, phone..."
                  className="pl-9"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Filter by Segment</Label>
              <Select
                value={segmentFilter}
                onValueChange={(v) => setSegmentFilter(v as CustomerSegmentFilter)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SEGMENT_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Sort Directory</Label>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as CustomerSortKey)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content + Dossier Drawer Grid */}
      <div className={`grid gap-6 ${selectedCustomer ? "lg:grid-cols-3" : ""}`}>
        <Card className={selectedCustomer ? "lg:col-span-2" : ""}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Customer Directory ({filtered.length} of {customers.length})
                </CardTitle>
                <CardDescription>
                  Verified customers are isolated from Staff & Admin governance under Team & Role.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <div className="py-10 text-center">
                <Users className="text-muted-foreground/40 mx-auto h-8 w-8" />
                <p className="text-muted-foreground mt-2 text-sm">
                  No customers matched your search or filter.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card Stack */}
                <div className="space-y-3 md:hidden">
                  {filtered.map((c) => {
                    const segMeta = SEGMENT_BADGE_MAP[c.segment];
                    return (
                      <div key={c.id} className="space-y-2.5 rounded-xl border p-3.5 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{c.full_name}</p>
                            <p className="text-muted-foreground truncate text-xs">{c.email}</p>
                            {c.company_name ? (
                              <p className="text-muted-foreground text-xs">{c.company_name}</p>
                            ) : null}
                          </div>
                          <Badge variant={segMeta.variant}>{segMeta.label}</Badge>
                        </div>

                        <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                          <span>{c.is_verified ? "Verified email" : "Unverified email"}</span>
                          <span>
                            Projects: <strong className="text-foreground">{c.projectCount}</strong>{" "}
                            ({c.activeProjectsCount} active)
                          </span>
                          <span>
                            Paid:{" "}
                            <strong className="text-foreground">
                              {formatMoneyMinor(c.totalPaidMinorInr, "INR")}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedId(c.id)}
                          >
                            <Eye className="mr-1 h-3.5 w-3.5" />
                            Dossier
                          </Button>
                          {isSuperAdmin && c.is_active ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId !== null}
                              onClick={() => createRecoveryLink(c)}
                            >
                              <KeyRound className="mr-1 h-3.5 w-3.5" />
                              Recovery
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant={c.is_active ? "outline" : "default"}
                            disabled={busyId !== null}
                            onClick={() => toggleStatus(c)}
                          >
                            {c.is_active ? "Deactivate" : "Reactivate"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Scrollable Directory Table */}
                <div className="hidden max-h-[540px] overflow-auto rounded-lg border md:block">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-muted/60 sticky top-0 z-10 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Customer</th>
                        <th className="px-3 py-2.5">Segment</th>
                        <th className="px-3 py-2.5">Auth</th>
                        <th className="px-3 py-2.5">Projects</th>
                        <th className="px-3 py-2.5">Paid Spend</th>
                        <th className="px-3 py-2.5">Joined</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filtered.map((c) => {
                        const segMeta = SEGMENT_BADGE_MAP[c.segment];
                        const isSelected = selectedId === c.id;
                        return (
                          <tr
                            key={c.id}
                            className={`transition-colors ${
                              isSelected ? "bg-primary/5" : "hover:bg-muted/30"
                            }`}
                          >
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedId(c.id)}
                                className="text-left hover:underline"
                              >
                                <p className="font-semibold">{c.full_name}</p>
                              </button>
                              <p className="text-muted-foreground text-xs">{c.email}</p>
                              {c.company_name ? (
                                <p className="text-muted-foreground text-[11px]">
                                  {c.company_name}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge variant={segMeta.variant}>{segMeta.label}</Badge>
                            </td>
                            <td className="px-3 py-2.5 text-xs">
                              {c.is_verified ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Verified
                                </span>
                              ) : (
                                <span className="text-muted-foreground inline-flex items-center gap-1">
                                  <ShieldAlert className="h-3.5 w-3.5" />
                                  Pending
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-xs tabular-nums">
                              <span className="font-semibold">{c.projectCount} total</span>
                              {c.activeProjectsCount > 0 ? (
                                <p className="text-emerald-700">{c.activeProjectsCount} active</p>
                              ) : null}
                            </td>
                            <td className="px-3 py-2.5 text-xs font-medium tabular-nums">
                              <div>{formatMoneyMinor(c.totalPaidMinorInr, "INR")}</div>
                              {c.totalPaidMinorUsd > 0 ? (
                                <div className="text-muted-foreground">
                                  {formatMoneyMinor(c.totalPaidMinorUsd, "USD")}
                                </div>
                              ) : null}
                            </td>
                            <td className="text-muted-foreground px-3 py-2.5 text-xs">
                              {formatShortDate(c.created_at)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={isSelected ? "default" : "outline"}
                                  onClick={() => setSelectedId(isSelected ? null : c.id)}
                                >
                                  Dossier
                                </Button>
                                {isSuperAdmin && c.is_active ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={busyId !== null}
                                    onClick={() => createRecoveryLink(c)}
                                    title="Generate single-use 1h password reset link"
                                  >
                                    <KeyRound className="h-3.5 w-3.5" />
                                  </Button>
                                ) : null}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={c.is_active ? "outline" : "default"}
                                  disabled={busyId !== null}
                                  onClick={() => toggleStatus(c)}
                                >
                                  {c.is_active ? "Deactivate" : "Reactivate"}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Customer Dossier Side Panel */}
        {selectedCustomer ? (
          <Card className="h-fit">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-lg">{selectedCustomer.full_name}</CardTitle>
                <CardDescription>{selectedCustomer.email}</CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setSelectedId(null)}
                aria-label="Close customer dossier"
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant={SEGMENT_BADGE_MAP[selectedCustomer.segment].variant}>
                  {SEGMENT_BADGE_MAP[selectedCustomer.segment].label}
                </Badge>
                <Badge variant={selectedCustomer.is_verified ? "default" : "outline"}>
                  {selectedCustomer.is_verified ? "Verified Account" : "Email Unverified"}
                </Badge>
              </div>

              <div className="bg-muted/40 grid grid-cols-2 gap-3 rounded-xl border p-3 text-xs">
                <div>
                  <span className="text-muted-foreground block">Company</span>
                  <span className="font-medium">{selectedCustomer.company_name || "Not set"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Phone</span>
                  <span className="font-medium">{selectedCustomer.phone || "Not set"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Total Quoted (INR)</span>
                  <span className="font-semibold">
                    {formatMoneyMinor(selectedCustomer.totalQuotedMinorInr, "INR")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Total Paid (INR)</span>
                  <span className="font-semibold text-emerald-700">
                    {formatMoneyMinor(selectedCustomer.totalPaidMinorInr, "INR")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Enquiries Sent</span>
                  <span className="font-medium">{selectedCustomer.enquiryCount}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Completed Projects</span>
                  <span className="font-medium">{selectedCustomer.completedProjectsCount}</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wider uppercase">
                  Linked Projects ({selectedCustomer.projects.length})
                </p>
                {selectedCustomer.projects.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    This registered customer has not submitted a project brief yet.
                  </p>
                ) : (
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                    {selectedCustomer.projects.map((p) => (
                      <Link
                        key={p.id}
                        href={`/admin/projects/${p.id}`}
                        className="hover:bg-muted/50 flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{p.title}</p>
                          <p className="text-muted-foreground truncate">
                            {p.project_code} · {p.serviceTitle}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant="outline" className="capitalize">
                            {p.status.replaceAll("_", " ")}
                          </Badge>
                          <ExternalLink className="text-muted-foreground h-3 w-3" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-3">
                {isSuperAdmin && selectedCustomer.is_active ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => createRecoveryLink(selectedCustomer)}
                  >
                    <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                    Recovery Link
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant={selectedCustomer.is_active ? "outline" : "default"}
                  disabled={busyId !== null}
                  onClick={() => toggleStatus(selectedCustomer)}
                >
                  {selectedCustomer.is_active ? "Deactivate" : "Reactivate"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
