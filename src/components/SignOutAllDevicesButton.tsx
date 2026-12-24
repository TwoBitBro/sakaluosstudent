"use client";

import { useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function SignOutAllDevicesButton({
  onStatus,
  className = "subtle-button",
}: {
  onStatus?: (message: string) => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function handleSignOutAll() {
    if (!isSupabaseConfigured()) {
      onStatus?.("Supabase auth is not configured on this build.");
      return;
    }
    if (!window.confirm("Sign out of Student OS on ALL devices?")) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut({ scope: "global" });
      if (error) throw error;
      onStatus?.("Signed out of all devices.");
      window.location.assign("/login");
    } catch (reason) {
      onStatus?.(
        reason instanceof Error ? reason.message : "Could not sign out of all devices.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => void handleSignOutAll()}
    >
      {busy ? "Signing out…" : "Sign out of all devices"}
    </button>
  );
}
