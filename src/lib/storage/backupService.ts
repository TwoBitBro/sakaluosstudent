"use client";

import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { STORAGE_STORES, type StorageStore } from "./database";
import {
  listRecords,
  replaceRecordsAtomically,
  type StoredRecord,
} from "./storageService";
import {
  saveSafetyBackup,
  type SafetyBackupInfo,
} from "./safetyBackups";

const BACKUP_FORMAT = "student-os-backup";
const BACKUP_VERSION = 2;
const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 180 * 1024 * 1024;
const MAX_ENTRY_UNCOMPRESSED_BYTES = 40 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2_000;
const MAX_RECORDS = 100_000;
const LOCAL_STORAGE_KEYS = [
  "student-os-theme",
  "student-os-sidebar-collapsed",
  "student-os-saved-scholarships",
  "student-os-timetable-v1",
  "student-os-device-data",
] as const;
const SECRET_FIELD = /(api[_-]?key|access[_-]?token|refresh[_-]?token|password|private[_-]?key|credential)/i;
const SUPPORTED_FILE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "application/octet-stream",
]);

export type NativeFocusBackupPreferences = {
  dndEnabled: boolean;
  blockingEnabled?: boolean;
  selectedPackages?: string[];
};

export type BackupSummary = {
  version: number;
  createdAt: string;
  categories: string[];
  counts: Partial<Record<StorageStore, number>>;
  fileCount: number;
  filename: string;
};

export type BackupProgress = (step: "validating" | "safety-copy" | "restoring" | "verifying") => void;

type BackupData = {
  stores: Partial<Record<StorageStore, StoredRecord[]>>;
  localPreferences?: Record<string, string>;
  nativeFocusPreferences?: NativeFocusBackupPreferences | null;
};

type BackupFileEntry = {
  recordId: string;
  entryName: string;
  mimeType: string;
  size: number;
};

type BackupManifest = {
  format: string;
  version: number;
  createdAt: string;
  includedCategories: string[];
  recordCounts: Partial<Record<StorageStore, number>>;
  files: BackupFileEntry[];
};

type ParsedBackup = BackupData & {
  summary: BackupSummary;
  hasLocalPreferences: boolean;
  hasNativeFocusPreferences: boolean;
};

type RestoreOptions = {
  getNativeFocusPreferences?: () => Promise<NativeFocusBackupPreferences>;
  applyNativeFocusPreferences?: (preferences: NativeFocusBackupPreferences) => Promise<void>;
  onProgress?: BackupProgress;
};

type SafetyBackupResult = {
  info: SafetyBackupInfo;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function sanitizeForExport(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeForExport);
  if (!isPlainObject(value)) return value;
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_FIELD.test(key)) continue;
    result[key] = sanitizeForExport(nested);
  }
  return result;
}

function assertNoSecretFields(value: unknown, depth = 0): void {
  if (depth > 50) throw new Error("The backup contains data nested too deeply to validate.");
  if (Array.isArray(value)) {
    if (value.length > MAX_RECORDS) throw new Error("The backup contains too many records.");
    for (const item of value) assertNoSecretFields(item, depth + 1);
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_FIELD.test(key)) {
      throw new Error("The backup contains a credential-like field and was rejected.");
    }
    assertNoSecretFields(nested, depth + 1);
  }
}

function readLocalPreferences(): Record<string, string> {
  if (typeof localStorage === "undefined") {
    throw new Error("Browser storage is not available for a backup.");
  }
  const preferences: Record<string, string> = {};
  for (const key of LOCAL_STORAGE_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) preferences[key] = value;
  }
  return preferences;
}

function restoreLocalPreferences(preferences: Record<string, string>): void {
  if (typeof localStorage === "undefined") {
    throw new Error("Browser storage is not available for restore.");
  }
  for (const key of LOCAL_STORAGE_KEYS) {
    if (Object.hasOwn(preferences, key)) localStorage.setItem(key, preferences[key]);
    else localStorage.removeItem(key);
  }
}

function backupFilename(date = new Date()): string {
  return `student-os-backup-${date.toISOString().replace(/[:.]/g, "-")}.zip`;
}

