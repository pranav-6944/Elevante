export type TurnstileAction = "contact" | "register" | "login" | "forgot_password" | "verify_email";

export interface TurnstileSiteverifyResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export function parseExpectedHostnames(
  rawHostnames?: string | null,
  fallbackSiteUrl?: string | null
): Set<string> {
  const fromList = (rawHostnames ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  if (fromList.length > 0) {
    return new Set(fromList);
  }

  if (fallbackSiteUrl) {
    try {
      const host = new URL(fallbackSiteUrl).hostname.toLowerCase();
      if (host) return new Set([host]);
    } catch {
      // Ignore malformed URL
    }
  }

  return new Set();
}

export function validateTurnstilePayload({
  token,
  expectedAction,
  expectedHostnames,
  result,
}: {
  token: unknown;
  expectedAction: TurnstileAction;
  expectedHostnames: ReadonlySet<string>;
  result: TurnstileSiteverifyResponse | null | undefined;
}): { ok: true } | { ok: false; reason: string } {
  if (typeof token !== "string" || token.trim().length === 0 || token.length > 2048) {
    return { ok: false, reason: "Missing or malformed challenge token." };
  }
  if (expectedHostnames.size === 0) {
    return { ok: false, reason: "Turnstile hostnames are not configured." };
  }
  if (!result || result.success !== true) {
    return { ok: false, reason: "Challenge verification was rejected." };
  }
  if (result.action !== expectedAction) {
    return { ok: false, reason: "Challenge action mismatch." };
  }
  const hostname = typeof result.hostname === "string" ? result.hostname.trim().toLowerCase() : "";
  if (!hostname || !expectedHostnames.has(hostname)) {
    return { ok: false, reason: "Challenge hostname mismatch." };
  }
  return { ok: true };
}
