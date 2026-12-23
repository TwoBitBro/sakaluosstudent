import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getUsernameValidationError,
  loadStudentProfile,
  saveStudentProfile,
} from "../src/lib/student-profile.ts";

test("student usernames accept letters, numbers, and simple handle punctuation", () => {
  assert.equal(getUsernameValidationError("student_123"), null);
  assert.equal(getUsernameValidationError("অর্ণব-7"), null);
});

test("student usernames reject short, long, spaced, and unsafe values", () => {
  assert.match(getUsernameValidationError("ab"), /3–24/);
  assert.match(getUsernameValidationError("two words"), /3–24/);
  assert.match(getUsernameValidationError("student/name"), /3–24/);
  assert.match(getUsernameValidationError("a".repeat(25)), /3–24/);
});

test("student usernames persist locally and migrate an active legacy profile", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map([
    ["student-os-account-v1", JSON.stringify({ name: "Kazi Rahman", email: "student@example.com" })],
    ["student-os-session-v1", "student@example.com"],
  ]);
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key) => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
      },
    },
  });

  try {
    const migrated = loadStudentProfile();
    assert.equal(migrated?.username, "Kazi_Rahman");
    assert.equal(migrated?.email, "student@example.com");
    const saved = saveStudentProfile("student_123", migrated);
    assert.equal(loadStudentProfile()?.username, "student_123");
    assert.equal(saved.email, "student@example.com");
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete globalThis.window;
  }
});
