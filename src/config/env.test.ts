import assert from "node:assert/strict";
import test from "node:test";
import { getPublicEnv, getServerEnv, isAuthConfigured, requireAuthSecret } from "./env.ts";

test("getPublicEnv defaults NEXT_PUBLIC_SITE_URL cleanly and validates AUTH_SECRET", () => {
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const prevSecret = process.env.AUTH_SECRET;

  try {
    Reflect.deleteProperty(process.env, "NEXT_PUBLIC_SITE_URL");
    Reflect.deleteProperty(process.env, "AUTH_SECRET");

    const pub = getPublicEnv();
    assert.equal(pub.NEXT_PUBLIC_SITE_URL, "http://localhost:3000");
    assert.equal(isAuthConfigured(), false);
    assert.throws(() => requireAuthSecret(), /AUTH_SECRET/);

    process.env.AUTH_SECRET = "short";
    assert.equal(isAuthConfigured(), false);
    assert.throws(() => requireAuthSecret(), /AUTH_SECRET/);

    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
    assert.equal(isAuthConfigured(), true);
    assert.equal(requireAuthSecret(), "0123456789abcdef0123456789abcdef");

    const serverEnv = getServerEnv();
    assert.equal(serverEnv.AUTH_SECRET, "0123456789abcdef0123456789abcdef");
  } finally {
    if (prevSiteUrl === undefined) Reflect.deleteProperty(process.env, "NEXT_PUBLIC_SITE_URL");
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;

    if (prevSecret === undefined) Reflect.deleteProperty(process.env, "AUTH_SECRET");
    else process.env.AUTH_SECRET = prevSecret;
  }
});
