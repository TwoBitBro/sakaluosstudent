"use client";

import { transaction, type StorageStore } from "./database";

export type StoredRecord = {
  id: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
};

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function allValues<T>(store: IDBObjectStore): Promise<T[]> {
  return requestValue(store.getAll() as IDBRequest<T[]>);
}

function now() {
  return new Date().toISOString();
}

export async function createRecord<T extends StoredRecord>(
  storeName: StorageStore,
  record: Omit<T, "createdAt" | "updatedAt"> & Partial<Pick<T, "createdAt" | "updatedAt">>,
): Promise<T> {
  const timestamp = now();
  const value = { ...record, createdAt: record.createdAt || timestamp, updatedAt: timestamp } as T;
  await transaction([storeName], "readwrite", (tx) => requestValue(tx.objectStore(storeName).add(value)));
  return value;
}

export async function putRecord<T extends StoredRecord>(storeName: StorageStore, record: T): Promise<T> {
  const value = { ...record, updatedAt: now() } as T;
  await transaction([storeName], "readwrite", (tx) => requestValue(tx.objectStore(storeName).put(value)));
  return value;
}

export async function getRecord<T extends StoredRecord>(storeName: StorageStore, id: string): Promise<T | undefined> {
  return transaction([storeName], "readonly", (tx) =>
    requestValue(tx.objectStore(storeName).get(id) as IDBRequest<T | undefined>),
  );
}

export async function listRecords<T extends StoredRecord>(storeName: StorageStore): Promise<T[]> {
  return transaction([storeName], "readonly", (tx) => allValues<T>(tx.objectStore(storeName)));
}

export async function deleteRecord(storeName: StorageStore, id: string): Promise<void> {
  await transaction([storeName], "readwrite", (tx) => requestValue(tx.objectStore(storeName).delete(id)));
}

export async function clearStore(storeName: StorageStore): Promise<void> {
  await transaction([storeName], "readwrite", (tx) => requestValue(tx.objectStore(storeName).clear()));
}

export async function searchRecords<T extends StoredRecord>(
  storeName: StorageStore,
  query: string,
  fields: string[],
): Promise<T[]> {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return listRecords<T>(storeName);
  const records = await listRecords<T>(storeName);
  return records.filter((record) =>
    fields.some((field) => String(record[field] ?? "").toLowerCase().includes(normalized)),
  );
}

export async function filterRecords<T extends StoredRecord>(
  storeName: StorageStore,
  predicate: (record: T) => boolean,
): Promise<T[]> {
  return (await listRecords<T>(storeName)).filter(predicate);
}

export async function replaceRecords<T extends StoredRecord>(
  storeName: StorageStore,
  records: T[],
): Promise<void> {
  await transaction([storeName], "readwrite", (tx) => {
    const store = tx.objectStore(storeName);
    store.clear();
    for (const record of records) store.put({ ...record, updatedAt: record.updatedAt || now() });
  });
}

export async function replaceRecordsAtomically(
  recordsByStore: Partial<Record<StorageStore, StoredRecord[]>>,
): Promise<void> {
  const storeNames = Object.keys(recordsByStore) as StorageStore[];
  if (!storeNames.length) return;

  await transaction(storeNames, "readwrite", (tx) => {
    for (const storeName of storeNames) {
      const store = tx.objectStore(storeName);
      store.clear();
      for (const record of recordsByStore[storeName] || []) {
        store.put({ ...record, updatedAt: record.updatedAt || now() });
      }
    }
  });
}
