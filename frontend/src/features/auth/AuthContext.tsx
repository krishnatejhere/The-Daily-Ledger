import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  accessToken: string | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getErrorMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : fallback;
  return message.slice(0, 500);
}

function removeOAuthCallbackParams(): void {
  const url = new URL(window.location.href);
  const callbackKeys = ["code", "error", "error_code", "error_description", "state"];
  let changed = false;

  for (const key of callbackKeys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }

  const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
  if (callbackKeys.some((key) => hashParams.has(key))) {
    for (const key of callbackKeys) {
      hashParams.delete(key);
    }
    url.hash = hashParams.size ? hashParams.toString() : "";
    changed = true;
  }

  if (changed) {
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }
}

function readOAuthCallbackError(): string | null {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const params = query.has("error") || query.has("error_description") ? query : hash;
  const error = params.get("error");
  const errorCode = params.get("error_code");
  const description = params.get("error_description");

  if (!error && !errorCode && !description) return null;

  const safeDescription = description?.replace(/(external code:\s*)\S+/i, "$1[redacted]");
  const message = (safeDescription || error || "Google sign-in failed.").slice(0, 500);
  console.error("[auth] OAuth callback failed", {
    error,
    errorCode,
  });
  removeOAuthCallbackParams();
  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const callbackError = readOAuthCallbackError();
    if (callbackError) {
      setAuthError(callbackError);
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (event === "INITIAL_SESSION") {
        setLoading(false);
      }
      if (event === "SIGNED_IN") {
        setAuthError(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) throw error;
    } catch (error) {
      const message = getErrorMessage(error, "Google sign-in could not be started.");
      console.error("[auth] Google sign-in could not be started", { message });
      setAuthError(message);
      throw error;
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (error) {
      const message = getErrorMessage(error, "Email sign-in failed.");
      console.error("[auth] Email sign-in failed", { message });
      setAuthError(message);
      throw error;
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return { needsEmailConfirmation: data.session === null };
    } catch (error) {
      const message = getErrorMessage(error, "Email sign-up failed.");
      console.error("[auth] Email sign-up failed", { message });
      setAuthError(message);
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      const message = getErrorMessage(error, "Sign-out failed.");
      console.error("[auth] Sign-out failed", { message });
      setAuthError(message);
      throw error;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        accessToken: session?.access_token ?? null,
        loading,
        authError,
        clearAuthError,
        signInWithGoogle,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
