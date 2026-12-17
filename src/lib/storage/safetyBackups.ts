"use client";

const DATABASE = "student-os-safety-backups";
const STORE = "snapshots";

export type SafetyBackupInfo = {
  id: string;
  filename: string;
  createdAt: string;
  size: number;
};

type SafetyBackupRecord = SafetyBackupInfo & { blob: Blob };

function openSafetyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open safety backup storage."));
    request.onblocked = () => reject(new Error("Safety backup storage is blocked by another Student OS tab."));
  });
}

export async function saveSafetyBackup(blob: Blob, filename: string): Promise<SafetyBackupInfo> {
  const database = await openSafetyDatabase();
  const info: SafetyBackupInfo = {
    id: crypto.randomUUID(),
    filename,
    createdAt: new Date().toISOString(),
    size: blob.size,
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).add({ ...info, blob } satisfies SafetyBackupRecord);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Could not save the safety backup."));
      transaction.onabort = () => reject(transaction.error || new Error("Safety backup storage cancelled the write."));
    });

    const saved = await getSafetyBackup(info.id);
    if (!saved || saved.size !== blob.size || saved.blob.size !== blob.size) {
      throw new Error("The safety backup could not be verified after writing.");
    }
    return info;
  } finally {
    database.close();
  }
}

export async function getSafetyBackup(id: string): Promise<SafetyBackupRecord | undefined> {
  const database = await openSafetyDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE, "readonly").objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result as SafetyBackupRecord | undefined);
      request.onerror = () => reject(request.error || new Error("Could not read the safety backup."));
    });
  } finally {
    database.close();
  }
}

export async function getLatestSafetyBackup(): Promise<SafetyBackupInfo | null> {
  const database = await openSafetyDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE, "readonly").objectStore(STORE).getAll();
      request.onsuccess = () => {
        const records = request.result as SafetyBackupRecord[];
        const latest = records.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (!latest) {
          resolve(null);
          return;
        }
        const { id, filename, createdAt, size } = latest;
        resolve({ id, filename, createdAt, size });
      };
      request.onerror = () => reject(request.error || new Error("Could not read safety backup history."));
    });
  } finally {
    database.close();
  }
}
