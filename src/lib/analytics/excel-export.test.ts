import assert from "node:assert/strict";
import test from "node:test";
import { buildAnalyticsExcelWorkbook, sanitizeSpreadsheetText } from "./excel-export.ts";
import { computeFilteredAnalytics } from "./summary.ts";

test("sanitizeSpreadsheetText neutralizes Excel formula injection prefixes cleanly", () => {
  assert.equal(sanitizeSpreadsheetText("=CMD|'/C calc'!A0"), "'=CMD|'/C calc'!A0");
  assert.equal(sanitizeSpreadsheetText("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(sanitizeSpreadsheetText("@EVIL"), "'@EVIL");
  assert.equal(sanitizeSpreadsheetText("Website Redesign"), "Website Redesign");
});

test("buildAnalyticsExcelWorkbook outputs valid ZIP (.xlsx) with embedded charts and 5 formatted sheets", () => {
  const report = computeFilteredAnalytics(
    {
      projects: [],
      enquiries: [],
      quotes: [],
      payments: [],
      services: [],
      customers: [],
    },
    { datePreset: "all", serviceId: "all", status: "all", currency: "ALL" }
  );

  const bytes = buildAnalyticsExcelWorkbook(report);
  // ZIP local file header magic bytes PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const decoded = new TextDecoder().decode(bytes);
  assert.ok(decoded.includes("xl/worksheets/sheet1.xml"));
  assert.ok(decoded.includes("xl/worksheets/sheet5.xml"));
  assert.ok(decoded.includes("xl/charts/chart1.xml"));
  assert.ok(decoded.includes("xl/charts/chart2.xml"));
  assert.ok(decoded.includes("xl/charts/chart3.xml"));
  assert.ok(decoded.includes("xl/drawings/drawing1.xml"));
});
