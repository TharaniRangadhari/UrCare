"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { justSignedOut, signOut, useSession, type Role } from "@/lib/mock-session";
import { PageLoading } from "./PageLoading";

/** "My account" goes to sign-in until the user is signed in as a patient. */
export function useAccountHref() {
  const { session } = useSession();
  if (session?.role === "patient") return "/account";
  if (session?.role === "clinician") return "/clinician";
  return "/sign-in?next=/account";
}

export function AccountLink({ className, onClick }: { className?: string; onClick?: () => void }) {
  const href = useAccountHref();
  return (
    <Link href={href} className={className} onClick={onClick}>
      My account
    </Link>
  );
}

/** Client-side guard for the prototype. Real protection must happen on the server. */
export function RequireSignIn({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, ready } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = session?.role === role;

  useEffect(() => {
    if (ready && !allowed && !justSignedOut()) {
      router.replace(`/sign-in?role=${role}&next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, allowed, role, pathname, router]);

  if (!ready || !allowed) return <PageLoading />;
  return <>{children}</>;
}

export function SignOutButton({ className, label = "Sign out" }: { className?: string; label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        signOut();
        router.push("/");
      }}
    >
      {label}
    </button>
  );
}

export function AccountFirstName({ fallback }: { fallback: string }) {
  const { session } = useSession();
  const first = session?.name.trim().split(/\s+/)[0];
  return <>{first ? first.charAt(0).toUpperCase() + first.slice(1) : fallback}</>;
}

export function SignedInAs({ className }: { className?: string }) {
  const { session } = useSession();
  if (!session) return null;
  return (
    <span className={className}>
      {session.name}
      {session.role === "clinician" ? " · MFA verified" : ""}
    </span>
  );
}
