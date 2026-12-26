"use client";

import { Capacitor } from "@capacitor/core";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { attachNativeAuthCallbackListener } from "@/lib/supabase/native-callback";
import { getAuthRedirectUrl, getSafeRedirectPath } from "@/lib/supabase/redirect";
import "./login.css";

const GOOGLE_DRIVE_BACKUP_SCOPE = "https://www.googleapis.com/auth/drive.file";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = getSafeRedirectPath(searchParams.get("next"), "/dashboard");
  const urlError = searchParams.get("error");
  const initialUrlError =
    urlError === "auth_failed" || urlError === "access_denied"
      ? "Google sign-in could not be completed. Please try again."
      : "";

  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(initialUrlError);

  useEffect(() => attachNativeAuthCallbackListener(() => {
    setGoogleBusy(false);
    router.replace(safeNext);
    router.refresh();
  }), [router, safeNext]);

  function withTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("Request timed out reaching Google sign-in. Check your internet connection and try again.")),
        ms,
      );
      promise.then(
        (value) => {
          window.clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          window.clearTimeout(timer);
          reject(err);
        },
      );
    });
  }

  async function handleGoogleSignIn() {
    setError("");
    if (!isSupabaseConfigured()) {
      setError("Authentication is not configured on this environment yet.");
      return;
    }
    setGoogleBusy(true);
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
      const settingsRes = await withTimeout(
        fetch(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/settings`, {
          headers: { apikey: supabaseKey },
        }),
        8000,
      );
      if (settingsRes.ok) {
        const settings = (await settingsRes.json()) as { external?: { google?: boolean } };
        if (!settings.external?.google) {
          setError("Google sign-in is currently unavailable. Please try again in a moment.");
          setGoogleBusy(false);
          return;
        }
      }

      const supabase = createSupabaseBrowserClient();
      const redirectTo = getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeNext)}`);
      const isAndroidApp = Capacitor.getPlatform() === "android";
      const { data, error: oauthError } = await withTimeout(
        supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            skipBrowserRedirect: isAndroidApp,
            scopes: `openid email profile ${GOOGLE_DRIVE_BACKUP_SCOPE}`,
            queryParams: {
              prompt: "select_account",
              access_type: "online",
            },
          },
        }),
      );
      if (oauthError) {
        setError("Could not start Google sign-in. Please try again.");
        setGoogleBusy(false);
        return;
      }
      if (isAndroidApp && data?.url) {
        window.open(data.url, "_system");
        setGoogleBusy(false);
      }
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not start Google sign-in. Please try again.",
      );
      setGoogleBusy(false);
    }
  }

  return (
    <main className="sos-auth-shell">
      <section className="sos-auth-card" aria-label="Student OS Google Sign-In">
        <div className="sos-auth-brand">
          <span className="sos-auth-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
            </svg>
          </span>
          <span>student<b>OS</b></span>
        </div>

        <div className="sos-auth-heading">
          <h1>Sign in to Student OS</h1>
          <p>Continue directly with your Google account — no passwords or typing required. You can change your display name anytime in Settings.</p>
        </div>

        {error && <div className="sos-auth-error" role="alert">{error}</div>}

        <button
          type="button"
          className="sos-google-btn"
          disabled={googleBusy}
          onClick={() => void handleGoogleSignIn()}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.3A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.3V6.6H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4-3.1z" />
            <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
          </svg>
          <span>{googleBusy ? "Opening Google…" : "Continue with Google"}</span>
        </button>

        <Link href="/" className="sos-auth-back">
          Continue to Student OS workspace →
        </Link>

        <div className="sos-auth-security-note">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>One-tap Google PKCE OAuth · Encrypted session · Local-first study data</span>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="sos-auth-shell" />}>
      <LoginForm />
    </Suspense>
  );
}