function parseNativeFocusPreferences(value: unknown): NativeFocusBackupPreferences {
  const validSelectedPackages = isPlainObject(value)
    && (value.selectedPackages === undefined
      || (Array.isArray(value.selectedPackages)
        && value.selectedPackages.length <= 200
        && value.selectedPackages.every((item) =>
          typeof item === "string" && /^[A-Za-z0-9_.]{1,255}$/.test(item),
        )));
  if (!isPlainObject(value)
    || typeof value.dndEnabled !== "boolean"
    || !validSelectedPackages
    || (value.blockingEnabled !== undefined && typeof value.blockingEnabled !== "boolean")) {
    throw new Error("The backup contains invalid Android focus preferences.");
  }
  return { dndEnabled: value.dndEnabled };
}

async function collectBackupData(
  nativeFocusPreferences: NativeFocusBackupPreferences | null,
): Promise<{ data: BackupData; fileEntries: BackupFileEntry[]; binaryFiles: Record<string, Uint8Array> }> {
  const stores: Partial<Record<StorageStore, StoredRecord[]>> = {};
  const binaryFiles: Record<string, Uint8Array> = {};
  const fileEntries: BackupFileEntry[] = [];
  let totalFileBytes = 0;

  for (const storeName of STORAGE_STORES) {
    let records = await listRecords<StoredRecord>(storeName);
    if (storeName === "userPreferences") {
      records = records.filter((record) => record.id !== "backup-status");
    }
    if (storeName === "performanceRecords") {
      records = records.map((record) => ({ ...record, activeFocusSession: null }));
    }

    if (storeName === "fileBlobs") {
      stores[storeName] = [];
      for (const record of records) {
        if (!(record.blob instanceof Blob)) {
          throw new Error("A saved document is missing its local file. No backup was created.");
        }
        const entryName = `files/${fileEntries.length}.bin`;
        const bytes = new Uint8Array(await record.blob.arrayBuffer());
        totalFileBytes += bytes.byteLength;
        if (totalFileBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
          throw new Error("Local files exceed the safe backup size limit. Export smaller groups of files.");
        }
        const mimeType = record.blob.type || "application/octet-stream";
        binaryFiles[entryName] = bytes;
        fileEntries.push({
          recordId: record.id,
          entryName,
          mimeType,
          size: bytes.byteLength,
        });
        const metadata = { ...record };
        delete metadata.blob;
        stores[storeName]?.push(sanitizeForExport(metadata) as StoredRecord);
      }
      continue;
    }

    stores[storeName] = records.map((record) => sanitizeForExport(record) as StoredRecord);
  }

  const data: BackupData = {
    stores,
    localPreferences: sanitizeForExport(readLocalPreferences()) as Record<string, string>,
    nativeFocusPreferences: nativeFocusPreferences
      ? parseNativeFocusPreferences(nativeFocusPreferences)
      : null,
  };
  return { data, fileEntries, binaryFiles };
}

function buildArchive(
  data: BackupData,
  fileEntries: BackupFileEntry[],
  binaryFiles: Record<string, Uint8Array>,
  createdAt = new Date().toISOString(),
): { blob: Blob; filename: string; manifest: BackupManifest } {
  const recordCounts: Partial<Record<StorageStore, number>> = {};
  for (const storeName of STORAGE_STORES) {
    recordCounts[storeName] = data.stores[storeName]?.length || 0;
  }
  const includedCategories = [
    ...STORAGE_STORES,
    "localPreferences",
    ...(data.nativeFocusPreferences ? ["nativeFocusPreferences"] : []),
  ];
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt,
    includedCategories,
    recordCounts,
    files: fileEntries,
  };
  const files: Record<string, Uint8Array> = {
    "manifest.json": strToU8(JSON.stringify(manifest)),
    "data.json": strToU8(JSON.stringify(data)),
    ...binaryFiles,
  };
  const uncompressedSize = Object.values(files).reduce((total, file) => total + file.byteLength, 0);
  if (uncompressedSize > MAX_TOTAL_UNCOMPRESSED_BYTES) {
    throw new Error("The backup is larger than the safe export limit.");
  }
  const bytes = zipSync(files, { level: 6 });
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error("The backup exceeds the 100 MB archive limit. Export fewer large files at a time.");
  }
  return {
    blob: new Blob([bytes], { type: "application/zip" }),
    filename: backupFilename(new Date(createdAt)),
    manifest,
  };
}

export async function exportBackup(options: {
  nativeFocusPreferences?: NativeFocusBackupPreferences | null;
} = {}): Promise<{ blob: Blob; filename: string; summary: BackupSummary }> {
  const createdAt = new Date().toISOString();
  const snapshot = await collectBackupData(options.nativeFocusPreferences || null);
  const archive = buildArchive(snapshot.data, snapshot.fileEntries, snapshot.binaryFiles, createdAt);
  const counts = { ...archive.manifest.recordCounts };
  return {
    blob: archive.blob,
    filename: archive.filename,
    summary: {
      version: BACKUP_VERSION,
      createdAt,
      categories: archive.manifest.includedCategories,
      counts,
      fileCount: archive.manifest.files.length,
      filename: archive.filename,
    },
  };
}

