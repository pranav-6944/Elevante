import assert from "node:assert/strict";
import test from "node:test";
import { parseExpectedHostnames, validateTurnstilePayload } from "./turnstile-core.ts";

test("parseExpectedHostnames extracts allowed hostnames and derives localhost only from site URL", () => {
  const prod = parseExpectedHostnames("elevantes.com, www.elevantes.com ", "http://localhost:3000");
  assert.deepEqual([...prod], ["elevantes.com", "www.elevantes.com"]);

  const localFallback = parseExpectedHostnames("", "http://localhost:3000");
  assert.deepEqual([...localFallback], ["localhost"]);
});

test("validateTurnstilePayload enforces token length, success, action, and hostname", () => {
  const hostnames = new Set(["elevantes.com", "www.elevantes.com"]);

  assert.equal(
    validateTurnstilePayload({
      token: "valid-token",
      expectedAction: "contact",
      expectedHostnames: hostnames,
      result: { success: true, action: "contact", hostname: "elevantes.com" },
    }).ok,
    true
  );

  assert.equal(
    validateTurnstilePayload({
      token: "",
      expectedAction: "contact",
      expectedHostnames: hostnames,
      result: { success: true, action: "contact", hostname: "elevantes.com" },
    }).ok,
    false
  );

  assert.equal(
    validateTurnstilePayload({
      token: "valid-token",
      expectedAction: "register",
      expectedHostnames: hostnames,
      result: { success: true, action: "login", hostname: "elevantes.com" },
    }).ok,
    false
  );

  assert.equal(
    validateTurnstilePayload({
      token: "valid-token",
      expectedAction: "contact",
      expectedHostnames: hostnames,
      result: { success: true, action: "contact", hostname: "evil.example.com" },
    }).ok,
    false
  );
});
