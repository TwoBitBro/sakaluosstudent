"use client";

type DeviceWritable = {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
};

type DeviceFile = {
  kind: "file";
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<DeviceWritable>;
};

type DeviceDirectory = {
  kind: "directory";
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<DeviceFile>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DeviceDirectory>;
  queryPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
  values?(): AsyncIterableIterator<DeviceFile | DeviceDirectory>;
  removeEntry?(name: string): Promise<void>;
};

type FolderPickerWindow = Window & {
  showDirectoryPicker?: (options: { mode: "readwrite" }) => Promise<DeviceDirectory>;
};

type StoredBrowserFolder = {
  name: string;
  supported: boolean;
  accessible: boolean;
  permission: PermissionState | "unavailable";
};

export type BrowserBackupFile = {
  name: string;
  size: number;
  lastModified: number;
  legacy: boolean;
};

const DATABASE = "student-os-device-storage";
const STORE = "folder-handles";
const KEY = "student-os-data-folder";
const BACKUP_PREFIX = "student-os-backup-";
const LEGACY_BACKUP = "student-os-device-data.json";

function openHandleStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open browser folder storage."));
    request.onblocked = () => reject(new Error("Browser folder storage is blocked by another Student OS tab."));
  });
}

async function getSavedFolder(): Promise<DeviceDirectory | undefined> {
  const database = await openHandleStore();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE).objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve(request.result as DeviceDirectory | undefined);
      request.onerror = () => reject(request.error || new Error("Could not read the selected backup folder."));
    });
  } finally {
    database.close();
  }
}

async function storeFolder(folder: DeviceDirectory): Promise<void> {
  const database = await openHandleStore();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(folder, KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Could not remember the selected folder."));
      transaction.onabort = () => reject(transaction.error || new Error("Saving the selected folder was cancelled."));
    });
  } finally {
    database.close();
  }
}

async function getPermission(folder: DeviceDirectory, request: boolean): Promise<PermissionState | "unavailable"> {
  if (!folder.queryPermission) return "unavailable";
  let permission = await folder.queryPermission({ mode: "readwrite" });
  if (permission !== "granted" && request && folder.requestPermission) {
    permission = await folder.requestPermission({ mode: "readwrite" });
  }
  return permission;
}

async function requireFolder(requestPermission: boolean): Promise<DeviceDirectory> {
  const folder = await getSavedFolder();
  if (!folder) throw new Error("Select a backup folder first.");
  const permission = await getPermission(folder, requestPermission);
  if (permission !== "granted") {
    throw new Error("Backup folder access is not available. Re-select the folder and grant access.");
  }
  return folder;
}

export async function getBrowserBackupFolderStatus(): Promise<StoredBrowserFolder> {
  const picker = (window as FolderPickerWindow).showDirectoryPicker;
  if (!picker) {
    return { name: "", supported: false, accessible: false, permission: "unavailable" };
  }
  const folder = await getSavedFolder();
  if (!folder) return { name: "", supported: true, accessible: false, permission: "prompt" };
  try {
    const permission = await getPermission(folder, false);
    return {
      name: folder.name,
      supported: true,
      accessible: permission === "granted",
      permission,
    };
  } catch {
    return {
      name: folder.name,
      supported: true,
      accessible: false,
      permission: "denied",
    };
  }
}

export async function chooseBrowserBackupFolder(): Promise<StoredBrowserFolder> {
  const picker = (window as FolderPickerWindow).showDirectoryPicker;
  if (!picker) throw new Error("This browser cannot grant folder access. Use the backup download instead.");
  let parent: DeviceDirectory;
  try {
    parent = await picker({ mode: "readwrite" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Folder selection was cancelled.");
    }
    throw error;
  }
  const folder = await parent.getDirectoryHandle("StudentOS", { create: true });
  const permission = await getPermission(folder, true);
  if (permission !== "granted") {
    throw new Error("Folder write access was not granted. No backup was written.");
  }
  await storeFolder(folder);
  return {
    name: folder.name,
    supported: true,
    accessible: true,
    permission,
  };
}

function isBackupFileName(name: string): boolean {
  return name === LEGACY_BACKUP
    || (name.startsWith(BACKUP_PREFIX) && name.endsWith(".zip") && !name.includes(".."));
}

async function uniqueBackupName(folder: DeviceDirectory, filename: string): Promise<string> {
  const base = filename.replace(/\.zip$/i, "");
  for (let suffix = 0; suffix < 100; suffix++) {
    const candidate = `${base}${suffix ? `-${suffix}` : ""}.zip`;
    try {
      await folder.getFileHandle(candidate);
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") return candidate;
      throw error;
    }
  }
  throw new Error("Could not create a unique backup filename in this folder.");
}

async function filesMatch(expected: Blob, actual: Blob): Promise<boolean> {
  if (expected.size !== actual.size) return false;
  const [expectedBytes, actualBytes] = await Promise.all([
    expected.arrayBuffer(),
    actual.arrayBuffer(),
  ]);
  const expectedView = new Uint8Array(expectedBytes);
  const actualView = new Uint8Array(actualBytes);
  for (let index = 0; index < expectedView.length; index++) {
    if (expectedView[index] !== actualView[index]) return false;
  }
  return true;
}

export async function writeBrowserBackup(
  blob: Blob,
  filename: string,
): Promise<{ name: string; size: number; lastModified: number }> {
  if (!/^student-os-backup-[A-Za-z0-9T-Z-]+\.zip$/.test(filename)) {
    throw new Error("The generated backup filename is invalid.");
  }
  const folder = await requireFolder(true);
  const name = await uniqueBackupName(folder, filename);
  const fileHandle = await folder.getFileHandle(name, { create: true });
  try {
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    const savedFile = await fileHandle.getFile();
    if (!(await filesMatch(blob, savedFile))) {
      throw new Error("The backup file could not be verified after writing.");
    }
    return { name, size: savedFile.size, lastModified: savedFile.lastModified };
  } catch (error) {
    try {
      await folder.removeEntry?.(name);
    } catch {
      // The failed new file is left untouched if the browser cannot remove it.
    }
    throw error;
  }
}

export async function listBrowserBackups(): Promise<BrowserBackupFile[]> {
  const folder = await requireFolder(false);
  if (!folder.values) throw new Error("This browser cannot list files in the selected folder.");
  const backups: BrowserBackupFile[] = [];
  for await (const entry of folder.values()) {
    if (entry.kind !== "file" || !isBackupFileName(entry.name)) continue;
    const file = await entry.getFile();
    backups.push({
      name: entry.name,
      size: file.size,
      lastModified: file.lastModified,
      legacy: entry.name === LEGACY_BACKUP,
    });
  }
  return backups.sort((a, b) => b.lastModified - a.lastModified);
}

export async function readBrowserBackup(name: string): Promise<File> {
  if (!isBackupFileName(name)) throw new Error("The selected backup filename is not valid.");
  const folder = await requireFolder(false);
  const file = await (await folder.getFileHandle(name)).getFile();
  return new File([file], name, { type: name.endsWith(".zip") ? "application/zip" : "application/json" });
}