function readZipDirectory(bytes: Uint8Array): { names: string[]; totalUncompressed: number } {
  if (bytes.byteLength < 22) throw new Error("This backup file is not a valid ZIP archive.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.byteLength - 22 - 0xffff);
  let endOffset = -1;
  for (let offset = bytes.byteLength - 22; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error("The backup archive directory is missing or corrupted.");
  const commentLength = view.getUint16(endOffset + 20, true);
  if (endOffset + 22 + commentLength !== bytes.byteLength) {
    throw new Error("The backup archive has unexpected trailing data.");
  }
  if (view.getUint16(endOffset + 4, true) !== 0 || view.getUint16(endOffset + 6, true) !== 0) {
    throw new Error("Multi-disk backup archives are not supported.");
  }
  const entryCount = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  if (entryCount > MAX_ZIP_ENTRIES || centralOffset + centralSize > endOffset) {
    throw new Error("The backup archive exceeds safe structural limits.");
  }

  const names: string[] = [];
  const seen = new Set<string>();
  let totalUncompressed = 0;
  let offset = centralOffset;
  for (let index = 0; index < entryCount; index++) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("The backup archive directory is malformed.");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const entryCommentLength = view.getUint16(offset + 32, true);
    const entryEnd = offset + 46 + nameLength + extraLength + entryCommentLength;
    if (entryEnd > bytes.byteLength || (flags & 1) !== 0 || (method !== 0 && method !== 8)) {
      throw new Error("The backup contains an unsupported or encrypted ZIP entry.");
    }
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff) {
      throw new Error("ZIP64 backups are not supported.");
    }
    if (uncompressedSize > MAX_ENTRY_UNCOMPRESSED_BYTES) {
      throw new Error("A backup entry exceeds the safe size limit.");
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error("The backup expands beyond the safe size limit.");
    }
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (!name || name.startsWith("/") || name.includes("\\") || name.split("/").includes("..")) {
      throw new Error("The backup contains an unsafe file path.");
    }
    if (seen.has(name)) throw new Error("The backup contains duplicate file paths.");
    seen.add(name);
    names.push(name);
    offset = entryEnd;
  }
  if (offset !== centralOffset + centralSize) {
    throw new Error("The backup archive directory length is invalid.");
  }
  return { names, totalUncompressed };
}

function parseJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(strFromU8(bytes)) as unknown;
  } catch {
    throw new Error("The backup data is not valid JSON.");
  }
}

function blobFromBytes(bytes: Uint8Array, type: string): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer], { type });
}

function validateStores(
  value: unknown,
  requireEveryStore: boolean,
): Partial<Record<StorageStore, StoredRecord[]>> {
  if (!isPlainObject(value)) throw new Error("The backup data section is invalid.");
  const stores: Partial<Record<StorageStore, StoredRecord[]>> = {};
  const allowed = new Set<string>(STORAGE_STORES);
  for (const [storeName, rows] of Object.entries(value)) {
    if (!allowed.has(storeName)) throw new Error(`The backup contains an unsupported data category: ${storeName}.`);
    if (!Array.isArray(rows) || rows.length > MAX_RECORDS) {
      throw new Error(`The backup data category ${storeName} is invalid or too large.`);
    }
    const ids = new Set<string>();
    for (const row of rows) {
      if (!isPlainObject(row) || typeof row.id !== "string" || !row.id.trim() || row.id.length > 256) {
        throw new Error(`The backup contains an invalid record in ${storeName}.`);
      }
      if (ids.has(row.id)) throw new Error(`The backup contains duplicate record IDs in ${storeName}.`);
      ids.add(row.id);
      assertNoSecretFields(row);
    }
    stores[storeName as StorageStore] = rows as StoredRecord[];
  }
  if (requireEveryStore && STORAGE_STORES.some((storeName) => !Array.isArray(stores[storeName]))) {
    throw new Error("The backup is missing one or more required Student OS data categories.");
  }
  return stores;
}

