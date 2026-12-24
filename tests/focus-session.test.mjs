import test from "node:test";
import assert from "node:assert/strict";
import {
  createFocusSession,
  getCompletedFocusMinutes,
  getFocusSessionRemainingSeconds,
  parseFocusSession,
  pauseFocusSession,
  resumeFocusSession,
} from "../src/lib/focus-session.ts";

test("focus session countdown is derived from its absolute deadline", () => {
  const session = createFocusSession("session-1", "focus", 25, 1500, 1000);

  assert.equal(getFocusSessionRemainingSeconds(session, 1000 + 62_000), 1438);
  assert.equal(getFocusSessionRemainingSeconds(session, session.endAt + 1), 0);
});

test("completed focus time counts elapsed whole minutes", () => {
  const session = createFocusSession("session-logged", "focus", 25, 1500, 1000);
  assert.equal(getCompletedFocusMinutes(session, 1000 + 602_000), 10);
  assert.equal(getCompletedFocusMinutes(session, 1000 + 30_000), 0);
});

test("paused focus session keeps its remaining time across restoration", () => {
  const running = createFocusSession("session-2", "focus", 25, 1500, 5000);
  const paused = pauseFocusSession(running, 38_500);
  const restored = parseFocusSession(JSON.parse(JSON.stringify(paused)));
  assert.ok(restored);
  assert.equal(restored.endAt, null);
  assert.equal(restored.remainingSeconds, 1467);

  const resumed = resumeFocusSession(restored, 100_000);
  assert.equal(resumed.id, "session-2");
  assert.equal(resumed.endAt, 100_000 + 1_467_000);
});

test("invalid saved focus session data is rejected", () => {
  assert.equal(parseFocusSession({ id: "bad", phase: "other", durationMinutes: 0 }), null);
  assert.equal(parseFocusSession({
    id: "too-long",
    phase: "focus",
    durationMinutes: 181,
    endAt: 1,
    remainingSeconds: 100,
  }), null);
  assert.equal(parseFocusSession({
    id: "   ",
    phase: "focus",
    durationMinutes: 25,
    endAt: null,
    remainingSeconds: 1500,
  }), null);
  assert.equal(parseFocusSession(null), null);
});
