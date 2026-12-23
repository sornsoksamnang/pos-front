"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import { onSessionExpired } from "@/lib/api";
import { auth } from "@/lib/endpoints";
import { clearSession, loadSession, saveSession } from "@/lib/session";
import type { Session, User } from "@/lib/types";

interface SessionContextValue {
  user: User | null;
  /** When the sign-in token stops working; the app signs out at this time. */
  expiresAt: string | null;
  isAdmin: boolean;
  signIn: (username: string, password: string) => Promise<User>;
  signOut: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // The session lives in localStorage, so this subtree can only render in the browser.
  use(browser("The signed-in user is stored in localStorage."));

  const [session, setSession] = useState<Session | null>(() => loadSession());

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  useEffect(() => {
    onSessionExpired(() => setSession(null));
    return () => onSessionExpired(null);
  }, []);

  // The role or name may have changed since sign-in (an admin edited the account), so
  // ask the API who we are when the app opens and whenever the tab comes back into view.
  // A disabled account gets a 401 here, which signs it out through onSessionExpired.
  const token = session?.token;
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    function refresh() {
      auth
        .me()
        .then((user) => {
          if (cancelled) return;
          setSession((current) => {
            if (!current || current.token !== token) return current;
            const next = { ...current, user };
            saveSession(next);
            return next;
          });
        })
        .catch(() => {});
    }

    function onVisible() {
      if (document.visibilityState === "visible") refresh();
    }

    refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [token]);

  // Sign out automatically when the token's lifetime runs out.
  useEffect(() => {
    if (!session) return;
    const remaining = new Date(session.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(signOut, Math.max(remaining, 0));
    return () => window.clearTimeout(timer);
  }, [session, signOut]);

  const signIn = useCallback(async (username: string, password: string) => {
    const next = await auth.login(username, password);
    saveSession(next);
    setSession(next);
    return next.user;
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user: session?.user ?? null,
      expiresAt: session?.expiresAt ?? null,
      isAdmin: session?.user.role === "ADMIN",
      signIn,
      signOut,
    }),
    [session, signIn, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const context = use(SessionContext);
  if (!context) throw new Error("useSession must be used inside <SessionProvider>");
  return context;
}

/** For screens that only render once someone is signed in. */
export function useCurrentUser() {
  const { user, ...rest } = useSession();
  if (!user) throw new Error("useCurrentUser called without a signed-in user");
  return { user, ...rest };
}
