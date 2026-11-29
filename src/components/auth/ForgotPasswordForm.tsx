"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { forgotPasswordAction } from "@/actions/auth.actions";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validations/auth";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm({
  emailReady = true,
  supportEmail = "elevante529@gmail.com",
  turnstileSiteKey,
}: {
  emailReady?: boolean;
  supportEmail?: string;
  turnstileSiteKey?: string | null;
}) {
  const effectiveSiteKey =
    turnstileSiteKey?.trim() || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetNonce, setTurnstileResetNonce] = useState(0);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setStatus(null);
    try {
      const res = await forgotPasswordAction({
        ...values,
        ...(effectiveSiteKey ? { turnstileToken } : {}),
      });

      if (!res.ok) {
        setStatus({ type: "error", message: res.error.message });
        return;
      }

      setStatus({
        type: "success",
        message:
          "If an account exists for that email address, a password recovery link has been sent.",
      });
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
        <CardTitle className="text-2xl">Reset Your Password</CardTitle>
        <CardDescription>
          Enter your account email address and we will send a secure recovery link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!emailReady ? (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="size-4" />
              <AlertTitle>Manual Recovery Active</AlertTitle>
              <AlertDescription className="space-y-2 text-xs leading-relaxed">
                <p>
                  Automated password reset emails are not active yet. Write to{" "}
                  <a
                    href={`mailto:${supportEmail}?subject=Password%20Recovery%20Request`}
                    className="font-semibold underline"
                  >
                    {supportEmail}
                  </a>{" "}
                  from your registered email address and our team will issue a one-time recovery
                  link immediately.
                </p>
              </AlertDescription>
            </Alert>

            <Button asChild variant="outline" className="w-full">
              <a href={`mailto:${supportEmail}?subject=Password%20Recovery%20Request`}>
                <Mail className="size-4" aria-hidden="true" />
                <span>Email {supportEmail}</span>
              </a>
            </Button>

            <p className="text-muted-foreground text-center text-xs">
              Remembered your password?{" "}
              <Link href="/login" className="text-foreground font-semibold hover:underline">
                Return to sign in
              </Link>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {status ? (
              <Alert variant={status.type === "error" ? "destructive" : "default"}>
                {status.type === "success" ? (
                  <CheckCircle2 className="text-brand-green size-4" />
                ) : (
                  <AlertCircle className="size-4" />
                )}
                <AlertTitle>
                  {status.type === "success" ? "Check your inbox" : "Request error"}
                </AlertTitle>
                <AlertDescription>{status.message}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="forgot-email">Email Address</Label>
              <Input
                id="forgot-email"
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

            {effectiveSiteKey ? (
              <TurnstileWidget
                siteKey={effectiveSiteKey}
                action="forgot_password"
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
                  <span>Sending Link...</span>
                </>
              ) : (
                <>
                  <Mail className="size-4" aria-hidden="true" />
                  <span>Send Recovery Link</span>
                </>
              )}
            </Button>

            <p className="text-muted-foreground text-center text-xs">
              Remembered your password?{" "}
              <Link href="/login" className="text-foreground font-semibold hover:underline">
                Return to sign in
              </Link>
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
