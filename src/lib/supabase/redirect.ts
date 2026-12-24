import { Capacitor } from "@capacitor/core";

export const ANDROID_AUTH_CALLBACK = "app.vercel.sakaluosstudent://auth/callback";

/**
 * Centralized redirect URL helper for Supabase OAuth and Email verification.
 * - On Capacitor Android APK: returns `app.vercel.sakaluosstudent://auth/callback`
 * - On web browser: uses current origin + path
 * - During SSR: falls back to NEXT_PUBLIC_SITE_URL or http://localhost:3000
 */
export function getAuthRedirectUrl(path = "/auth/callback"): string {
  if (typeof window !== "undefined" && Capacitor.getPlatform() === "android") {
    return ANDROID_AUTH_CALLBACK;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${normalizedPath}`;
  }

  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${normalizedPath}`;
}
