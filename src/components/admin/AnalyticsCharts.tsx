"use client";

import { useState } from "react";
import type {
  AnalyticsStatusCount,
  FunnelStepPoint,
  MonthlyAnalyticsPoint,
  ServiceDemandPoint,
} from "@/lib/analytics/summary";
import { formatMoneyMinor } from "@/lib/utils/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_COLORS: Record<string, string> = {
  submitted: "#2563EB",
  under_review: "#0284C7",
  clarification_needed: "#D97706",
  quoted: "#7C3AED",
  quote_accepted: "#0D9488",
  in_progress: "#245B70",
  review_ready: "#10B981",
  completed: "#319C78",
  cancelled: "#EF4444",
};

function formatStatusLabel(status: string): string {
  return status.replaceAll("_", " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

export function AnalyticsCharts({
  monthlySeries,
  funnelSteps,
  serviceBreakdown,
  projectsByStatus,
  activeStatusFilter,
  onSelectStatus,
}: {
  monthlySeries: MonthlyAnalyticsPoint[];
  funnelSteps: FunnelStepPoint[];
  serviceBreakdown: ServiceDemandPoint[];
  projectsByStatus: AnalyticsStatusCount[];
  activeStatusFilter: string;
  onSelectStatus?: (status: string) => void;
}) {
  const [trendMode, setTrendMode] = useState<"activity" | "revenue">("activity");
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const displayMonths =
    monthlySeries.length > 0
      ? monthlySeries
      : [
          {
            monthKey: "current",
            label: "Current",
            enquiries: 0,
            projects: 0,
            quotedMajor: 0,
            verifiedPaidMajor: 0,
          },
        ];

  const maxActivity = Math.max(1, ...displayMonths.map((m) => Math.max(m.enquiries, m.projects)));
  const maxRevenue = Math.max(
    1,
    ...displayMonths.map((m) => Math.max(m.quotedMajor, m.verifiedPaidMajor))
  );

  const svgWidth = Math.max(540, displayMonths.length * 76);
  const svgHeight = 230;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const groupW = plotW / displayMonths.length;
  const barW = Math.min(20, Math.max(10, groupW * 0.28));

  const inspectedMonth =
    hoveredMonthIdx !== null && displayMonths[hoveredMonthIdx]
      ? displayMonths[hoveredMonthIdx]
      : displayMonths[displayMonths.length - 1];

  const totalProjectsForDonut = Math.max(
    1,
    projectsByStatus.reduce((s, item) => s + item.count, 0)
  );

  const donutRadius = 52;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSegments = projectsByStatus.reduce<
    Array<{
      status: string;
      count: number;
      pct: number;
      color: string;
      dashLength: number;
      offset: number;
    }>
  >((acc, item) => {
    const pct = item.count / totalProjectsForDonut;
    const dashLength = pct * donutCircumference;
    const prevUsed = acc.reduce((s, x) => s + x.dashLength, 0);
    acc.push({
      status: item.status,
      count: item.count,
      pct: Math.round(pct * 100),
      color: STATUS_COLORS[item.status] ?? "#64748B",
      dashLength,
      offset: -prevUsed,
    });
    return acc;
  }, []);

  const maxServiceRequests = Math.max(1, ...serviceBreakdown.map((s) => s.count));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Chart 1: Monthly Trend */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Monthly Trend Analysis</CardTitle>
            <CardDescription>
              {trendMode === "activity"
                ? "Enquiries captured vs submitted project briefs"
                : "Quoted pipeline vs verified UPI cash collected"}
            </CardDescription>
          </div>
          <div className="bg-muted inline-flex w-fit rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setTrendMode("activity")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                trendMode === "activity"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Volume
            </button>
            <button
              type="button"
              onClick={() => setTrendMode("revenue")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                trendMode === "revenue"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Revenue
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {inspectedMonth ? (
            <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
              <span className="font-semibold">{inspectedMonth.label}</span>
              {trendMode === "activity" ? (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#245B70]" />
                    Enquiries: <strong>{inspectedMonth.enquiries}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#319C78]" />
                    Projects: <strong>{inspectedMonth.projects}</strong>
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#245B70]" />
                    Quoted:{" "}
                    <strong>
                      {formatMoneyMinor(Math.round(inspectedMonth.quotedMajor * 100), "INR")}
                    </strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#319C78]" />
                    Verified Paid:{" "}
                    <strong>
                      {formatMoneyMinor(Math.round(inspectedMonth.verifiedPaidMajor * 100), "INR")}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          ) : null}

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="h-56 w-full min-w-[440px]"
              role="img"
              aria-label="Monthly analytics bar chart"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const y = padTop + plotH - tick * plotH;
                const val =
                  trendMode === "activity"
                    ? Math.round(maxActivity * tick)
                    : Math.round(maxRevenue * tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.1}
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="currentColor"
                      fillOpacity={0.55}
                    >
                      {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                    </text>
                  </g>
                );
              })}

              {displayMonths.map((item, idx) => {
                const centerX = padLeft + idx * groupW + groupW / 2;
                const firstVal = trendMode === "activity" ? item.enquiries : item.quotedMajor;
                const secondVal = trendMode === "activity" ? item.projects : item.verifiedPaidMajor;
                const maxBound = trendMode === "activity" ? maxActivity : maxRevenue;

                const h1 = Math.max(firstVal > 0 ? 4 : 0, (firstVal / maxBound) * plotH);
                const h2 = Math.max(secondVal > 0 ? 4 : 0, (secondVal / maxBound) * plotH);
                const isSelected = hoveredMonthIdx === idx;

                return (
                  <g
                    key={item.monthKey}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onClick={() => setHoveredMonthIdx(idx)}
                  >
                    <rect
                      x={padLeft + idx * groupW + 2}
                      y={padTop}
                      width={Math.max(10, groupW - 4)}
                      height={plotH}
                      rx={6}
                      fill="currentColor"
                      fillOpacity={isSelected ? 0.05 : 0}
                    />
                    <rect
                      x={centerX - barW - 2}
                      y={padTop + plotH - h1}
                      width={barW}
                      height={h1}
                      rx={4}
                      fill="#245B70"
                    />
                    <rect
                      x={centerX + 2}
                      y={padTop + plotH - h2}
                      width={barW}
                      height={h2}
                      rx={4}
                      fill="#319C78"
                    />
                    <text
                      x={centerX}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? "600" : "400"}
                      fill="currentColor"
                      fillOpacity={isSelected ? 0.95 : 0.65}
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Conversion Funnel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Conversion Funnel Performance</CardTitle>
          <CardDescription>
            Stage-by-stage progression from initial enquiry to final delivery
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          {funnelSteps.map((step, idx) => (
            <div key={step.stage} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium">
                  {idx + 1}. {step.stage}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  <strong className="text-foreground">{step.count}</strong> · {step.pct}%
                </span>
              </div>
              <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(step.count > 0 ? 4 : 0, Math.min(100, step.pct))}%`,
                    backgroundColor: idx % 2 === 0 ? "#1E2B48" : "#319C78",
                  }}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Chart 3: Service Demand & Completion */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Service Demand & Delivery</CardTitle>
          <CardDescription>Requests vs completed projects by catalog offering</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3.5">
          {serviceBreakdown.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No project records match the selected filters yet.
            </p>
          ) : (
            serviceBreakdown.slice(0, 7).map((svc) => {
              const totalPct = Math.max(6, Math.round((svc.count / maxServiceRequests) * 100));
              const completedShare =
                svc.count > 0 ? Math.round((svc.completedCount / svc.count) * 100) : 0;
              return (
                <div key={svc.serviceId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{svc.title}</p>
                      <p className="text-muted-foreground text-[11px]">{svc.categoryName}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold">{svc.count} req</span>
                      <span className="text-muted-foreground ml-2 text-[11px]">
                        ({svc.completedCount} done)
                      </span>
                    </div>
                  </div>
                  <div className="bg-muted relative h-2.5 w-full overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full bg-[#245B70]/85 transition-all duration-500"
                      style={{ width: `${totalPct}%` }}
                    >
                      <div
                        className="h-full rounded-full bg-[#319C78]"
                        style={{ width: `${completedShare}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Chart 4: Project Status Distribution Ring */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project Status Mix</CardTitle>
          <CardDescription>
            {onSelectStatus
              ? "Click a status segment to filter analytics tables"
              : "Live breakdown across lifecycle stages"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {projectsByStatus.length === 0 ? (
            <p className="text-muted-foreground text-sm">No matching projects to chart.</p>
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
              <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.08}
                    strokeWidth="18"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.status}
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={`${seg.dashLength} ${donutCircumference}`}
                      strokeDashoffset={seg.offset}
                      className={
                        onSelectStatus ? "cursor-pointer transition-opacity hover:opacity-80" : ""
                      }
                      onClick={() =>
                        onSelectStatus?.(activeStatusFilter === seg.status ? "all" : seg.status)
                      }
                    />
                  ))}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold tabular-nums">
                    {projectsByStatus.reduce((s, item) => s + item.count, 0)}
                  </span>
                  <span className="text-muted-foreground text-[10px] tracking-wider uppercase">
                    Projects
                  </span>
                </div>
              </div>

              <div className="grid w-full flex-1 gap-1.5 sm:grid-cols-2">
                {donutSegments.map((seg) => {
                  const isActive = activeStatusFilter === seg.status;
                  return (
                    <button
                      key={seg.status}
                      type="button"
                      onClick={() => onSelectStatus?.(isActive ? "all" : seg.status)}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                        isActive ? "border-primary bg-primary/8 font-semibold" : "hover:bg-muted/60"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="truncate">{formatStatusLabel(seg.status)}</span>
                      </span>
                      <span className="text-muted-foreground ml-2 shrink-0 tabular-nums">
                        {seg.count} ({seg.pct}%)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
