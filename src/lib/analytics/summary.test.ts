import assert from "node:assert/strict";
import test from "node:test";
import { computeFilteredAnalytics, summarizeAdminAnalytics } from "./summary.ts";

test("summarizeAdminAnalytics computes quote pipeline, UPI collections, and conversion funnel", () => {
  const result = summarizeAdminAnalytics({
    projects: [
      { status: "in_progress", service_id: "s1" },
      { status: "completed", service_id: "s1" },
      { status: "cancelled", service_id: "s2" },
    ],
    enquiries: [{ status: "converted" }, { status: "new" }, { status: "contacted" }],
    quotes: [
      { status: "draft", total_minor: 999900, currency: "INR" },
      { status: "sent", total_minor: 500000, currency: "INR" },
      { status: "accepted", total_minor: 1000000, currency: "INR" },
    ],
    payments: [
      { status: "paid", amount_minor: 500000, currency: "INR" },
      { status: "pending", amount_minor: 500000, currency: "INR" },
      { status: "failed", amount_minor: 200000, currency: "INR" },
    ],
    services: [
      { id: "s1", title: "Website Development" },
      { id: "s2", title: "AI Solutions" },
    ],
    totalCustomers: 4,
  });

  assert.deepEqual(result.funnel, {
    totalEnquiries: 3,
    convertedEnquiries: 1,
    conversionRatePct: 33,
    totalCustomers: 4,
    totalProjects: 3,
    activeProjects: 1,
    completedProjects: 1,
  });

  assert.deepEqual(result.totalsByCurrency, [
    { currency: "INR", quotedMinor: 1500000, acceptedMinor: 1000000 },
  ]);

  assert.deepEqual(result.paymentsByCurrency, [
    {
      currency: "INR",
      verifiedMinor: 500000,
      verifiedCount: 1,
      pendingMinor: 500000,
      pendingCount: 1,
    },
  ]);

  assert.deepEqual(result.topServices[0], { title: "Website Development", count: 2 });
});

test("computeFilteredAnalytics filters by date window, service, currency, and computes monthly series & funnel steps", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const report = computeFilteredAnalytics(
    {
      projects: [
        {
          id: "p1",
          project_code: "ELV-1001",
          title: "Site",
          service_id: "s1",
          serviceTitle: "Website Development",
          categoryName: "Web",
          customer_id: "c1",
          customerName: "Asha",
          customerEmail: "asha@example.com",
          status: "completed",
          priority: "normal",
          budget_range: "25000",
          desired_deadline: null,
          revisions_included: 2,
          revisions_used: 1,
          submitted_at: "2026-12-01T10:00:00Z",
          completed_at: "2026-12-05T10:00:00Z",
        },
        {
          id: "p2",
          project_code: "ELV-1002",
          title: "Old AI",
          service_id: "s2",
          serviceTitle: "AI Solutions",
          categoryName: "AI",
          customer_id: "c1",
          customerName: "Asha",
          customerEmail: "asha@example.com",
          status: "submitted",
          priority: "normal",
          budget_range: null,
          desired_deadline: null,
          revisions_included: 2,
          revisions_used: 0,
          submitted_at: "2026-08-01T10:00:00Z",
          completed_at: null,
        },
      ],
      enquiries: [
        {
          id: "e1",
          name: "Asha",
          email: "asha@example.com",
          company: "Acme",
          phone: null,
          service_interest: "Website Development",
          subject: "New site",
          status: "converted",
          converted_project_id: "p1",
          created_at: "2026-11-30T10:00:00Z",
        },
      ],
      quotes: [
        {
          id: "q1",
          project_id: "p1",
          projectCode: "ELV-1001",
          customerName: "Asha",
          quote_number: "QT-1001",
          title: "Website Quote",
          status: "accepted",
          currency: "INR",
          total_minor: 2000000,
          revision_limit: 2,
          created_at: "2026-12-02T10:00:00Z",
        },
      ],
      payments: [
        {
          id: "pay1",
          project_id: "p1",
          projectCode: "ELV-1001",
          customerName: "Asha",
          status: "paid",
          currency: "INR",
          amount_minor: 1000000,
          milestone: "advance_50",
          utr_reference: "123456789012",
          receipt_number: "RCP-1001",
          created_at: "2026-12-03T10:00:00Z",
        },
      ],
      services: [
        { id: "s1", title: "Website Development", categoryName: "Web" },
        { id: "s2", title: "AI Solutions", categoryName: "AI" },
      ],
      customers: [
        {
          id: "c1",
          full_name: "Asha",
          email: "asha@example.com",
          company_name: "Acme",
          is_active: true,
          is_verified: true,
          projectCount: 2,
          totalSpentMinorInr: 1000000,
          totalSpentMinorUsd: 0,
          created_at: "2026-11-30T10:00:00Z",
          last_seen_at: "2026-12-05T10:00:00Z",
        },
      ],
    },
    { datePreset: "30d", serviceId: "all", status: "all", currency: "INR" },
    now
  );

  assert.equal(report.filteredProjects.length, 1);
  assert.equal(report.funnel.repeatCustomers, 1);
  assert.equal(report.funnel.completionRatePct, 100);
  assert.equal(report.monthlySeries.length, 2);
  assert.equal(report.funnelSteps[0].count, 1);
});
