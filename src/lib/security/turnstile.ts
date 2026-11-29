import "server-only";
import { getPublicEnv, getServerEnv } from "@/config/env";
import { getOptionalCloudflareEnv } from "@/lib/db/d1";
import {
  parseExpectedHostnames,
  validateTurnstilePayload,
  type TurnstileAction,
  type TurnstileSiteverifyResponse,
} from "./turnstile-core";

export interface TurnstileConfigStatus {
  siteKey: string | null;
  secretConfigured: boolean;
  configured: boolean;
  enforcing: boolean;
  expectedHostnames: string[];
}

export async function resolveTurnstileConfig(): Promise<{
  siteKey: string | null;
  secretKey: string | null;
  expectedHostnames: Set<string>;
}> {
  const pub = getPublicEnv();
  const srv = getServerEnv();
  const cfEnv = await getOptionalCloudflareEnv();

  const siteKey =
    cfEnv?.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || pub.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;
  const secretKey =
    cfEnv?.TURNSTILE_SECRET_KEY?.trim() ||
    cfEnv?.TURNSTILE_SECRET?.trim() ||
    srv.TURNSTILE_SECRET_KEY ||
    null;
  const expectedHostnames = parseExpectedHostnames(
    cfEnv?.TURNSTILE_HOSTNAMES?.trim() || srv.TURNSTILE_HOSTNAMES,
    cfEnv?.NEXT_PUBLIC_SITE_URL?.trim() || pub.NEXT_PUBLIC_SITE_URL
  );

  return { siteKey, secretKey, expectedHostnames };
}

export async function getTurnstileSiteKey(): Promise<string | null> {
  const { siteKey, secretKey } = await resolveTurnstileConfig();
  return siteKey && secretKey ? siteKey : null;
}

export async function getTurnstileConfigStatus(): Promise<TurnstileConfigStatus> {
  const { siteKey, secretKey, expectedHostnames } = await resolveTurnstileConfig();
  const configured = Boolean(siteKey && secretKey);
  return {
    siteKey,
    secretConfigured: Boolean(secretKey),
    configured,
    enforcing: configured && expectedHostnames.size > 0,
    expectedHostnames: [...expectedHostnames],
  };
}

export async function verifyTurnstileRequest({
  token,
  expectedAction,
  remoteIp,
}: {
  token?: string | null;
  expectedAction: TurnstileAction;
  remoteIp?: string | null;
}): Promise<{ ok: true; enforced: boolean } | { ok: false; message: string }> {
  const { siteKey, secretKey, expectedHostnames } = await resolveTurnstileConfig();
  if (!siteKey || !secretKey) {
    return { ok: true, enforced: false };
  }

  if (typeof token !== "string" || token.trim().length === 0 || token.length > 2048) {
    return {
      ok: false,
      message: "Please complete the human verification challenge before submitting.",
    };
  }

  if (expectedHostnames.size === 0) {
    return {
      ok: false,
      message: "Bot protection configuration is incomplete for this domain.",
    };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: token.trim(),
    });
    if (remoteIp && remoteIp !== "unknown") {
      body.set("remoteip", remoteIp);
    }

    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });

    if (!response.ok) {
      return {
        ok: false,
        message: "Human verification check timed out. Please retry the challenge.",
      };
    }

    const payload = (await response.json()) as TurnstileSiteverifyResponse;
    const verdict = validateTurnstilePayload({
      token,
      expectedAction,
      expectedHostnames,
      result: payload,
    });

    if (!verdict.ok) {
      return {
        ok: false,
        message: "Human verification failed. Please complete the challenge again.",
      };
    }

    return { ok: true, enforced: true };
  } catch {
    return {
      ok: false,
      message: "Could not reach verification service. Please retry shortly.",
    };
  }
}
