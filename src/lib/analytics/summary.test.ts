import assert from "node:assert/strict";
import test from "node:test";
import { summarizeAdminAnalytics } from "./summary.ts";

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

