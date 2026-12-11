import assert from "node:assert/strict";
import test from "node:test";
import {
  assessProhibitedContentRisk,
  hasDisguisedExecutableExtension,
  LEGAL_POLICY_VERSION,
  needsLegalPolicyAcceptance,
} from "./compliance.ts";

test("needsLegalPolicyAcceptance detects first-time or stale policy acceptance", () => {
  assert.equal(needsLegalPolicyAcceptance({ termsAcceptedAt: null, termsVersion: null }), true);
  assert.equal(
    needsLegalPolicyAcceptance({
      termsAcceptedAt: "2026-12-11T00:00:00Z",
      termsVersion: "2025-old",
    }),
    true
  );
  assert.equal(
    needsLegalPolicyAcceptance({
      termsAcceptedAt: "2026-12-11T00:00:00Z",
      termsVersion: LEGAL_POLICY_VERSION,
    }),
    false
  );
});

test("hasDisguisedExecutableExtension blocks double extensions and script extensions cleanly", () => {
  assert.equal(hasDisguisedExecutableExtension("malicious.exe.pdf"), true);
  assert.equal(hasDisguisedExecutableExtension("shell.php.jpg"), true);
  assert.equal(hasDisguisedExecutableExtension("payload.ps1"), true);
  assert.equal(hasDisguisedExecutableExtension("project-spec.v2.pdf"), false);
  assert.equal(hasDisguisedExecutableExtension("wireframe.png"), false);
});

test("assessProhibitedContentRisk blocks illegal abuse while allowing legitimate security & fintech briefs", () => {
  assert.equal(
    assessProhibitedContentRisk(["Need a phishing kit to steal OTP and UPI logins"]).ok,
    false
  );
  assert.equal(
    assessProhibitedContentRisk(["Build a keylogger and DDoS stresser dashboard"]).ok,
    false
  );
  assert.equal(
    assessProhibitedContentRisk(["Create a fake Aadhaar generator for KYC bypass"]).ok,
    false
  );

  // Legitimate business briefs must pass without false positives
  assert.equal(
    assessProhibitedContentRisk([
      "Build a SaaS security audit dashboard with RBAC, payment reconciliation, and PDF export",
    ]).ok,
    true
  );
  assert.equal(
    assessProhibitedContentRisk([
      "E-Commerce website with KYC vendor verification, GST invoices, and analytics",
    ]).ok,
    true
  );
});

