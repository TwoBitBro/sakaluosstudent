"use client";

import { STORAGE_STORES } from "./database";
import { clearStore, listRecords, putRecord, replaceRecords, type StoredRecord } from "./storageService";

type LegacyData = {
  tasks?: StoredRecord[];
  items?: StoredRecord[];
  flashcards?: StoredRecord[];
  focusTotal?: number;
  focusHistory?: Record<string, number>;
};

const LEGACY_KEY = "student-os-device-data";

export async function initializeLocalStorage(): Promise<void> {
  const existing = await listRecords<StoredRecord>("metadata");
  if (existing.some((record) => record.id === "local-first-v1")) return;

  const raw = localStorage.getItem(LEGACY_KEY);
  if (raw) {
    try {
      const legacy = JSON.parse(raw) as LegacyData;
      await migrateLegacyData(legacy);
    } catch {
      throw new Error("Existing Student OS data could not be migrated. Your browser copy was not changed.");
    }

  }

  await putRecord("metadata", {
    id: "local-first-v1",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    migratedFromLegacy: Boolean(raw),
  });
}

export async function clearAllLocalData(): Promise<void> {
  await Promise.all(STORAGE_STORES.map((storeName) => clearStore(storeName)));
  localStorage.removeItem(LEGACY_KEY);
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number }> {
  if (!navigator.storage?.estimate) return { usage: 0, quota: 0 };
  const estimate = await navigator.storage.estimate();
  return { usage: estimate.usage || 0, quota: estimate.quota || 0 };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  return navigator.storage.persist();
}

async function migrateLegacyData(data: LegacyData) {
  const timestamp = new Date().toISOString();
  if (Array.isArray(data.tasks)) {
    await replaceRecords("tasks", data.tasks.map((task) => ({
      ...task,
      createdAt: task.createdAt || timestamp,
      updatedAt: task.updatedAt || timestamp,
    })));
  }
  if (Array.isArray(data.items)) {
    await replaceRecords("aiStudyMaterials", data.items.map((item) => ({
      ...item,
      type: item.type || "saved-note",
      createdAt: item.createdAt || timestamp,
      updatedAt: item.updatedAt || timestamp,
    })));
  }
  if (Array.isArray(data.flashcards)) {
    await replaceRecords("flashcards", data.flashcards.map((card) => ({
      ...card,
      createdAt: card.createdAt || timestamp,
      updatedAt: card.updatedAt || timestamp,
    })));
  }
  await putRecord("performanceRecords", {
    id: "legacy-focus",
    createdAt: timestamp,
    updatedAt: timestamp,
    focusTotal: data.focusTotal || 0,
    focusHistory: data.focusHistory || {},
  });
}
