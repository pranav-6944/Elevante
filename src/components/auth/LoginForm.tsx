"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, LogIn, ShieldCheck } from "lucide-react";
import { loginAction } from "@/actions/auth.actions";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { LegalConsentCheckbox } from "@/components/auth/LegalConsentCheckbox";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

const URL_ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "Your authentication session could not be verified. Please sign in again.",
  verification_failed: "This verification or recovery link has expired or is invalid.",
  invalid_auth_link: "Invalid authentication link.",
  database_not_configured: "Authentication requires Cloudflare D1 binding configuration.",
};

export function LoginForm({ turnstileSiteKey }: { turnstileSiteKey?: string | null } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const urlError = searchParams.get("error");
  const effectiveSiteKey =
    turnstileSiteKey?.trim() || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetNonce, setTurnstileResetNonce] = useState(0);
  const [showFirstTimeConsent, setShowFirstTimeConsent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(
    urlError ? (URL_ERROR_MESSAGES[urlError] ?? "Authentication failed. Please try again.") : null
  );

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", acceptLegalTerms: false },
  });
  const registerHref = nextParam ? `/register?next=${encodeURIComponent(nextParam)}` : "/register";
  const showVerifyHint = serverError?.toLowerCase().includes("verify your email");

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const res = await loginAction(
        {
          ...values,
          ...(effectiveSiteKey ? { turnstileToken } : {}),
        },
        nextParam
      );

      if (!res.ok) {
        if (res.error.fieldErrors?.acceptLegalTerms?.length) {
          setShowFirstTimeConsent(true);
          setError("acceptLegalTerms", { message: res.error.fieldErrors.acceptLegalTerms[0] });
        }
        if (res.error.fieldErrors) {
          for (const [field, messages] of Object.entries(res.error.fieldErrors)) {
            if ((field === "email" || field === "password") && messages[0]) {
              setError(field, { message: messages[0] });
            }
          }
        }
        setServerError(res.error.message);
        return;
      }

      router.push(res.data.redirectTo);
      router.refresh();
    } finally {
      if (effectiveSiteKey) {
        setTurnstileResetNonce((n) => n + 1);
        setTurnstileToken("");
      }
    }
  }

  return (
    <Card className="border-border/80 bg-card w-full max-w-md shadow-sm">
      <CardHeader className="space-y-1.5">
        <CardTitle className="text-2xl">Sign In to ELEVANTE</CardTitle>
        <CardDescription>
          Access your Customer Portal or Agency Operations Dashboard.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError ? (
            <Alert variant={showFirstTimeConsent ? "default" : "destructive"}>
              {showFirstTimeConsent ? (
                <ShieldCheck className="text-primary size-4" />
              ) : (
                <AlertCircle className="size-4" />
              )}
              <AlertTitle>
                {showFirstTimeConsent ? "First-time policy confirmation" : "Sign-in issue"}
              </AlertTitle>
              <AlertDescription className="space-y-1.5">
                <p>{serverError}</p>
                {showVerifyHint ? (
                  <p>
                    <Link href="/verify-email" className="font-semibold underline">
                      Request a fresh verification link →
                    </Link>
                  </p>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="login-email">Email Address</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-destructive text-xs">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-secondary text-xs font-medium hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-destructive text-xs">{errors.password.message}</p>
            ) : null}
          </div>

          {showFirstTimeConsent ? (
            <Controller
              name="acceptLegalTerms"
              control={control}
              render={({ field }) => (
                <LegalConsentCheckbox
                  id="login-legal"
                  checked={field.value === true}
                  onCheckedChange={field.onChange}
                  error={errors.acceptLegalTerms?.message}
                  emphasisText="First-time sign-in agreement: I accept the"
                />
              )}
            />
          ) : (
            <p className="text-muted-foreground text-[11px] leading-relaxed">
              Protected session &amp; compliance: first-time users must confirm the{" "}
              <Link href="/privacy-policy" className="text-foreground underline">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/terms" className="text-foreground underline">
                Terms &amp; Acceptable Use
              </Link>
              .
            </p>
          )}

          {effectiveSiteKey ? (
            <TurnstileWidget
              siteKey={effectiveSiteKey}
              action="login"
              onTokenChange={setTurnstileToken}
              resetNonce={turnstileResetNonce}
            />
          ) : null}

          <Button
            type="submit"
            disabled={isSubmitting || (Boolean(effectiveSiteKey) && !turnstileToken)}
            className="bg-brand-gradient w-full text-white hover:opacity-95"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <LogIn className="size-4" aria-hidden="true" />
                <span>Sign In</span>
              </>
            )}
          </Button>

          <p className="text-muted-foreground text-center text-xs">
            New to ELEVANTE?{" "}
            <Link href={registerHref} className="text-foreground font-semibold hover:underline">
              Create a client account
            </Link>
          </p>
          <p className="text-muted-foreground text-center text-xs">
            Want to clarify services or build trust first?{" "}
            <Link href="/contact" className="text-secondary font-medium hover:underline">
              Contact us without signing up →
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
