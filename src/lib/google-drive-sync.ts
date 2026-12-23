"use client";

export type GoogleDriveMeta = {
  autoSync: boolean;
  lastSyncedAt: string | null;
  connectedEmail: string | null;
  fileId: string | null;
};

const META_KEY = "student-os-gdrive-meta-v1";
const BACKUP_FILE_NAME = "student-os-backup.zip";
export const GOOGLE_DRIVE_SCOPE = "openid email profile https://www.googleapis.com/auth/drive.appdata";

export function loadDriveMeta(): GoogleDriveMeta {
  if (typeof window === "undefined") {
    return { autoSync: true, lastSyncedAt: null, connectedEmail: null, fileId: null };
  }
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return { autoSync: true, lastSyncedAt: null, connectedEmail: null, fileId: null };
    const parsed = JSON.parse(raw) as Partial<GoogleDriveMeta>;
    return {
      autoSync: parsed.autoSync !== false,
      lastSyncedAt: parsed.lastSyncedAt || null,
      connectedEmail: parsed.connectedEmail || null,
      fileId: parsed.fileId || null,
    };
  } catch {
    return { autoSync: true, lastSyncedAt: null, connectedEmail: null, fileId: null };
  }
}

export function saveDriveMeta(meta: GoogleDriveMeta): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors.
  }
}

export async function findDriveBackupFile(accessToken: string): Promise<{ id: string; modifiedTime?: string } | null> {
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("spaces", "appDataFolder");
  url.searchParams.set("fields", "files(id,name,modifiedTime)");
  url.searchParams.set("q", `name='${BACKUP_FILE_NAME}' and trashed=false`);
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Could not check Google Drive backups.");
  const data = (await res.json()) as { files?: { id: string; modifiedTime?: string }[] };
  return data.files?.[0] || null;
}

export async function uploadBackupToDrive(
  accessToken: string,
  blob: Blob,
  existingFileId?: string | null,
): Promise<{ id: string; syncedAt: string }> {
  const targetId = existingFileId || (await findDriveBackupFile(accessToken))?.id || null;
  const metadata = targetId
    ? { name: BACKUP_FILE_NAME }
    : { name: BACKUP_FILE_NAME, parents: ["appDataFolder"] };

  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("file", blob, BACKUP_FILE_NAME);

  const endpoint = targetId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(targetId)}?uploadType=multipart`
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";

  const res = await fetch(endpoint, {
    method: targetId ? "PATCH" : "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!res.ok) throw new Error("Google Drive upload failed. Please reconnect and try again.");
  const result = (await res.json()) as { id: string };
  return { id: result.id, syncedAt: new Date().toISOString() };
}

export async function downloadBackupFromDrive(accessToken: string, fileId: string): Promise<File> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Could not download your backup from Google Drive.");
  const blob = await res.blob();
  return new File([blob], BACKUP_FILE_NAME, { type: blob.type || "application/zip" });
}
