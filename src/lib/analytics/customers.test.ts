import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyCustomerSegment,
  summarizeAndFilterCustomers,
  type EnrichedAdminCustomer,
} from "./customers.ts";

test("classifyCustomerSegment and summarizeAndFilterCustomers segment, filter, and sort cleanly", () => {
  assert.equal(classifyCustomerSegment({ isActive: false, projectCount: 5 }), "inactive");
  assert.equal(classifyCustomerSegment({ isActive: true, projectCount: 2 }), "repeat_vip");
  assert.equal(classifyCustomerSegment({ isActive: true, projectCount: 1 }), "active_client");
  assert.equal(classifyCustomerSegment({ isActive: true, projectCount: 0 }), "prospect");

  const sample: EnrichedAdminCustomer[] = [
    {
      id: "1",
      full_name: "Ravi Kumar",
      email: "ravi@acme.in",
      phone: "+919000011111",
      company_name: "Acme Ltd",
      job_title: "Founder",
      is_active: true,
      is_verified: true,
      last_seen_at: "2026-12-05T00:00:00Z",
      created_at: "2026-11-01T00:00:00Z",
      projectCount: 2,
      activeProjectsCount: 1,
      completedProjectsCount: 1,
      enquiryCount: 1,
      totalQuotedMinorInr: 4000000,
      totalPaidMinorInr: 3000000,
      totalPaidMinorUsd: 0,
      segment: "repeat_vip",
      projects: [],
    },
    {
      id: "2",
      full_name: "Neha Shah",
      email: "neha@beta.in",
      phone: null,
      company_name: null,
      job_title: null,
      is_active: true,
      is_verified: false,
      last_seen_at: null,
      created_at: "2026-12-01T00:00:00Z",
      projectCount: 0,
      activeProjectsCount: 0,
      completedProjectsCount: 0,
      enquiryCount: 1,
      totalQuotedMinorInr: 0,
      totalPaidMinorInr: 0,
      totalPaidMinorUsd: 0,
      segment: "prospect",
      projects: [],
    },
  ];

  const vipOnly = summarizeAndFilterCustomers({
    customers: sample,
    query: "",
    segmentFilter: "repeat_vip",
    sortBy: "spent_desc",
  });
  assert.equal(vipOnly.filtered.length, 1);
  assert.equal(vipOnly.filtered[0].id, "1");
  assert.equal(vipOnly.analytics.repeatClients, 1);
  assert.equal(vipOnly.analytics.totalPaidInrMinor, 3000000);
});
