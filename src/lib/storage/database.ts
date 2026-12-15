"use client";

export const STORAGE_DATABASE = "student-os-local-first";
export const STORAGE_VERSION = 1;

export const STORAGE_STORES = [
  "exams",
  "subjects",
  "syllabus",
  "tasks",
  "flashcardDecks",
  "flashcards",
  "notes",
  "noteFolders",
  "fileBlobs",
  "studySessions",
  "timetable",
  "habits",
  "habitRecords",
  "expenses",
  "mindMaps",
  "aiStudyMaterials",
  "revisionRecords",
  "performanceRecords",
  "userPreferences",
  "metadata",
] as const;

export type StorageStore = (typeof STORAGE_STORES)[number];

const INDEXES: Partial<Record<StorageStore, Array<[string, string, boolean]>>> = {
  tasks: [["updatedAt", "updatedAt", false], ["dueDate", "dueDate", false], ["completed", "completed", false]],
  flashcards: [["deckId", "deckId", false], ["dueAt", "dueAt", false]],
  notes: [["folderId", "folderId", false], ["updatedAt", "updatedAt", false]],
  fileBlobs: [["fileId", "fileId", true]],
  studySessions: [["startedAt", "startedAt", false]],
  timetable: [["day", "day", false]],
  habits: [["updatedAt", "updatedAt", false]],
  habitRecords: [["habitId", "habitId", false], ["date", "date", false]],
  expenses: [["date", "date", false], ["category", "category", false]],
  mindMaps: [["updatedAt", "updatedAt", false]],
  aiStudyMaterials: [["type", "type", false], ["updatedAt", "updatedAt", false]],
  revisionRecords: [["dueAt", "dueAt", false]],
  performanceRecords: [["date", "date", false]],
};

let databasePromise: Promise<IDBDatabase> | null = null;

export function openStorageDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(STORAGE_DATABASE, STORAGE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      for (const storeName of STORAGE_STORES) {
        if (database.objectStoreNames.contains(storeName)) continue;
        const store = database.createObjectStore(storeName, { keyPath: "id" });
        for (const [indexName, keyPath, unique] of INDEXES[storeName] || []) {
          store.createIndex(indexName, keyPath, { unique });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = null;
      reject(request.error || new Error("Could not open local storage."));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("Local storage is blocked by another open Student OS tab."));
    };
  });
  return databasePromise;
}

export async function transaction<T>(
  storeNames: StorageStore[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  const database = await openStorageDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(storeNames, mode);
    let result: T;
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error("Local storage transaction failed."));
    transaction.onabort = () => reject(transaction.error || new Error("Local storage transaction was cancelled."));
    Promise.resolve(operation(transaction))
      .then((value) => { result = value; })
      .catch((error) => {
        transaction.abort();
        reject(error);
      });
  });
}
