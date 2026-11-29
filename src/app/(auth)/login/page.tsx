import { Suspense } from "react";
import { getTurnstileSiteKey } from "@/lib/security/turnstile";
import { buildMetadata } from "@/lib/seo/metadata";
import { LoginForm } from "@/components/auth/LoginForm";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Sign In",
  description: "Sign in to your ELEVANTE Client Portal or Admin account.",
  path: "/login",
  noIndex: true,
});

async function LoginFormSection() {
  const turnstileSiteKey = await getTurnstileSiteKey();
  return <LoginForm turnstileSiteKey={turnstileSiteKey} />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full max-w-md rounded-2xl" />}>
      <LoginFormSection />
    </Suspense>
  );
}
