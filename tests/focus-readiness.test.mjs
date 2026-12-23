import test from "node:test";
import assert from "node:assert/strict";
import { getFocusSetupPrompt } from "../src/lib/focus-readiness.ts";

function status(overrides = {}) {
  return {
    exactAlarmAccess: false,
    dndAccess: false,
    dndEnabled: false,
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

test("break timers do not prompt for focus-only device controls", () => {
  assert.equal(getFocusSetupPrompt(status({
    dndEnabled: true,
  }), { phase: "break" }), null);
});
