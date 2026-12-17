import { registerPlugin } from "@capacitor/core";

export type NativeBackupFolderStatus = {
  selected: boolean;
  accessible: boolean;
  folderName: string;
  lastBackupAt: string | null;
  lastBackupName: string | null;
};

export type NativeBackupFile = {
  documentId: string;
  name: string;
  size: number;
  lastModified: number;
  legacy: boolean;
};

type NativeBackupPlugin = {
  getStatus(): Promise<NativeBackupFolderStatus>;
  selectFolder(): Promise<NativeBackupFolderStatus & { cancelled?: boolean }>;
  writeBackup(options: { filename: string; base64: string }): Promise<{
    filename: string;
    size: number;
    lastModified: number;
    statusSaved: boolean;
  }>;
  listBackups(): Promise<{ backups: NativeBackupFile[] }>;
  readBackupFromFolder(options: { documentId: string }): Promise<{
    filename: string;
    base64: string;
  }>;
  selectBackupFile(): Promise<{
    cancelled: boolean;
    filename?: string;
    base64?: string;
  }>;
};

export const NativeBackup = registerPlugin<NativeBackupPlugin>("NativeBackup");