function validateLocalPreferences(value: unknown): Record<string, string> {
  if (!isPlainObject(value)) throw new Error("The backup’s local preferences are invalid.");
  const allowed = new Set<string>(LOCAL_STORAGE_KEYS);
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!allowed.has(key) || typeof item !== "string" || item.length > 256 * 1024) {
      throw new Error("The backup contains an unsupported or oversized local preference.");
    }
    result[key] = item;
  }
  return result;
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function attachV2Files(
  stores: Partial<Record<StorageStore, StoredRecord[]>>,
  fileEntries: unknown,
  archive: Record<string, Uint8Array>,
): { stores: Partial<Record<StorageStore, StoredRecord[]>>; expectedNames: Set<string> } {
  if (!Array.isArray(fileEntries) || fileEntries.length > 1_000) {
    throw new Error("The backup’s file manifest is invalid.");
  }
  const fileRecords = stores.fileBlobs || [];
  const byId = new Map(fileRecords.map((record) => [record.id, record]));
  const expectedNames = new Set(["manifest.json", "data.json"]);
  const seenRecordIds = new Set<string>();
  const restored = new Map<string, StoredRecord>();
  for (const rawEntry of fileEntries) {
    if (!isPlainObject(rawEntry)
      || typeof rawEntry.recordId !== "string"
      || typeof rawEntry.entryName !== "string"
      || !/^files\/\d{1,5}\.bin$/.test(rawEntry.entryName)
      || typeof rawEntry.mimeType !== "string"
      || !SUPPORTED_FILE_TYPES.has(rawEntry.mimeType)
      || !Number.isInteger(rawEntry.size)
      || (rawEntry.size as number) < 0
      || (rawEntry.size as number) > MAX_ENTRY_UNCOMPRESSED_BYTES) {
      throw new Error("The backup contains an invalid saved-file entry.");
    }
    if (seenRecordIds.has(rawEntry.recordId)) {
      throw new Error("The backup maps more than one file to the same saved record.");
    }
    const record = byId.get(rawEntry.recordId);
    const bytes = archive[rawEntry.entryName];
    if (!record || !bytes || bytes.byteLength !== rawEntry.size) {
      throw new Error("A saved file is missing or does not match the backup manifest.");
    }
    seenRecordIds.add(rawEntry.recordId);
    expectedNames.add(rawEntry.entryName);
    restored.set(rawEntry.recordId, {
      ...record,
      blob: blobFromBytes(bytes, rawEntry.mimeType),
    });
  }
  if (restored.size !== fileRecords.length) {
    throw new Error("The backup is missing one or more locally saved files.");
  }
  stores.fileBlobs = fileRecords.map((record) => restored.get(record.id) as StoredRecord);
  return { stores, expectedNames };
}

function parseVersion2(
  manifestValue: unknown,
  dataValue: unknown,
  archive: Record<string, Uint8Array>,
  archiveNames: string[],
  filename: string,
): ParsedBackup {
  if (!isPlainObject(manifestValue)
    || manifestValue.format !== BACKUP_FORMAT
    || manifestValue.version !== BACKUP_VERSION
    || !validDate(manifestValue.createdAt)
    || !Array.isArray(manifestValue.includedCategories)
    || !Array.isArray(manifestValue.files)
    || !isPlainObject(manifestValue.recordCounts)
    || !isPlainObject(dataValue)
    || !isPlainObject(dataValue.stores)) {
    throw new Error("This backup version is invalid or incompatible with Student OS.");
  }
  const stores = validateStores(dataValue.stores, true);
  const localPreferences = validateLocalPreferences(dataValue.localPreferences);
  const hasNativeFocusPreferences = dataValue.nativeFocusPreferences !== null
    && dataValue.nativeFocusPreferences !== undefined;
  const nativeFocusPreferences = hasNativeFocusPreferences
    ? parseNativeFocusPreferences(dataValue.nativeFocusPreferences)
    : null;
  const fileEntries = manifestValue.files;
  const attached = attachV2Files(stores, fileEntries, archive);
  if (archiveNames.some((name) => !attached.expectedNames.has(name))
    || attached.expectedNames.size !== archiveNames.length) {
    throw new Error("The backup contains files that are not listed in its manifest.");
  }
  const expectedCategories = [
    ...STORAGE_STORES,
    "localPreferences",
    ...(hasNativeFocusPreferences ? ["nativeFocusPreferences"] : []),
  ].sort();
  const includedCategories = manifestValue.includedCategories as unknown[];
  if (includedCategories.some((category) => typeof category !== "string")
    || [...includedCategories as string[]].sort().join("|") !== expectedCategories.join("|")) {
    throw new Error("The backup’s category list does not match its data.");
  }
  for (const storeName of STORAGE_STORES) {
    if (manifestValue.recordCounts[storeName] !== stores[storeName]?.length) {
      throw new Error(`The backup’s record count for ${storeName} is inconsistent.`);
    }
  }
  const counts: Partial<Record<StorageStore, number>> = {};
  for (const storeName of STORAGE_STORES) counts[storeName] = stores[storeName]?.length || 0;
  return {
    stores: attached.stores,
    localPreferences,
    nativeFocusPreferences,
    hasLocalPreferences: true,
    hasNativeFocusPreferences,
    summary: {
      version: BACKUP_VERSION,
      createdAt: manifestValue.createdAt,
      categories: [...manifestValue.includedCategories as string[]],
      counts,
      fileCount: fileEntries.length,
      filename,
    },
  };
}

