import { Suspense } from "react";
import { buildMetadata } from "@/lib/seo/metadata";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = buildMetadata({
  title: "Create Account",
  description: "Create an ELEVANTE client account to request quotations and track projects.",
  path: "/register",
  noIndex: true,
});

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] w-full max-w-md rounded-2xl" />}>
      <RegisterForm />
    </Suspense>
  );
}
