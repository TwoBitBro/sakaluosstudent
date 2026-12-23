import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDailyProgress } from "../src/lib/daily-progress.ts";

describe("daily progress chart data", () => {
  it("returns a fixed-size chronological range and reads each activity independently", () => {
    const now = Date.UTC(2026, 11, 18, 12);
    const activity = buildDailyProgress(7, {
      focusMinutes: { "2026-12-17": 45 },
      completedTasks: { "2026-12-17": 2 },
      flashcardsReviewed: { "2026-12-18": 8 },
    }, now);

    assert.equal(activity.length, 7);
    assert.equal(activity[0].key, "2026-12-12");
    assert.equal(activity[6].key, "2026-12-18");
    assert.deepEqual(activity[5], {
      key: "2026-12-17",
      label: "Dec 17",
      focusMinutes: 45,
      completedTasks: 2,
      flashcardsReviewed: 0,
    });
    assert.equal(activity[6].flashcardsReviewed, 8);
  });

  it("does not display invalid or future data in the selected window", () => {
    const activity = buildDailyProgress(30, {
      focusMinutes: { "2026-12-18": -4, "2027-01-01": 90 },
      completedTasks: { "2026-12-18": Number.NaN },
      flashcardsReviewed: {},
    }, Date.UTC(2026, 11, 18, 12));

    assert.equal(activity.length, 30);
    assert.equal(activity[29].focusMinutes, 0);
    assert.equal(activity[29].completedTasks, 0);
    assert.equal(activity.some((day) => day.key === "2027-01-01"), false);
  });
});
