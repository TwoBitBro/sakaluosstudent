"use client";

type DeviceFolder = {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DeviceFolder>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<DeviceFileHandle>;
  queryPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission?(options: { mode: "readwrite" }): Promise<PermissionState>;
};

type DeviceFileHandle = {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
};

type FolderPickerWindow = Window & {
  showDirectoryPicker?: (options: { mode: "readwrite" }) => Promise<DeviceFolder>;
};

const DATABASE = "student-os-device-storage";
const STORE = "folder-handles";
const KEY = "student-os-data-folder";
const FILE = "student-os-device-data.json";

function openHandleStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getSavedFolder() {
  const database = await openHandleStore();
  return new Promise<DeviceFolder | undefined>((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(KEY);
    request.onsuccess = () => {
      database.close();
      resolve(request.result as DeviceFolder | undefined);
    };
    request.onerror = () => {
      database.close();
      reject(request.error);
    };
  });
}

async function storeFolder(folder: DeviceFolder) {
  const database = await openHandleStore();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(folder, KEY);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

async function readFolderFile(folder: DeviceFolder) {
  try {
    const handle = await folder.getFileHandle(FILE);
    return JSON.parse(await (await handle.getFile()).text()) as unknown;
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") return null;
    throw error;
  }
}

export async function readDeviceFolderData() {
  const folder = await getSavedFolder();
  if (!folder) return null;
  const permission = await folder.queryPermission?.({ mode: "readwrite" });
  if (permission !== "granted") return null;
  return readFolderFile(folder);
}

export async function chooseDeviceFolder(data: string) {
  const picker = (window as FolderPickerWindow).showDirectoryPicker;
  if (!picker) throw new Error("This browser cannot connect a folder. Use Download backup instead.");
  const parent = await picker({ mode: "readwrite" });
  const folder = await parent.getDirectoryHandle("StudentOS", { create: true });
  await storeFolder(folder);
  const oldData = await readFolderFile(folder);
  await writeDeviceFolderData(data);
  return oldData;
}

export async function writeDeviceFolderData(data: string) {
  const folder = await getSavedFolder();
  if (!folder) return false;
  let permission = await folder.queryPermission?.({ mode: "readwrite" });
  if (permission !== "granted") permission = await folder.requestPermission?.({ mode: "readwrite" });
  if (permission !== "granted") throw new Error("Folder access was not granted. Your browser-only copy is still saved.");
  const fileHandle = await folder.getFileHandle(FILE, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(data);
  await writable.close();
  return true;
}
