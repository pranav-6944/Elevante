import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { getDefaultHomeForRole } from "@/lib/auth/rbac";
import { getCurrentAuthProfile } from "@/lib/auth/session";
import { needsLegalPolicyAcceptance } from "@/lib/security/compliance";
import { buildMetadata } from "@/lib/seo/metadata";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Reset Password",
  description: "Set a new password for your ELEVANTE account.",
  path: "/reset-password",
  noIndex: true,
});

export default async function ResetPasswordPage() {
  const profile = await getCurrentAuthProfile();

  if (!profile) {
    return (
      <Card className="border-border/80 bg-card w-full max-w-md shadow-sm">
        <CardHeader className="space-y-1.5">
          <CardTitle className="text-2xl">Recovery Link Required</CardTitle>
          <CardDescription>
            Open this page from a valid password recovery link or sign in first to change your
            password.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="size-4" />
            <AlertTitle>Session expired or missing</AlertTitle>
            <AlertDescription className="text-xs">
              Single-use password reset links expire after 1 hour. Request a new link below.
            </AlertDescription>
          </Alert>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild className="bg-brand-gradient flex-1 text-white hover:opacity-95">
              <Link href="/forgot-password">Request Recovery Link</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <ResetPasswordForm
      continueHref={getDefaultHomeForRole(profile.role)}
      requiresLegalAcceptance={needsLegalPolicyAcceptance(profile)}
    />
  );
}
