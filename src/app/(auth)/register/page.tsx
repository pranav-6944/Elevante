import { Suspense } from "react";
import { getTurnstileSiteKey } from "@/lib/security/turnstile";
import { buildMetadata } from "@/lib/seo/metadata";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Skeleton } from "@/components/ui/skeleton";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Create Account",
  description: "Create an ELEVANTE client account to request quotations and track projects.",
  path: "/register",
  noIndex: true,
});

async function RegisterFormSection() {
  const turnstileSiteKey = await getTurnstileSiteKey();
  return <RegisterForm turnstileSiteKey={turnstileSiteKey} />;
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] w-full max-w-md rounded-2xl" />}>
      <RegisterFormSection />
    </Suspense>
  );
}