function parseLegacyZip(
  dataValue: unknown,
  archive: Record<string, Uint8Array>,
  archiveNames: string[],
  filename: string,
): ParsedBackup {
  if (!isPlainObject(dataValue)
    || dataValue.version !== 1
    || !isPlainObject(dataValue.data)
    || !validDate(dataValue.createdAt)) {
    throw new Error("This backup version is not supported or is incomplete.");
  }
  const stores = validateStores(dataValue.data, false);
  const fileRecords = stores.fileBlobs || [];
  const expectedNames = new Set(["data.json"]);
  stores.fileBlobs = fileRecords.map((record) => {
    const fileName = `files/${record.id}.bin`;
    const bytes = archive[fileName];
    if (!bytes) throw new Error("A saved file is missing from this older backup.");
    expectedNames.add(fileName);
    return { ...record, blob: blobFromBytes(bytes, "application/octet-stream") };
  });
  if (archiveNames.some((name) => !expectedNames.has(name))
    || expectedNames.size !== archiveNames.length) {
    throw new Error("The older backup contains unexpected files.");
  }
  const counts: Partial<Record<StorageStore, number>> = {};
  for (const storeName of Object.keys(stores) as StorageStore[]) {
    counts[storeName] = stores[storeName]?.length || 0;
  }
  return {
    stores,
    hasLocalPreferences: false,
    hasNativeFocusPreferences: false,
    summary: {
      version: 1,
      createdAt: dataValue.createdAt,
      categories: Object.keys(stores),
      counts,
      fileCount: fileRecords.length,
      filename,
    },
  };
}

function parseLegacyJson(value: unknown, filename: string): ParsedBackup {
  if (!isPlainObject(value)
    || (!Array.isArray(value.tasks) && !Array.isArray(value.items) && !Array.isArray(value.flashcards))) {
    throw new Error("This file is not a Student OS backup.");
  }
  const stores: Partial<Record<StorageStore, StoredRecord[]>> = {};
  if (Array.isArray(value.tasks)) stores.tasks = value.tasks as StoredRecord[];
  if (Array.isArray(value.items)) {
    stores.aiStudyMaterials = value.items.map((item) => {
      if (!isPlainObject(item) || typeof item.id !== "string") {
        throw new Error("The older backup contains an invalid saved note.");
      }
      return {
        ...item,
        id: item.id,
        type: typeof item.type === "string" && item.type ? item.type : "saved-note",
      } satisfies StoredRecord;
    });
  }
  if (Array.isArray(value.flashcards)) stores.flashcards = value.flashcards as StoredRecord[];
  if (typeof value.focusTotal === "number" || isPlainObject(value.focusHistory)) {
    stores.performanceRecords = [{
      id: "legacy-focus",
      focusTotal: Number(value.focusTotal) || 0,
      focusHistory: isPlainObject(value.focusHistory) ? value.focusHistory : {},
    }];
  }
  const validatedStores = validateStores(stores, false);
  const counts: Partial<Record<StorageStore, number>> = {};
  for (const storeName of Object.keys(validatedStores) as StorageStore[]) {
    counts[storeName] = validatedStores[storeName]?.length || 0;
  }
  return {
    stores: validatedStores,
    hasLocalPreferences: false,
    hasNativeFocusPreferences: false,
    summary: {
      version: 0,
      createdAt: new Date().toISOString(),
      categories: Object.keys(validatedStores),
      counts,
      fileCount: 0,
      filename,
    },
  };
}

