"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getAuthRedirectUrl } from "@/lib/supabase/redirect";
import "./login.css";

type AuthMode = "signin" | "signup" | "otp" | "forgot";

const RESEND_COOLDOWN_SEC = 60;

function friendlyAuthError(message: string, fallback: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("error sending confirmation email")) {
    return "Supabase Auth could not send the confirmation email. Configure a working SMTP provider in your Supabase project's Authentication settings, then try again.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please try again.";
  }
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("token has expired") || lower.includes("expired")) {
    return "That 6-digit code has expired. Click Resend code for a fresh one.";
  }
  if (lower.includes("invalid") && lower.includes("token")) {
    return "That 6-digit code is incorrect. Double-check your email and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please verify your email with the 6-digit code we sent before signing in.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  return message || fallback;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/dashboard";
  const initialUrlError =
    searchParams.get("error") === "auth_failed"
      ? "Authentication could not be completed. Please try again."
      : "";

  const [mode, setMode] = useState<AuthMode>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialUrlError);
  const [info, setInfo] = useState("");

  function withTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("Request timed out reaching Supabase. Check your internet connection and try again.")),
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

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setInfo("");
  }

  async function handleSignIn(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!isSupabaseConfigured()) {
      setError("Supabase auth is not configured on this environment yet.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await withTimeout(
        supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        }),
      );
      if (signInError) {
        if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setMode("otp");
          setInfo("Enter the 6-digit verification code sent to your email, or resend a new one.");
        } else {
          setError(friendlyAuthError(signInError.message, "Could not sign in."));
        }
        return;
      }
      router.replace(safeNext);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("Supabase auth is not configured on this environment yet.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signUpError } = await withTimeout(
        supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeNext)}`),
            data: {
              display_name: displayName.trim() || email.split("@")[0],
            },
          },
        }),
      );
      if (signUpError) {
        setError(friendlyAuthError(signUpError.message, "Could not create your account."));
        return;
      }
      // Supabase returns empty identities when email already exists with confirmation enabled.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError("An account with this email already exists. Try signing in instead.");
        return;
      }
      setOtpDigits(["", "", "", "", "", ""]);
      setMode("otp");
      setCooldown(RESEND_COOLDOWN_SEC);
      setInfo(`We sent a 6-digit verification code to ${email.trim()}.`);
      window.setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    const token = otpDigits.join("").replace(/\D/g, "");
    if (token.length !== 6) {
      setError("Enter all 6 digits from your verification email.");
      return;
    }
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await withTimeout(
        supabase.auth.verifyOtp({
          email: email.trim(),
          token,
          type: "signup",
        }),
      );
      if (verifyError) {
        setError(friendlyAuthError(verifyError.message, "Could not verify that code."));
        return;
      }
      router.replace(safeNext);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not verify that code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    if (cooldown > 0 || busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: resendError } = await withTimeout(
        supabase.auth.resend({
          type: "signup",
          email: email.trim(),
          options: {
            emailRedirectTo: getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeNext)}`),
          },
        }),
      );
      if (resendError) {
        setError(friendlyAuthError(resendError.message, "Could not resend code."));
        return;
      }
      setCooldown(RESEND_COOLDOWN_SEC);
      setInfo("A fresh 6-digit verification code has been sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not resend code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!isSupabaseConfigured()) {
      setError("Supabase auth is not configured on this environment yet.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAuthRedirectUrl("/auth/callback?next=/profile"),
      });
      // Generic message to prevent email enumeration.
      setInfo("If an account exists for that email, we've sent a password reset link.");
    } catch {
      setInfo("If an account exists for that email, we've sent a password reset link.");
    } finally {
      setBusy(false);
    }
  }

  function handleOtpChange(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setError("");
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    setError("");
    otpRefs.current[Math.min(5, pasted.length)]?.focus();
  }

  return (
    <main className="sos-auth-shell">
      <section className="sos-auth-card" aria-label="Student OS Authentication">
        <div className="sos-auth-brand">
          <span className="sos-auth-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
            </svg>
          </span>
          <span>student<b>OS</b></span>
        </div>

        <div className="sos-auth-heading">
          <h1>
            {mode === "signin"
              ? "Welcome back"
              : mode === "signup"
                ? "Create your account"
                : mode === "otp"
                  ? "Verify your email"
                  : "Reset your password"}
          </h1>
          <p>
            {mode === "signin"
              ? "Sign in to access your private study workspace."
              : mode === "signup"
                ? "Join the open beta with 6-digit email verification."
                : mode === "otp"
                  ? `Enter the 6-digit code sent to ${email || "your inbox"}.`
                  : "Enter your email and we'll send a reset link if an account exists."}
          </p>
        </div>

        {(mode === "signin" || mode === "signup") && (
          <div className="sos-auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={mode === "signin" ? "active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={mode === "signup" ? "active" : ""}
              onClick={() => switchMode("signup")}
            >
              Sign up
            </button>
          </div>
        )}

        {error && <div className="sos-auth-error" role="alert">{error}</div>}
        {info && <div className="sos-auth-info" role="status">{info}</div>}

        {mode === "signin" && (
          <form className="sos-auth-form" onSubmit={(e) => void handleSignIn(e)}>
            <div className="sos-auth-field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
            </div>
            <div className="sos-auth-field">
              <div className="sos-auth-field-row">
                <label htmlFor="auth-password">Password</label>
                <button type="button" className="sos-auth-link" onClick={() => switchMode("forgot")}>
                  Forgot password?
                </button>
              </div>
              <input
                id="auth-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}

        {mode === "signup" && (
          <form className="sos-auth-form" onSubmit={(e) => void handleSignUp(e)}>
            <div className="sos-auth-field">
              <label htmlFor="auth-name">Display name</label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                maxLength={40}
              />
            </div>
            <div className="sos-auth-field">
              <label htmlFor="auth-signup-email">Email</label>
              <input
                id="auth-signup-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
            </div>
            <div className="sos-auth-field">
              <label htmlFor="auth-signup-password">Password</label>
              <input
                id="auth-signup-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy}>
              {busy ? "Sending code…" : "Create account"}
            </button>
          </form>
        )}

        {mode === "otp" && (
          <form className="sos-auth-form" onSubmit={(e) => void handleVerifyOtp(e)}>
            <div className="sos-otp-grid" role="group" aria-label="6-digit verification code">
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  className="sos-otp-box"
                  value={digit}
                  aria-label={`Digit ${index + 1}`}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  onPaste={handleOtpPaste}
                />
              ))}
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy}>
              {busy ? "Verifying…" : "Verify & continue"}
            </button>
            <div className="sos-auth-foot">
              <button type="button" className="sos-auth-link" onClick={() => switchMode("signup")}>
                ← Change email
              </button>
              <button
                type="button"
                className="sos-auth-link"
                disabled={cooldown > 0 || busy}
                onClick={() => void handleResendOtp()}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </form>
        )}

        {mode === "forgot" && (
          <form className="sos-auth-form" onSubmit={(e) => void handleForgotPassword(e)}>
            <div className="sos-auth-field">
              <label htmlFor="auth-forgot-email">Email</label>
              <input
                id="auth-forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <button type="button" className="sos-auth-link" onClick={() => switchMode("signin")}>
              ← Back to sign in
            </button>
          </form>
        )}

        <Link href="/" className="sos-auth-back">
          Continue to Student OS workspace →
        </Link>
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
