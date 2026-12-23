"use client";

import { useState } from "react";

export type LocalAccount = {
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
};

const ACCOUNT_STORAGE_KEY = "student-os-account-v1";
const SESSION_STORAGE_KEY = "student-os-session-v1";

export function loadActiveAccount(): LocalAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const session = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!session) return null;
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const account = JSON.parse(raw) as LocalAccount;
    return account.email === session ? account : null;
  } catch {
    return null;
  }
}

export function signOutLocalAccount(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export default function AccountModal({
  isOpen,
  account,
  onClose,
  onAuthenticated,
  onSignOut,
}: {
  isOpen: boolean;
  account: LocalAccount | null;
  onClose: () => void;
  onAuthenticated: (account: LocalAccount) => void;
  onSignOut: () => void;
}) {
  const [error, setError] = useState("");
  const [googleNotice, setGoogleNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  function handleGoogleSignIn() {
    setError("");
    setGoogleNotice("");
    if (!googleClientId) {
      setGoogleNotice(
        "Google OAuth Client ID is not set in .env.local yet. Add NEXT_PUBLIC_GOOGLE_CLIENT_ID and authorize http://localhost:3000 in Google Cloud Console, then restart the dev server.",
      );
      return;
    }

    const w = window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              callback: (response: { access_token?: string; error?: string }) => void;
            }) => { requestAccessToken: () => void };
          };
        };
      };
    };

    const startOAuth = () => {
      const oauth2 = w.google?.accounts?.oauth2;
      if (!oauth2) {
        setError("Google Sign-In could not load. Check your connection and try again.");
        return;
      }
      setBusy(true);
      const tokenClient = oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid email profile",
        callback: (response) => {
          if (response.error || !response.access_token) {
            setBusy(false);
            setError("Google Sign-In was cancelled or failed.");
            return;
          }
          void fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${response.access_token}` },
          })
            .then((res) => res.json())
            .then((profile: { name?: string; email?: string }) => {
              if (!profile.email) {
                setError("Google did not return an email address.");
                return;
              }
              const googleAccount: LocalAccount = {
                name: profile.name || profile.email.split("@")[0],
                email: profile.email.toLowerCase(),
                passwordHash: "google-oauth",
                createdAt: new Date().toISOString(),
              };
              localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(googleAccount));
              localStorage.setItem(SESSION_STORAGE_KEY, googleAccount.email);
              onAuthenticated(googleAccount);
              onClose();
            })
            .catch(() => {
              setError("Could not fetch your Google profile. Try again.");
            })
            .finally(() => setBusy(false));
        },
      });
      tokenClient.requestAccessToken();
    };

    if (w.google?.accounts?.oauth2) {
      startOAuth();
      return;
    }

    const scriptId = "google-gsi-client";
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", startOAuth, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = startOAuth;
    script.onerror = () => setError("Could not load Google Sign-In script.");
    document.head.appendChild(script);
  }

  return (
    <div className="account-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="account-modal" role="dialog" aria-modal="true" aria-label="Google Sign-In">
        <div className="account-head">
          <div>
            <h2>{account ? "Your Google account" : "Sign in to Student OS"}</h2>
            <small>{account ? "Connected on this device" : "One-tap direct login via Google"}</small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        {account ? (
          <div className="account-signed-in">
            <div className="account-badge">
              <span className="account-avatar">{account.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <b>{account.name}</b>
                <small>{account.email}</small>
              </div>
            </div>
            <p className="account-note">
              Your tasks, notes, timetable, and focus history remain privately stored on this device.
            </p>
            <div className="account-actions">
              <button type="button" className="subtle-button" onClick={onClose}>Done</button>
              <button
                type="button"
                className="danger-button"
                onClick={() => {
                  signOutLocalAccount();
                  onSignOut();
                  onClose();
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="account-google-only">
            <button type="button" className="account-google-btn" onClick={handleGoogleSignIn} disabled={busy}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z" />
              </svg>
              <span>{busy ? "Connecting to Google…" : "Continue with Google"}</span>
            </button>
            {error && <div className="inline-error">{error}</div>}
            {googleNotice && <div className="account-setup-notice">{googleNotice}</div>}
            <p className="account-note">
              Direct Google authentication — no passwords to type or remember.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
