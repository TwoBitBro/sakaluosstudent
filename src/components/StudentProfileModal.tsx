"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { saveStudentProfile, type StudentProfile } from "@/lib/student-profile";

export default function StudentProfileModal({
  profile,
  onClose,
  onSave,
}: {
  profile: StudentProfile | null;
  onClose: () => void;
  onSave: (profile: StudentProfile) => void;
}) {
  const [username, setUsername] = useState(profile?.username || "");
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const nextProfile = saveStudentProfile(username, profile);
      onSave(nextProfile);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your username.");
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
            <h2 id="student-profile-title">{profile ? "Change your username" : "Set your username"}</h2>
            <small>No login required · saved privately on this device</small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form className="account-profile-form" onSubmit={handleSubmit}>
          <label htmlFor="student-username">Username</label>
          <div className="account-username-field">
            <span aria-hidden="true">@</span>
            <input
              id="student-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              minLength={3}
              maxLength={24}
              required
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "student-username-error" : "student-username-help"}
              autoFocus
            />
          </div>
          {error
            ? <div id="student-username-error" className="inline-error" role="alert">{error}</div>
            : <small id="student-username-help" className="account-username-help">3–24 letters, numbers, dots, underscores, or hyphens.</small>}
          <p className="account-note">
            Pick any display name for your dashboard and Study Duels. No account, email, or password needed — your study data stays private on this device.
          </p>
          <div className="account-actions">
            <button type="button" className="subtle-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="account-save-btn">Save username</button>
          </div>
          <Link href="/login" className="text-button" style={{ alignSelf: "center", marginTop: 4, textDecoration: "none" }}>
            Sign in / Sign up with Email OTP →
          </Link>
        </form>
      </div>
    </div>
  );
}
