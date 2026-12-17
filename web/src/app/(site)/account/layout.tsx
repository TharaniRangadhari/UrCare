import { Suspense } from "react";
import { PageLoading } from "@/components/PageLoading";
import { RequireSignIn } from "@/components/auth";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <RequireSignIn role="patient">{children}</RequireSignIn>
    </Suspense>
  );
}
