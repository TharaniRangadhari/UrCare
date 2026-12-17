"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { safeNext, signIn, useSession, type Role } from "@/lib/mock-session";

type Mode = "signin" | "register";
type Stage = "form" | "mfa" | "reset-sent";

// UI-only sign-in. Any valid-looking email and password are accepted and a
// fake session is stored in the browser. See src/lib/mock-session.ts.
export function SignInForm({
  initialRole,
  initialMode,
  next,
}: {
  initialRole: Role;
  initialMode: Mode;
  next: string | null;
}) {
  const router = useRouter();
  const { session, ready } = useSession();
  const [role, setRole] = useState<Role>(initialRole);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [stage, setStage] = useState<Stage>("form");
  const [errors, setErrors] = useState<string[]>([]);
  const [showPw, setShowPw] = useState(false);
  const [f, setF] = useState({ name: "", email: "", mobile: "", password: "", code: "", agree: false });
  const headingRef = useRef<HTMLHeadingElement>(null);

  const destination = safeNext(next, role === "clinician" ? "/clinician" : "/account");

  useEffect(() => {
    headingRef.current?.focus();
  }, [stage, mode]);

  // Clinicians can't create accounts here; they're invited by the practice.
  const effectiveMode: Mode = role === "clinician" ? "signin" : mode;

  function finish() {
    const fallbackName =
      role === "clinician" ? "Dr Aroha Ngata" : f.email.split("@")[0].replace(/[._-]+/g, " ");
    signIn({ role, email: f.email.trim(), name: f.name.trim() || fallbackName });
    router.push(destination);
  }

  function submit() {
    const e: string[] = [];
    if (stage === "mfa") {
      if (!/^\d{6}$/.test(f.code)) e.push("Enter the 6-digit code from your authenticator app.");
      setErrors(e);
      if (!e.length) finish();
      return;
    }
    if (effectiveMode === "register" && !f.name.trim()) e.push("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.push("Enter a valid email address.");
    if (effectiveMode === "register" && f.mobile.replace(/\D/g, "").length < 8)
      e.push("Enter your mobile number.");
    if (f.password.length < 8) e.push("Password must be at least 8 characters.");
    if (effectiveMode === "register" && !f.agree) e.push("Agree to the terms and privacy statement.");
    setErrors(e);
    if (e.length) return;
    if (role === "clinician") setStage("mfa");
    else finish();
  }

  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  if (ready && session) {
    return (
      <div className="card p-8 text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold">You&apos;re signed in</h1>
        <p className="mt-2 text-ink-700">
          Signed in as <strong>{session.name}</strong> ({session.email}).
        </p>
        <Link
          href={session.role === "clinician" ? "/clinician" : "/account"}
          className="btn-primary mt-6 w-full"
        >
          {session.role === "clinician" ? "Go to clinician portal" : "Go to my account"}
        </Link>
      </div>
    );
  }

  if (stage === "reset-sent") {
    return (
      <div className="card p-8">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold">Check your email</h1>
        <p className="mt-3 text-ink-700">
          If an account exists for <strong>{f.email || "that email"}</strong>, we&apos;ve sent a link
          to reset your password. It expires in 30 minutes.
        </p>
        <p className="hint mt-2">Prototype: no email is actually sent.</p>
        <button type="button" className="btn-secondary mt-6 w-full" onClick={() => setStage("form")}>
          Back to sign in
        </button>
      </div>
    );
  }

  return (
    <div className="card p-6 sm:p-8">
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold">
        {stage === "mfa" ? "Verify it's you" : effectiveMode === "register" ? "Create your account" : "Sign in"}
      </h1>
      {stage === "form" && (
        <p className="mt-1 text-ink-700">
          {effectiveMode === "register"
            ? "It takes about a minute. You can book straight after."
            : "Welcome back. Kia ora anō."}
        </p>
      )}

      {stage === "form" && (
        <div role="tablist" aria-label="Account type" className="mt-6 grid grid-cols-2 rounded-full bg-sand-100 p-1">
          {(["patient", "clinician"] as const).map((r) => (
            <button
              key={r}
              role="tab"
              type="button"
              aria-selected={role === r}
              onClick={() => {
                setRole(r);
                setErrors([]);
              }}
              className={`rounded-full py-2 font-semibold capitalize ${role === r ? "bg-white text-teal-800 shadow" : "text-ink-700"}`}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {errors.length > 0 && (
        <div role="alert" className="mt-5 rounded-xl border-2 border-alert-600 bg-alert-50 p-3 text-sm text-alert-700">
          <ul className="list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <form
        noValidate
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {stage === "mfa" ? (
          <>
            <p className="text-ink-700">
              Clinician accounts use two-step verification. Enter the 6-digit code from your
              authenticator app.
            </p>
            <div>
              <label htmlFor="code" className="label">Verification code</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="input text-center text-2xl tracking-[0.5em]"
                value={f.code}
                onChange={(e) => set("code", e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <p className="hint">Prototype: any 6 digits will work.</p>
            <button type="submit" className="btn-primary w-full">Verify and sign in</button>
            <button type="button" className="btn-ghost w-full" onClick={() => setStage("form")}>
              ← Back
            </button>
          </>
        ) : (
          <>
            {effectiveMode === "register" && (
              <div>
                <label htmlFor="name" className="label">Full name</label>
                <input id="name" autoComplete="name" className="input" value={f.name} onChange={(e) => set("name", e.target.value)} />
                <p className="hint mt-1">Macrons and hyphens are welcome.</p>
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">{role === "clinician" ? "Work email" : "Email"}</label>
              <input id="email" type="email" autoComplete="email" className="input" value={f.email} onChange={(e) => set("email", e.target.value)} />
            </div>
            {effectiveMode === "register" && (
              <div>
                <label htmlFor="mobile" className="label">Mobile</label>
                <input id="mobile" type="tel" autoComplete="tel" placeholder="021 123 4567" className="input" value={f.mobile} onChange={(e) => set("mobile", e.target.value)} />
                <p className="hint mt-1">For appointment reminders. We never text health details.</p>
              </div>
            )}
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="password" className="label">Password</label>
                {effectiveMode === "signin" && (
                  <button type="button" className="text-sm font-semibold text-teal-700 underline" onClick={() => setStage("reset-sent")}>
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete={effectiveMode === "register" ? "new-password" : "current-password"}
                  className="input pr-20"
                  value={f.password}
                  onChange={(e) => set("password", e.target.value)}
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                  aria-pressed={showPw}
                  onClick={() => setShowPw((s) => !s)}
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
              {effectiveMode === "register" && <p className="hint mt-1">At least 8 characters.</p>}
            </div>

            {effectiveMode === "register" && (
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 h-5 w-5 accent-teal-600" checked={f.agree} onChange={(e) => set("agree", e.target.checked)} />
                <span>
                  I agree to the terms of service and{" "}
                  <Link href="/ai-and-privacy#privacy" className="text-teal-700 underline">privacy statement</Link>.
                </span>
              </label>
            )}

            <p className="rounded-xl bg-kowhai-300/30 p-3 text-sm text-ink-900">
              Prototype: any email and password (8+ characters) will work. Don&apos;t use a real
              password.
              {role === "patient" && (
                <>
                  {" "}
                  Sign in as <strong>whetu@example.test</strong> to see a demo account with history,
                  or use the email you booked with.
                </>
              )}
            </p>

            <button type="submit" className="btn-primary w-full">
              {effectiveMode === "register" ? "Create account" : "Sign in"}
            </button>

            {role === "patient" ? (
              <p className="text-center text-ink-700">
                {effectiveMode === "register" ? "Already have an account? " : "New to UrCare? "}
                <button
                  type="button"
                  className="font-semibold text-teal-700 underline"
                  onClick={() => {
                    setMode(effectiveMode === "register" ? "signin" : "register");
                    setErrors([]);
                  }}
                >
                  {effectiveMode === "register" ? "Sign in" : "Create an account"}
                </button>
              </p>
            ) : (
              <p className="text-center text-sm text-ink-500">
                Clinician accounts are set up by your practice manager.
              </p>
            )}
          </>
        )}
      </form>
    </div>
  );
}
