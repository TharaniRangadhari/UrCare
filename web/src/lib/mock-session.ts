"use client";

// MOCK SESSION FOR THE UI PROTOTYPE ONLY.
// Stores a fake signed-in user in localStorage so the sign-in flow can be
// clicked through. It is not secure and checks no password. Replace with a
// managed identity provider (e.g. Auth0 or Clerk, MFA for clinicians) and
// server-side session checks when the backend is built.

import { useSyncExternalStore } from "react";
import { EMAIL_COOKIE } from "./session-cookie";

export type Role = "patient" | "clinician";
export interface Session {
  role: Role;
  name: string;
  email: string;
}

const KEY = "urcare.mockSession";
const EVENT = "urcare-session";

function read(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function signIn(session: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(session));
  document.cookie = `${EMAIL_COOKIE}=${encodeURIComponent(session.email.toLowerCase())}; path=/; SameSite=Lax`;
  window.dispatchEvent(new Event(EVENT));
}

let lastSignOut = 0;
/** True for a moment after a deliberate sign-out, so guards don't bounce to sign-in. */
export const justSignedOut = () => Date.now() - lastSignOut < 3000;

export function signOut() {
  lastSignOut = Date.now();
  window.localStorage.removeItem(KEY);
  document.cookie = `${EMAIL_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/**
 * Returns the raw session string so React can compare snapshots cheaply.
 * `undefined` on the server / first render means "not known yet".
 */
function useRawSession() {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export function useSession(): { session: Session | null; ready: boolean } {
  const raw = useRawSession();
  if (raw === undefined) return { session: null, ready: false };
  if (!raw) return { session: null, ready: true };
  try {
    return { session: JSON.parse(raw) as Session, ready: true };
  } catch {
    return { session: null, ready: true };
  }
}

/** Only allow internal redirect targets like "/account". */
export function safeNext(next: string | null | undefined, fallback: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
