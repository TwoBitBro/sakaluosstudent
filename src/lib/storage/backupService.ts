"use client";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { STORAGE_STORES, type StorageStore } from "./database";
import { listRecords, replaceRecords, type StoredRecord } from "./storageService";

type BackupPayload = {
  version: 1;
  createdAt: string;
  data: Partial<Record<StorageStore, StoredRecord[]>>;
};

function backupName() {
  return `student-os-backup-${new Date().toISOString().slice(0, 10)}.zip`;
}

async function makeZip(payload: BackupPayload): Promise<Blob> {
  const files: Record<string, Uint8Array> = {
    "data.json": strToU8(JSON.stringify(payload)),
  };
  const blobs = payload.data.fileBlobs || [];
  for (const record of blobs) {
    const blob = record.blob;
    if (!(blob instanceof Blob)) continue;
    files[`files/${record.id}.bin`] = new Uint8Array(await blob.arrayBuffer());
  }
  const bytes = zipSync(files, { level: 6 });
  return new Blob([bytes], { type: "application/zip" });
}

export async function exportBackup(): Promise<{ blob: Blob; filename: string }> {
  const data: Partial<Record<StorageStore, StoredRecord[]>> = {};
  for (const storeName of STORAGE_STORES) {
    data[storeName] = await listRecords(storeName);
  }
  const payload: BackupPayload = {
    version: 1,
    createdAt: new Date().toISOString(),
    data,
  };
  return { blob: await makeZip(payload), filename: backupName() };
}

export async function inspectBackup(file: File): Promise<{ version: number; createdAt: string; counts: Partial<Record<StorageStore, number>> }> {
  const payload = await readBackup(file);
  const counts: Partial<Record<StorageStore, number>> = {};
  for (const storeName of STORAGE_STORES) counts[storeName] = payload.data[storeName]?.length || 0;
  return { version: payload.version, createdAt: payload.createdAt, counts };
}

async function readBackup(file: File): Promise<BackupPayload> {
  const unzipped = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const dataFile = unzipped["data.json"];
  if (!dataFile) throw new Error("This backup does not contain Student OS data.");
  let payload: BackupPayload;
  try {
    payload = JSON.parse(strFromU8(dataFile)) as BackupPayload;
  } catch {
    throw new Error("The backup data is not valid JSON.");
  }
  if (payload.version !== 1 || !payload.data || typeof payload.data !== "object") {
    throw new Error("This backup version is not supported.");
  }
  return payload;
}

export async function restoreBackup(file: File): Promise<void> {
  const unzipped = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const dataFile = unzipped["data.json"];
  if (!dataFile) throw new Error("This backup does not contain Student OS data.");
  let payload: BackupPayload;
  try {
    payload = JSON.parse(strFromU8(dataFile)) as BackupPayload;
  } catch {
    throw new Error("The backup data is not valid JSON.");
  }
  if (payload.version !== 1 || !payload.data || typeof payload.data !== "object") {
    throw new Error("This backup version is not supported.");
  }

  for (const storeName of STORAGE_STORES) {
    const records = payload.data[storeName] || [];
    const restored = records.map((record) => {
      if (storeName !== "fileBlobs" || !record.id) return record;
      const bytes = unzipped[`files/${record.id}.bin`];
      return bytes ? { ...record, blob: new Blob([bytes]) } : record;
    });
    await replaceRecords(storeName, restored);
  }
}
