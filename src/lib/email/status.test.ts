import assert from "node:assert/strict";
import test from "node:test";
import { evaluateEmailConfig, extractSenderDomain, isSandboxResendSender } from "./status.ts";

test("extractSenderDomain handles display-name and bare email headers", () => {
  assert.equal(extractSenderDomain("ELEVANTE <onboarding@resend.dev>"), "resend.dev");
  assert.equal(extractSenderDomain("noreply@elevantes.com"), "elevantes.com");
  assert.equal(extractSenderDomain(""), null);
});

test("evaluateEmailConfig blocks sandbox resend.dev from claiming external recipient readiness", () => {
  const unconfigured = evaluateEmailConfig({
    apiKey: "",
    fromEmail: "ELEVANTE <onboarding@resend.dev>",
    contactNotificationEmail: "elevante529@gmail.com",
  });
  assert.equal(unconfigured.apiKeyConfigured, false);
  assert.equal(unconfigured.readyForExternalRecipients, false);

  const sandboxOnly = evaluateEmailConfig({
    apiKey: "re_test_123",
    fromEmail: "ELEVANTE <onboarding@resend.dev>",
    contactNotificationEmail: "elevante529@gmail.com",
  });
  assert.equal(sandboxOnly.apiKeyConfigured, true);
  assert.equal(sandboxOnly.usingSandboxSender, true);
  assert.equal(isSandboxResendSender("onboarding@resend.dev"), true);
  assert.equal(sandboxOnly.readyForExternalRecipients, false);

  const liveDomain = evaluateEmailConfig({
    apiKey: "re_live_123",
    fromEmail: "ELEVANTE <noreply@elevantes.com>",
    contactNotificationEmail: "elevante529@gmail.com",
  });
  assert.equal(liveDomain.usingSandboxSender, false);
  assert.equal(liveDomain.fromDomain, "elevantes.com");
  assert.equal(liveDomain.readyForExternalRecipients, true);
});
