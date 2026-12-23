"use client";

export function tapHaptic(ms = 10): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(ms);
  } catch {
    // Ignore unsupported or blocked vibration calls.
  }
}
