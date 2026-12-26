"use client";

import { createSupabaseBrowserClient, isSupabaseConfigured } from "./client";

declare global {
  interface Window {
    __studentOsPendingAuthUrl?: string;
  }
}

export async function consumeNativeAuthUrl(rawUrl: string): Promise<boolean> {
  if (!rawUrl || !isSupabaseConfigured()) return false;
  try {
    const supabase = createSupabaseBrowserClient();
    const parsed = new URL(rawUrl);

    // 1. PKCE authorization code flow (?code=...)
    const code = parsed.searchParams.get("code");
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return true;
    }

    // 2. Implicit hash fallback (#access_token=...&refresh_token=...)
    if (parsed.hash && parsed.hash.length > 1) {
      const hashParams = new URLSearchParams(parsed.hash.slice(1));
      const access_token = hashParams.get("access_token");
      const refresh_token = hashParams.get("refresh_token");
      if (access_token && refresh_token) {
        const { error } = await supabase.auth.setSession({ access_token, refresh_token });
        if (!error) return true;
      }
    }
  } catch {
    // Ignore malformed callback URLs.
  }
  return false;
}

/**
 * Subscribes to Android Capacitor deep-link auth callbacks delivered by MainActivity.
 */
export function attachNativeAuthCallbackListener(onSuccess: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;

  const handleUrl = (url?: string) => {
    if (!url) return;
    if (window.__studentOsPendingAuthUrl === url) {
      delete window.__studentOsPendingAuthUrl;
    }
    void consumeNativeAuthUrl(url).then((ok) => {
      if (ok) onSuccess();
    });
  };

  if (window.__studentOsPendingAuthUrl) {
    handleUrl(window.__studentOsPendingAuthUrl);
  }

  const onEvent = (event: Event) => {
    const detail = (event as CustomEvent<{ url?: string }>).detail;
    handleUrl(detail?.url);
  };

  window.addEventListener("studentos-auth-callback", onEvent);
  return () => window.removeEventListener("studentos-auth-callback", onEvent);
}
