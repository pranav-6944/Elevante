"use client";

import { useCallback, useEffect, useRef } from "react";
import Script from "next/script";
import type { TurnstileAction } from "@/lib/security/turnstile-core";

type TurnstileWidgetId = string;

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove?: (widgetId: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function TurnstileWidget({
  siteKey,
  action,
  onTokenChange,
  resetNonce = 0,
}: {
  siteKey?: string | null;
  action: TurnstileAction;
  onTokenChange: (token: string) => void;
  resetNonce?: number;
}) {
  const effectiveSiteKey =
    siteKey?.trim() || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const callbackRef = useRef(onTokenChange);

  useEffect(() => {
    callbackRef.current = onTokenChange;
  }, [onTokenChange]);

  const renderWidget = useCallback(() => {
    if (!effectiveSiteKey || !containerRef.current || widgetIdRef.current !== null) return;
    if (!window.turnstile?.render) return;

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: effectiveSiteKey,
      action,
      theme: "light",
      callback: (token) => callbackRef.current(token),
      "expired-callback": () => callbackRef.current(""),
      "error-callback": () => callbackRef.current(""),
    });
  }, [action, effectiveSiteKey]);

  useEffect(() => {
    if (!effectiveSiteKey) return;
    renderWidget();

    return () => {
      if (widgetIdRef.current !== null) {
        try {
          window.turnstile?.remove?.(widgetIdRef.current);
        } catch {
          // Ignore teardown errors during fast client transitions
        }
        widgetIdRef.current = null;
      }
    };
  }, [effectiveSiteKey, renderWidget]);

  useEffect(() => {
    if (resetNonce === 0 || widgetIdRef.current === null) return;
    try {
      window.turnstile?.reset?.(widgetIdRef.current);
      callbackRef.current("");
    } catch {
      // Ignore reset errors if widget unmounted
    }
  }, [resetNonce]);

  if (!effectiveSiteKey) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} className="min-h-[65px]" />
    </div>
  );
}
