export interface PublicEnv {
  NEXT_PUBLIC_SITE_URL: string;
  NEXT_PUBLIC_TURNSTILE_SITE_KEY?: string;
  NEXT_PUBLIC_CF_ANALYTICS_TOKEN?: string;
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?: string;
}

export interface ServerEnv {
  AUTH_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  CONTACT_NOTIFICATION_EMAIL?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_HOSTNAMES?: string;
}

function readRuntimeEnv(key: string): string | undefined {
  const raw = process.env[key];
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function getPublicEnv(): PublicEnv {
  const siteUrl = readRuntimeEnv("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000";

  return {
    NEXT_PUBLIC_SITE_URL: siteUrl,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: readRuntimeEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY"),
    NEXT_PUBLIC_CF_ANALYTICS_TOKEN: readRuntimeEnv("NEXT_PUBLIC_CF_ANALYTICS_TOKEN"),
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: readRuntimeEnv("NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"),
  };
}

export function getServerEnv(): ServerEnv {
  return {
    AUTH_SECRET: readRuntimeEnv("AUTH_SECRET"),
    RESEND_API_KEY: readRuntimeEnv("RESEND_API_KEY"),
    RESEND_FROM_EMAIL: readRuntimeEnv("RESEND_FROM_EMAIL"),
    CONTACT_NOTIFICATION_EMAIL: readRuntimeEnv("CONTACT_NOTIFICATION_EMAIL"),
    TURNSTILE_SECRET_KEY:
      readRuntimeEnv("TURNSTILE_SECRET_KEY") ?? readRuntimeEnv("TURNSTILE_SECRET"),
    TURNSTILE_HOSTNAMES: readRuntimeEnv("TURNSTILE_HOSTNAMES"),
  };
}

export function isAuthConfigured(overrideSecret?: string): boolean {
  const secret = overrideSecret?.trim() || readRuntimeEnv("AUTH_SECRET");
  return Boolean(secret && secret.length >= 16);
}

export function requireAuthSecret(overrideSecret?: string): string {
  const secret = overrideSecret?.trim() || readRuntimeEnv("AUTH_SECRET");
  if (!secret || secret.length < 16) {
    throw new Error(
      "Missing required environment variable AUTH_SECRET (must be at least 16 characters)."
    );
  }
  return secret;
}
