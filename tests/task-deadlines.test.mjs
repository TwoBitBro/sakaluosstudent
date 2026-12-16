import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeTaskDeadline } from "../src/lib/task-deadlines.ts";

describe("task deadline language", () => {
  const today = new Date(2026, 11, 16, 12);

  it("uses explicit labels for overdue, today, tomorrow, soon, and upcoming dates", () => {
    assert.deepEqual(describeTaskDeadline("2026-12-15", today), {
      status: "overdue",
      label: "Overdue by 1 day · Dec 15",
    });
    assert.deepEqual(describeTaskDeadline("2026-12-16", today), {
      status: "today",
      label: "Due today · Dec 16",
    });
    assert.deepEqual(describeTaskDeadline("2026-12-17", today), {
      status: "soon",
      label: "Due tomorrow · Dec 17",
    });
    assert.deepEqual(describeTaskDeadline("2026-12-20", today), {
      status: "soon",
      label: "Due in 4 days · Dec 20",
    });
    assert.deepEqual(describeTaskDeadline("2026-12-24", today), {
      status: "upcoming",
      label: "Upcoming · Dec 24",
    });
  });

  it("handles absent and malformed dates without inventing urgency", () => {
    assert.deepEqual(describeTaskDeadline(null, today), {
      status: "none",
      label: "No deadline",
    });
    assert.deepEqual(describeTaskDeadline("2026-02-30", today), {
      status: "invalid",
      label: "Due date unavailable",
    });
  });
});
