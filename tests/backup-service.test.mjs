import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { STORAGE_STORES } from "../src/lib/storage/database.ts";
import { inspectBackup } from "../src/lib/storage/backupService.ts";

const createdAt = "2026-01-02T03:04:05.000Z";

function makeArchive({ version = 2, stores = null, extraEntries = {}, nativeFocusPreferences = null } = {}) {
  const recordStores = stores || Object.fromEntries(STORAGE_STORES.map((name) => [name, []]));
  const counts = Object.fromEntries(STORAGE_STORES.map((name) => [name, recordStores[name]?.length || 0]));
  const manifest = {
    format: "student-os-backup",
    version,
    createdAt,
    includedCategories: [
      ...STORAGE_STORES,
      "localPreferences",
      ...(nativeFocusPreferences ? ["nativeFocusPreferences"] : []),
    ].sort(),
    recordCounts: counts,
    files: [],
  };
  const data = {
    stores: recordStores,
    localPreferences: {},
    nativeFocusPreferences,
  };
  const bytes = zipSync({
    "manifest.json": strToU8(JSON.stringify(manifest)),
    "data.json": strToU8(JSON.stringify(data)),
    ...extraEntries,
  });
  const file = new Blob([bytes], { type: "application/zip" });
  Object.defineProperty(file, "name", { value: "student-os-test.zip" });
  return file;
}

test("backup service accepts a complete versioned archive and reports its categories", async () => {
  const summary = await inspectBackup(makeArchive());

  assert.equal(summary.version, 2);
  assert.equal(summary.createdAt, createdAt);
  assert.equal(summary.fileCount, 0);
  assert.equal(summary.categories.length, STORAGE_STORES.length + 1);
  assert.deepEqual(Object.keys(summary.counts).sort(), [...STORAGE_STORES].sort());
});

test("backup service accepts DND-only and legacy Android focus preferences", async () => {
  await inspectBackup(makeArchive({
    nativeFocusPreferences: { dndEnabled: true },
  }));
  await inspectBackup(makeArchive({
    nativeFocusPreferences: {
      dndEnabled: true,
      blockingEnabled: true,
      selectedPackages: ["com.example.distraction"],
    },
  }));
  await assert.rejects(inspectBackup(makeArchive({
    nativeFocusPreferences: { dndEnabled: true, selectedPackages: ["invalid package"] },
  })), /invalid Android focus preferences/i);
});

test("backup service rejects incompatible versions, missing stores, secrets, and unlisted files", async () => {
  await assert.rejects(inspectBackup(makeArchive({ version: 3 })), /incompatible/i);

  const missingStore = Object.fromEntries(STORAGE_STORES.map((name) => [name, []]));
  delete missingStore.metadata;
  await assert.rejects(inspectBackup(makeArchive({ stores: missingStore })), /missing one or more/i);

  const secretStore = Object.fromEntries(STORAGE_STORES.map((name) => [name, []]));
  secretStore.userPreferences = [{ id: "prefs", apiKey: "must-not-import" }];
  await assert.rejects(inspectBackup(makeArchive({ stores: secretStore })), /credential-like/i);

  await assert.rejects(
    inspectBackup(makeArchive({ extraEntries: { "unexpected.bin": strToU8("extra") } })),
    /not listed in its manifest/i,
  );
});

test("backup service rejects unsafe ZIP paths before importing", async () => {
  const archive = zipSync({
    "../outside.bin": strToU8("unsafe"),
    "data.json": strToU8("{}"),
  });
  const file = new Blob([archive]);
  Object.defineProperty(file, "name", { value: "unsafe.zip" });
  await assert.rejects(inspectBackup(file), /unsafe file path/i);
});
