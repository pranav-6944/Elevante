import assert from "node:assert/strict";
import test from "node:test";
import {
  createSignedSessionCookieValue,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  timingSafeEqualHex,
  verifyPassword,
  verifySignedSessionCookieValue,
} from "./crypto-auth.ts";

test("PBKDF2 password hashing verifies valid passwords and rejects mismatches", async () => {
  const { hash, salt, iterations } = await hashPassword("ElevanteStrongPass#2026");

  assert.equal(hash.length, 64);
  assert.equal(salt.length, 32);
  assert.equal(iterations, 100_000);

  assert.equal(await verifyPassword("ElevanteStrongPass#2026", hash, salt, iterations), true);
  assert.equal(await verifyPassword("WrongPassword#2026", hash, salt, iterations), false);
});

test("signed session cookies detect tampering cleanly", async () => {
  const secret = "test-auth-secret-minimum-32-characters-long";
  const rawToken = generateOpaqueToken(32);
  const signed = await createSignedSessionCookieValue(rawToken, secret);

  assert.equal(await verifySignedSessionCookieValue(signed, secret), rawToken);
  assert.equal(await verifySignedSessionCookieValue(`${signed}0`, secret), null);
  assert.equal(await verifySignedSessionCookieValue(signed, "different-secret-value-long"), null);

  const digest = await sha256Hex(rawToken);
  assert.equal(digest.length, 64);
  assert.equal(timingSafeEqualHex(digest, digest), true);
  assert.equal(timingSafeEqualHex(digest, "0".repeat(64)), false);
});
