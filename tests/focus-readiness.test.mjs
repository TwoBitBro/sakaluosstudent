import test from "node:test";
import assert from "node:assert/strict";
import { getFocusSetupPrompt } from "../src/lib/focus-readiness.ts";

function status(overrides = {}) {
  return {
    exactAlarmAccess: false,
    dndAccess: false,
    dndEnabled: false,
    accessibilityConsent: false,
    accessibilityEnabled: false,
    blockingEnabled: false,
    selectedPackages: [],
    dndRestorePending: false,
    activeSession: null,
    ...overrides,
  };
}

test("Focus timer needs no setup when optional device controls are off", () => {
  assert.equal(getFocusSetupPrompt(status(), { phase: "focus" }), null);
});

test("DND setup is contextual, first, and can be skipped without blocking the timer", () => {
  assert.equal(getFocusSetupPrompt(status({ dndEnabled: true }), { phase: "focus" }), "dnd");
  assert.equal(getFocusSetupPrompt(status({ dndEnabled: true }), {
    phase: "focus",
    skipDndPrompt: true,
  }), null);
  assert.equal(getFocusSetupPrompt(status({ dndEnabled: true, dndAccess: true }), {
    phase: "focus",
  }), null);
});

test("app blocking setup is required only when enabled and not yet ready", () => {
  assert.equal(getFocusSetupPrompt(status({ blockingEnabled: true }), { phase: "focus" }), "blocking");
  assert.equal(getFocusSetupPrompt(status({
    blockingEnabled: true,
    accessibilityConsent: true,
    accessibilityEnabled: true,
    selectedPackages: ["com.example.distraction"],
  }), { phase: "focus" }), null);
  assert.equal(getFocusSetupPrompt(status({ blockingEnabled: true }), {
    phase: "focus",
    skipBlockingPrompt: true,
  }), null);
});

test("break timers do not prompt for focus-only device controls", () => {
  assert.equal(getFocusSetupPrompt(status({
    dndEnabled: true,
    blockingEnabled: true,
  }), { phase: "break" }), null);
});
