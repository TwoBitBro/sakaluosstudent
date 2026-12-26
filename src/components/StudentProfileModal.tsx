"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { saveStudentProfile, type StudentProfile } from "@/lib/student-profile";

export type AuthUserSummary = {
  id: string;
  email: string;
  displayName: string;
};

export default function StudentProfileModal({
  profile,
  authUser,
  onClose,
  onSave,
  onAuthNameSaved,
  onSignedOut,
}: {
  profile: StudentProfile | null;
  authUser?: AuthUserSummary | null;
  onClose: () => void;
  onSave: (profile: StudentProfile) => void;
  onAuthNameSaved?: (displayName: string) => void;
  onSignedOut?: () => void;
}) {
  const [name, setName] = useState(
    authUser ? authUser.displayName : profile?.username || "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (authUser) {
      const cleaned = name.trim().replace(/\s+/g, " ");
      if (cleaned.length < 2 || cleaned.length > 40) {
        setError("Display name must be between 2 and 40 characters.");
        return;
      }
      if (!isSupabaseConfigured()) {
        setError("Auth is not configured on this environment.");
        return;
      }
      setBusy(true);
      try {
        const supabase = createSupabaseBrowserClient();
        const { error: dbErr } = await supabase
          .from("profiles")
          .update({ display_name: cleaned })
          .eq("id", authUser.id);
        if (dbErr) throw dbErr;

        await supabase.auth.updateUser({ data: { display_name: cleaned } });
        onAuthNameSaved?.(cleaned);
        onClose();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not update your display name.");
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      const nextProfile = saveStudentProfile(name, profile);
      onSave(nextProfile);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your username.");
    }
  }

  async function handleSignOut() {
    if (!isSupabaseConfigured()) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: outErr } = await supabase.auth.signOut();
      if (outErr) throw outErr;
      onSignedOut?.();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out.");
      setBusy(false);
    }
  }

  return (
    <div
      className="account-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="account-modal" role="dialog" aria-modal="true" aria-labelledby="student-profile-title">
        <div className="account-head">
          <div>
            <h2 id="student-profile-title">
              {authUser
                ? "Change your display name"
                : profile
                  ? "Change your username"
                  : "Set your username"}
            </h2>
            <small>
              {authUser
                ? `Signed in as ${authUser.email}`
                : "No login required · saved privately on this device"}
            </small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form className="account-profile-form" onSubmit={(e) => void handleSubmit(e)}>
          <label htmlFor="student-username">{authUser ? "Display name" : "Username"}</label>
          <div className="account-username-field">
            {!authUser && <span aria-hidden="true">@</span>}
            <input
              id="student-username"
              name="username"
              type="text"
              autoComplete={authUser ? "name" : "username"}
              autoCapitalize={authUser ? "words" : "none"}
              spellCheck={false}
              minLength={authUser ? 2 : 3}
              maxLength={authUser ? 40 : 24}
              required
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "student-username-error" : "student-username-help"}
              autoFocus
            />
          </div>
          {error
            ? <div id="student-username-error" className="inline-error" role="alert">{error}</div>
            : (
              <small id="student-username-help" className="account-username-help">
                {authUser
                  ? "2–40 characters. Synced to your account across devices."
                  : "3–24 letters, numbers, dots, underscores, or hyphens."}
              </small>
            )}
          <p className="account-note">
            {authUser
              ? "This name is shown in your dashboard greeting, topbar, and Study Duels."
              : "Pick any display name for your dashboard and Study Duels. No account, email, or password needed — your study data stays private on this device."}
          </p>
          <div className="account-actions">
            <button type="button" className="subtle-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="account-save-btn" disabled={busy}>
              {busy ? "Saving…" : authUser ? "Save name" : "Save username"}
            </button>
          </div>
          {authUser ? (
            <button
              type="button"
              className="text-button"
              style={{ alignSelf: "center", marginTop: 4 }}
              disabled={busy}
              onClick={() => void handleSignOut()}
            >
              Sign out of this device
            </button>
          ) : (
            <Link href="/login" className="text-button" style={{ alignSelf: "center", marginTop: 4, textDecoration: "none" }}>
              Sign in / Sign up with Google or Email →
            </Link>
          )}
        </form>
      </div>
    </div>
  );
}