async function parseBackup(file: File): Promise<ParsedBackup> {
  if (file.size === 0) throw new Error("The selected backup file is empty.");
  if (file.size > MAX_ARCHIVE_BYTES) throw new Error("Choose a backup smaller than 100 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return parseLegacyJson(parseJson(bytes), file.name);
  }

  readZipDirectory(bytes);
  let archive: Record<string, Uint8Array>;
  try {
    archive = unzipSync(bytes);
  } catch {
    throw new Error("The backup ZIP is corrupted or cannot be opened.");
  }
  const archiveNames = Object.keys(archive);
  const dataFile = archive["data.json"];
  if (!dataFile) throw new Error("This backup does not contain Student OS data.");
  const dataValue = parseJson(dataFile);
  if (archive["manifest.json"]) {
    return parseVersion2(
      parseJson(archive["manifest.json"]),
      dataValue,
      archive,
      archiveNames,
      file.name,
    );
  }
  return parseLegacyZip(dataValue, archive, archiveNames, file.name);
}

export async function inspectBackup(file: File): Promise<BackupSummary> {
  return (await parseBackup(file)).summary;
}

async function verifyRestoredStores(
  stores: Partial<Record<StorageStore, StoredRecord[]>>,
): Promise<void> {
  for (const [storeName, expected] of Object.entries(stores) as [StorageStore, StoredRecord[]][]) {
    const actual = await listRecords(storeName);
    if (actual.length !== expected.length) {
      throw new Error(`Restored ${storeName} records could not be verified.`);
    }
  }
}

export async function restoreBackup(
  file: File,
  options: RestoreOptions = {},
): Promise<{ summary: BackupSummary; safetyBackup: SafetyBackupResult }> {
  options.onProgress?.("validating");
  const incoming = await parseBackup(file);
  const previousNativePreferences = options.getNativeFocusPreferences
    ? await options.getNativeFocusPreferences()
    : null;
  const current = await collectBackupData(previousNativePreferences);
  const currentArchive = buildArchive(current.data, current.fileEntries, current.binaryFiles);
  options.onProgress?.("safety-copy");
  const safetyInfo = await saveSafetyBackup(currentArchive.blob, currentArchive.filename);

  const priorLocalPreferences = current.data.localPreferences || {};
  try {
    options.onProgress?.("restoring");
    await replaceRecordsAtomically(incoming.stores);
    if (incoming.hasLocalPreferences && incoming.localPreferences) {
      restoreLocalPreferences(incoming.localPreferences);
    }
    if (incoming.hasNativeFocusPreferences
      && incoming.nativeFocusPreferences
      && options.applyNativeFocusPreferences) {
      await options.applyNativeFocusPreferences(incoming.nativeFocusPreferences);
    }
    options.onProgress?.("verifying");
    await verifyRestoredStores(incoming.stores);
  } catch (error) {
    try {
      await replaceRecordsAtomically(current.data.stores);
      restoreLocalPreferences(priorLocalPreferences);
      if (previousNativePreferences && options.applyNativeFocusPreferences) {
        await options.applyNativeFocusPreferences(previousNativePreferences);
      }
    } catch (rollbackError) {
      const detail = rollbackError instanceof Error ? ` ${rollbackError.message}` : "";
      throw new Error(
        `Restore failed and automatic rollback was incomplete. A safety copy remains saved on this device (${safetyInfo.filename}).${detail}`,
      );
    }
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(
      `Restore was cancelled safely; the previous data has been restored. A safety copy remains saved on this device.${detail}`,
    );
  }

  return { summary: incoming.summary, safetyBackup: { info: safetyInfo } };
}

export async function safetyBackupFile(id: string): Promise<{ blob: Blob; filename: string } | null> {
  const { getSafetyBackup } = await import("./safetyBackups");
  const record = await getSafetyBackup(id);
  return record ? { blob: record.blob, filename: record.filename } : null;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export function backupFileFromBase64(filename: string, base64: string): File {
  if (!filename.trim()
    || filename.length > 255
    || /[\/\\\u0000-\u001f]/.test(filename)
    || base64.length > Math.ceil(MAX_ARCHIVE_BYTES * 4 / 3) + 8) {
    throw new Error("The selected backup file exceeds safe limits.");
  }
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error("Android returned an invalid backup file.");
  }
  if (binary.length > MAX_ARCHIVE_BYTES) throw new Error("Choose a backup smaller than 100 MB.");
  const bytes = new Uint8Array(binary.length);
  for (let offset = 0; offset < binary.length; offset += 1) {
    bytes[offset] = binary.charCodeAt(offset);
  }
  return new File([bytes], filename, { type: "application/zip" });
}
