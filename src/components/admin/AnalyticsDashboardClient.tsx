"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Filter, RotateCcw, TrendingUp } from "lucide-react";
import { buildAnalyticsExcelWorkbook } from "@/lib/analytics/excel-export";
import {
  computeFilteredAnalytics,
  type AdminAnalyticsDataset,
  type AnalyticsDatePreset,
} from "@/lib/analytics/summary";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnalyticsCharts } from "./AnalyticsCharts";

const DATE_PRESETS: Array<{ value: AnalyticsDatePreset; label: string }> = [
  { value: "all", label: "All Time" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "custom", label: "Custom Range" },
];

const PROJECT_STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Project Statuses" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "clarification_needed", label: "Clarification Needed" },
  { value: "quoted", label: "Quoted" },
  { value: "quote_accepted", label: "Quote Accepted" },
  { value: "in_progress", label: "In Progress" },
  { value: "review_ready", label: "Review Ready" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function AnalyticsDashboardClient({ dataset }: { dataset: AdminAnalyticsDataset }) {
  const [datePreset, setDatePreset] = useState<AnalyticsDatePreset>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [serviceId, setServiceId] = useState("all");
  const [status, setStatus] = useState("all");
  const [currency, setCurrency] = useState<"ALL" | "INR" | "USD">("ALL");
  const [exportNote, setExportNote] = useState<string | null>(null);

  const report = useMemo(
    () =>
      computeFilteredAnalytics(dataset, {
        datePreset,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        serviceId,
        status,
        currency,
      }),
    [currency, dataset, datePreset, fromDate, serviceId, status, toDate]
  );

  function resetFilters() {
    setDatePreset("all");
    setFromDate("");
    setToDate("");
    setServiceId("all");
    setStatus("all");
    setCurrency("ALL");
    setExportNote(null);
  }

  function handleExportExcel() {
    const bytes = buildAnalyticsExcelWorkbook(report);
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
    link.download = `elevante-analytics-${datePreset}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportNote(
      "Downloaded formatted Excel workbook (.xlsx) with 5 data worksheets and 3 embedded charts."
    );
  }

  const inrPayment = report.paymentsByCurrency.find((p) => p.currency === "INR");
  const usdPayment = report.paymentsByCurrency.find((p) => p.currency === "USD");
  const inrQuote = report.totalsByCurrency.find((q) => q.currency === "INR");
  const usdQuote = report.totalsByCurrency.find((q) => q.currency === "USD");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Business Analytics & Reporting
          </h1>
          <p className="text-muted-foreground text-sm">
            Interactive charts, conversion tracking, payment verification metrics, and
            ready-to-share Excel exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset Filters
          </Button>
          <Button type="button" size="sm" onClick={handleExportExcel}>
            <Download className="mr-1.5 h-4 w-4" />
            Export Excel (.xlsx)
          </Button>
        </div>
      </div>

      {exportNote ? (
        <Alert>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertDescription>{exportNote}</AlertDescription>
        </Alert>
      ) : null}

      {/* Filter Bar */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Filter className="text-primary h-4 w-4" />
            Interactive Analytics Filters
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Time Window</Label>
              <Select
                value={datePreset}
                onValueChange={(v) => setDatePreset(v as AnalyticsDatePreset)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DATE_PRESETS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Service Offering</Label>
              <Select value={serviceId} onValueChange={setServiceId}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  {dataset.services.map((svc) => (
                    <SelectItem key={svc.id} value={svc.id}>
                      {svc.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Project Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_STATUS_FILTER_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Currency View</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as "ALL" | "INR" | "USD")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Currencies (INR + USD)</SelectItem>
                  <SelectItem value="INR">INR Only</SelectItem>
                  <SelectItem value="USD">USD Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {datePreset === "custom" ? (
            <div className="mt-3 grid gap-3 border-t pt-3 sm:grid-cols-2 lg:max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="ana-from" className="text-xs">
                  From Date
                </Label>
                <Input
                  id="ana-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ana-to" className="text-xs">
                  To Date
                </Label>
                <Input
                  id="ana-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Total Enquiries</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{report.funnel.totalEnquiries}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {report.funnel.convertedEnquiries} converted ({report.funnel.conversionRatePct}%)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Filtered Projects</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{report.funnel.totalProjects}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {report.funnel.activeProjects} active · {report.funnel.completedProjects} completed (
            {report.funnel.completionRatePct}%)
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Verified Collected</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {currency === "USD"
                ? formatMoneyMinor(usdPayment?.verifiedMinor ?? 0, "USD")
                : formatMoneyMinor(inrPayment?.verifiedMinor ?? 0, "INR")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {report.funnel.verifiedPaymentsCount} verified · {report.funnel.pendingPaymentsCount}{" "}
            pending review
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Quoted Pipeline</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {currency === "USD"
                ? formatMoneyMinor(usdQuote?.quotedMinor ?? 0, "USD")
                : formatMoneyMinor(inrQuote?.quotedMinor ?? 0, "INR")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Accepted:{" "}
            {currency === "USD"
              ? formatMoneyMinor(usdQuote?.acceptedMinor ?? 0, "USD")
              : formatMoneyMinor(inrQuote?.acceptedMinor ?? 0, "INR")}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Average Quote (AOV)</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {currency === "USD"
                ? formatMoneyMinor(report.funnel.averageQuoteMinorUsd, "USD")
                : formatMoneyMinor(report.funnel.averageQuoteMinorInr, "INR")}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground flex items-center gap-1 text-xs">
            <TrendingUp className="text-accent h-3.5 w-3.5" />
            Non-draft formal quotes
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1.5">
            <CardDescription>Customer Base</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{report.funnel.totalCustomers}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            {report.funnel.activeCustomers} active · {report.funnel.repeatCustomers} repeat VIPs
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <AnalyticsCharts
        monthlySeries={report.monthlySeries}
        funnelSteps={report.funnelSteps}
        serviceBreakdown={report.serviceBreakdown}
        projectsByStatus={report.projectsByStatus}
        activeStatusFilter={status}
        onSelectStatus={setStatus}
      />

      {/* Detailed Drilldown Tables (Mobile Cards + Scrollable Desktop Tables) */}
      <Tabs defaultValue="projects" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="projects">Projects ({report.filteredProjects.length})</TabsTrigger>
          <TabsTrigger value="payments">
            UPI Payments ({report.filteredPayments.length})
          </TabsTrigger>
          <TabsTrigger value="quotes">Quotations ({report.filteredQuotes.length})</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries ({report.filteredEnquiries.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="projects">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Filtered Projects Register</CardTitle>
            </CardHeader>
            <CardContent>
              {report.filteredProjects.length === 0 ? (
                <p className="text-muted-foreground text-sm">No projects match active filters.</p>
              ) : (
                <>
                  <div className="space-y-2.5 md:hidden">
                    {report.filteredProjects.slice(0, 30).map((p) => (
                      <Link
                        key={p.id}
                        href={`/admin/projects/${p.id}`}
                        className="hover:bg-muted/50 block rounded-xl border p-3.5 text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground font-mono text-xs">
                            {p.project_code}
                          </span>
                          <Badge variant="outline" className="capitalize">
                            {p.status.replaceAll("_", " ")}
                          </Badge>
                        </div>
                        <p className="mt-1 font-semibold">{p.title}</p>
                        <p className="text-muted-foreground text-xs">
                          {p.customerName} · {p.serviceTitle} · Rev {p.revisions_used}/
                          {p.revisions_included}
                        </p>
                      </Link>
                    ))}
                  </div>
                  <div className="hidden max-h-[420px] overflow-auto rounded-lg border md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-muted/60 sticky top-0 text-xs uppercase">
                        <tr>
                          <th className="px-3 py-2.5">Code</th>
                          <th className="px-3 py-2.5">Project</th>
                          <th className="px-3 py-2.5">Service</th>
                          <th className="px-3 py-2.5">Client</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Revisions</th>
                          <th className="px-3 py-2.5">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {report.filteredProjects.map((p) => (
                          <tr key={p.id} className="hover:bg-muted/30">
                            <td className="px-3 py-2.5 font-mono text-xs">{p.project_code}</td>
                            <td className="px-3 py-2.5 font-medium">
                              <Link
                                href={`/admin/projects/${p.id}`}
                                className="hover:text-primary hover:underline"
                              >
                                {p.title}
                              </Link>
                            </td>
                            <td className="text-muted-foreground px-3 py-2.5">{p.serviceTitle}</td>
                            <td className="px-3 py-2.5">{p.customerName}</td>
                            <td className="px-3 py-2.5">
                              <Badge variant="outline" className="capitalize">
                                {p.status.replaceAll("_", " ")}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              {p.revisions_used} / {p.revisions_included}
                            </td>
                            <td className="text-muted-foreground px-3 py-2.5 text-xs">
                              {formatShortDate(p.submitted_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">UPI & Payment Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              {report.filteredPayments.length === 0 ? (
                <p className="text-muted-foreground text-sm">No payments match active filters.</p>
              ) : (
                <div className="max-h-[420px] overflow-auto rounded-lg border">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-muted/60 sticky top-0 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Project</th>
                        <th className="px-3 py-2.5">Client</th>
                        <th className="px-3 py-2.5">Milestone</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">UTR / Receipt</th>
                        <th className="px-3 py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {report.filteredPayments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-mono text-xs">{pay.projectCode}</td>
                          <td className="px-3 py-2.5">{pay.customerName}</td>
                          <td className="px-3 py-2.5 capitalize">{pay.milestone}</td>
                          <td className="px-3 py-2.5 font-semibold tabular-nums">
                            {formatMoneyMinor(pay.amount_minor, pay.currency)}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={pay.status === "paid" ? "default" : "secondary"}>
                              {pay.status}
                            </Badge>
                          </td>
                          <td className="text-muted-foreground px-3 py-2.5 font-mono text-xs">
                            {pay.receipt_number || pay.utr_reference || "—"}
                          </td>
                          <td className="text-muted-foreground px-3 py-2.5 text-xs">
                            {formatShortDate(pay.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quotes">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quotations Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              {report.filteredQuotes.length === 0 ? (
                <p className="text-muted-foreground text-sm">No quotations match active filters.</p>
              ) : (
                <div className="max-h-[420px] overflow-auto rounded-lg border">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-muted/60 sticky top-0 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Quote #</th>
                        <th className="px-3 py-2.5">Project</th>
                        <th className="px-3 py-2.5">Client</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Revisions</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {report.filteredQuotes.map((q) => (
                        <tr key={q.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-mono text-xs">{q.quote_number}</td>
                          <td className="px-3 py-2.5">{q.projectCode}</td>
                          <td className="px-3 py-2.5">{q.customerName}</td>
                          <td className="px-3 py-2.5 font-semibold tabular-nums">
                            {formatMoneyMinor(q.total_minor, q.currency)}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">{q.revision_limit}</td>
                          <td className="px-3 py-2.5">
                            <Badge variant="outline" className="capitalize">
                              {q.status.replaceAll("_", " ")}
                            </Badge>
                          </td>
                          <td className="text-muted-foreground px-3 py-2.5 text-xs">
                            {formatShortDate(q.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enquiries">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Enquiries Pipeline</CardTitle>
            </CardHeader>
            <CardContent>
              {report.filteredEnquiries.length === 0 ? (
                <p className="text-muted-foreground text-sm">No enquiries match active filters.</p>
              ) : (
                <div className="max-h-[420px] overflow-auto rounded-lg border">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="bg-muted/60 sticky top-0 text-xs uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Contact</th>
                        <th className="px-3 py-2.5">Subject</th>
                        <th className="px-3 py-2.5">Service Interest</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {report.filteredEnquiries.map((e) => (
                        <tr key={e.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5">
                            <p className="font-medium">{e.name}</p>
                            <p className="text-muted-foreground text-xs">{e.email}</p>
                          </td>
                          <td className="px-3 py-2.5">{e.subject}</td>
                          <td className="text-muted-foreground px-3 py-2.5">
                            {e.service_interest ?? "General"}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="outline" className="capitalize">
                              {e.status.replaceAll("_", " ")}
                            </Badge>
                          </td>
                          <td className="text-muted-foreground px-3 py-2.5 text-xs">
                            {formatShortDate(e.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
