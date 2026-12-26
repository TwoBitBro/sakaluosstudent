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
import { getAuthRedirectUrl, getSafeRedirectPath } from "@/lib/supabase/redirect";
import "./login.css";

type AuthMode = "signin" | "signup" | "otp" | "forgot";

const RESEND_COOLDOWN_SEC = 60;
const MIN_PASSWORD_LENGTH = 8;

function getPasswordStrength(value: string): { label: string; pct: number; color: string } {
  if (!value) return { label: "", pct: 0, color: "#e5e7eb" };
  let score = 0;
  if (value.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;

  if (score <= 1) return { label: "Weak", pct: 25, color: "#dc2626" };
  if (score === 2) return { label: "Fair", pct: 50, color: "#d97706" };
  if (score <= 4) return { label: "Strong", pct: 75, color: "#16a34a" };
  return { label: "Very strong", pct: 100, color: "#0f766e" };
}

function friendlyAuthError(message: string, fallback: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("unsupported provider") || lower.includes("provider is not enabled")) {
    return "Google sign-in is not enabled yet in Supabase. Turn on Google under Authentication → Providers, then try again.";
  }
  if (lower.includes("error sending confirmation email")) {
    return "Could not send the confirmation email. Configure a working SMTP provider in Supabase Authentication settings and try again.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please try again.";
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
  if (lower.includes("password should be at least")) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return fallback;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = getSafeRedirectPath(searchParams.get("next"), "/dashboard");
  const urlError = searchParams.get("error");
  const initialUrlError =
    urlError === "auth_failed" || urlError === "access_denied"
      ? "Authentication could not be completed. Please try again."
      : "";

  const [mode, setMode] = useState<AuthMode>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(initialUrlError);
  const [info, setInfo] = useState("");

  function withTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error("Request timed out reaching the auth server. Check your internet connection and try again.")),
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
    setShowPassword(false);
  }

  async function handleGoogleSignIn() {
    setError("");
    setInfo("");
    if (!isSupabaseConfigured()) {
      setError("Supabase auth is not configured on this environment yet.");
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
          setError(
            "Google sign-in is not turned on in Supabase yet. Go to Supabase → Authentication → Providers → Google, enable it with your Google Client ID & Secret, and try again.",
          );
          setGoogleBusy(false);
          return;
        }
      }

      const supabase = createSupabaseBrowserClient();
      const redirectTo = getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeNext)}`);
      const { error: oauthError } = await withTimeout(
        supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            queryParams: {
              prompt: "select_account",
            },
          },
        }),
      );
      if (oauthError) {
        setError(friendlyAuthError(oauthError.message, "Could not start Google sign-in."));
        setGoogleBusy(false);
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? friendlyAuthError(reason.message, "Could not start Google sign-in.")
          : "Could not start Google sign-in.",
      );
      setGoogleBusy(false);
    }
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
          setError(friendlyAuthError(signInError.message, "Could not sign in. Please try again."));
        }
        return;
      }
      router.replace(safeNext);
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not sign in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (!isSupabaseConfigured()) {
      setError("Supabase auth is not configured on this environment yet.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signUpError } = await withTimeout(
        supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(`/auth/callback?next=${encodeURIComponent(safeNext)}`),
            data: {
              display_name: displayName.trim().slice(0, 40) || email.split("@")[0].slice(0, 40),
            },
          },
        }),
      );
      if (signUpError) {
        setError(friendlyAuthError(signUpError.message, "Could not create your account."));
        return;
      }
      // Always advance to OTP with generic copy to prevent email enumeration.
      setOtpDigits(["", "", "", "", "", ""]);
      setMode("otp");
      setCooldown(RESEND_COOLDOWN_SEC);
      setInfo(
        `If ${email.trim()} is eligible for a new account, we've sent a 6-digit verification code.`,
      );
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
      setInfo("If that email needs verification, a fresh 6-digit code has been sent.");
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
      await withTimeout(
        supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: getAuthRedirectUrl("/auth/callback?next=/profile-and-settings"),
        }),
      );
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

  const strength = getPasswordStrength(password);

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
          <>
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

            <button
              type="button"
              className="sos-google-btn"
              disabled={busy || googleBusy}
              onClick={() => void handleGoogleSignIn()}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.3A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.3V6.6H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4-3.1z" />
                <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
              </svg>
              <span>{googleBusy ? "Redirecting to Google…" : "Continue with Google"}</span>
            </button>

            <div className="sos-auth-divider">or with email</div>
          </>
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
              <div className="sos-pw-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="sos-pw-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy || googleBusy}>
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
              <div className="sos-pw-wrap">
                <input
                  id="auth-signup-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                />
                <button
                  type="button"
                  className="sos-pw-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {password.length > 0 && (
                <div className="sos-pw-meter" aria-live="polite">
                  <span className="sos-pw-meter-bar">
                    <i style={{ width: `${strength.pct}%`, background: strength.color }} />
                  </span>
                  <span>{strength.label}</span>
                </div>
              )}
            </div>
            <button type="submit" className="sos-auth-submit" disabled={busy || googleBusy}>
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

        <div className="sos-auth-security-note">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>PKCE OAuth · Encrypted session · Local-first study data</span>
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
