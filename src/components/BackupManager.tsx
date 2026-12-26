"use client";

import { Capacitor } from "@capacitor/core";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthUserSummary } from "@/components/StudentProfileModal";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getAuthRedirectUrl } from "@/lib/supabase/redirect";
import {
  backupFileFromBase64,
  blobToBase64,
  exportBackup,
  inspectBackup,
  restoreBackup,
  type BackupSummary,
} from "@/lib/storage/backupService";
import {
  chooseBrowserBackupFolder,
  getBrowserBackupFolderStatus,
  listBrowserBackups,
  readBrowserBackup,
  writeBrowserBackup,
  type BrowserBackupFile,
} from "@/lib/device-storage";
import { NativeBackup, type NativeBackupFile } from "@/lib/native-backup";
import { NativeFocus } from "@/lib/native-focus";

type BackupLocation = {
  selected: boolean;
  accessible: boolean;
  supported: boolean;
  folderName: string;
  lastBackupAt: string | null;
  lastBackupName: string | null;
};

type BackupHistoryItem = {
  documentId?: string;
  name: string;
  size: number;
  lastModified: number;
  legacy: boolean;
};

type RestoreCandidate = {
  file: File;
  summary: BackupSummary;
};

const isAndroid = Capacitor.getPlatform() === "android";
const AUTO_BACKUP_KEY = "student-os-android-autobackup-v1";
const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function readAutoBackupPreference(): { enabled: boolean; error: string } {
  if (typeof window === "undefined") return { enabled: false, error: "" };
  try {
    return { enabled: localStorage.getItem(AUTO_BACKUP_KEY) === "1", error: "" };
  } catch (cause) {
    return { enabled: false, error: errorMessage(cause, "Could not read the auto-backup setting.") };
  }
}

const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

type DriveBackupFile = {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
};

export default function BackupManager({
  onStatus,
  authUser,
}: {
  onStatus: (message: string) => void;
  authUser?: AuthUserSummary | null;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveMsg, setDriveMsg] = useState("");
  const [location, setLocation] = useState<BackupLocation | null>(null);
  const [history, setHistory] = useState<BackupHistoryItem[]>([]);
  const [candidate, setCandidate] = useState<RestoreCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [autoBackupPreference, setAutoBackupPreference] = useState(readAutoBackupPreference);
  const autoBackup = autoBackupPreference.enabled;
  const [error, setError] = useState(autoBackupPreference.error);
  const autoRanRef = useRef(false);

  const refresh = useCallback(async () => {
    if (isAndroid) {
      const status = await NativeBackup.getStatus();
      const current: BackupLocation = {
        ...status,
        supported: true,
      };
      setLocation(current);
      if (!current.accessible) {
        setHistory([]);
        return;
      }
      const result = await NativeBackup.listBackups();
      setHistory(result.backups.map((item: NativeBackupFile) => ({ ...item })));
      return;
    }

    const status = await getBrowserBackupFolderStatus();
    const current: BackupLocation = {
      selected: Boolean(status.name),
      accessible: status.accessible,
      supported: status.supported,
      folderName: status.name,
      lastBackupAt: null,
      lastBackupName: null,
    };
    setLocation(current);
    if (!current.accessible) {
      setHistory([]);
      return;
    }
    const backups = await listBrowserBackups();
    setHistory(backups.map((item: BrowserBackupFile) => ({ ...item })));
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void refresh()
        .catch((cause: unknown) => {
          if (active) setError(errorMessage(cause, "Could not check the backup folder."));
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refresh]);

  async function chooseFolder() {
    setBusy(true);
    setError("");
    try {
      if (isAndroid) {
        const status = await NativeBackup.selectFolder();
        if (status.cancelled) return;
        onStatus(`Backup folder selected: ${status.folderName}.`);
      } else {
        const status = await chooseBrowserBackupFolder();
        onStatus(`Browser backup folder selected: ${status.name}.`);
      }
      await refresh();
    } catch (cause) {
      setError(errorMessage(cause, "Could not select the backup folder."));
    } finally {
      setBusy(false);
    }
  }

  function downloadBackup(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const createBackup = useCallback(async (silent = false) => {
    setBusy(true);
    setError("");
    if (!silent) setProgress("Collecting local data…");
    try {
      if (isAndroid && !location?.accessible) {
        throw new Error("Select an Android backup folder and grant access before creating a backup.");
      }
      if (!isAndroid && location?.selected && !location.accessible) {
        throw new Error("The browser can no longer access the selected folder. Re-select it or download the backup instead.");
      }
      const nativeFocusPreferences = isAndroid
        ? await NativeFocus.getBackupPreferences()
        : null;
      const backup = await exportBackup({ nativeFocusPreferences });
      if (isAndroid) {
        if (!silent) setProgress("Writing and verifying the backup in Android storage…");
        const base64 = await blobToBase64(backup.blob);
        const written = await NativeBackup.writeBackup({ filename: backup.filename, base64 });
        await refresh();
        if (!silent) {
          onStatus(written.statusSaved
            ? `Backup created and verified: ${written.filename}.`
            : `Backup created and verified: ${written.filename}. Android could not save the last-backup label.`);
        }
      } else if (location?.accessible) {
        if (!silent) setProgress("Writing and verifying the backup in your selected folder…");
        const written = await writeBrowserBackup(backup.blob, backup.filename);
        await refresh();
        if (!silent) onStatus(`Backup created and verified: ${written.name}.`);
      } else {
        downloadBackup(backup.blob, backup.filename);
        if (!silent) onStatus("Backup prepared for download. Choose a download location in your browser.");
      }
    } catch (cause) {
      const message = errorMessage(cause, "Could not create the backup.");
      setError(silent ? `Automatic backup failed: ${message}` : message);
      if (silent) onStatus(`Automatic backup failed: ${message}`);
    } finally {
      setBusy(false);
      if (!silent) setProgress("");
    }
  }, [location, onStatus, refresh]);

  useEffect(() => {
    if (!isAndroid || !autoBackup || !location?.accessible || busy || autoRanRef.current) return;
    const lastMs = location.lastBackupAt ? Date.parse(location.lastBackupAt) : 0;
    if (Number.isFinite(lastMs) && Date.now() - lastMs < AUTO_BACKUP_INTERVAL_MS) return;
    const timer = window.setTimeout(() => {
      autoRanRef.current = true;
      void createBackup(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [autoBackup, busy, createBackup, location]);

  async function prepareRestore(file: File) {
    setBusy(true);
    setError("");
    setProgress("Validating backup file…");
    try {
      const summary = await inspectBackup(file);
      setCandidate({ file, summary });
    } catch (cause) {
      setError(errorMessage(cause, "The selected backup could not be validated."));
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function chooseRestoreFile() {
    setError("");
    if (!isAndroid) {
      fileInput.current?.click();
      return;
    }
    setBusy(true);
    setProgress("Opening Android file picker…");
    try {
      const result = await NativeBackup.selectBackupFile();
      if (result.cancelled) return;
      if (!result.filename || !result.base64) throw new Error("Android did not return a readable backup file.");
      const file = backupFileFromBase64(result.filename, result.base64);
      const summary = await inspectBackup(file);
      setCandidate({ file, summary });
    } catch (cause) {
      setError(errorMessage(cause, "Could not open the selected backup."));
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function prepareHistoryRestore(item: BackupHistoryItem) {
    setBusy(true);
    setError("");
    setProgress("Reading backup from the selected folder…");
    try {
      let file: File;
      if (isAndroid) {
        if (!item.documentId) throw new Error("The selected backup has no Android document reference.");
        const result = await NativeBackup.readBackupFromFolder({ documentId: item.documentId });
        file = backupFileFromBase64(result.filename, result.base64);
      } else {
        file = await readBrowserBackup(item.name);
      }
      const summary = await inspectBackup(file);
      setCandidate({ file, summary });
    } catch (cause) {
      setError(errorMessage(cause, "Could not read the selected backup."));
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function confirmRestore() {
    if (!candidate) return;
    setBusy(true);
    setError("");
    setProgress("Creating a safety copy…");
    try {
      const result = await restoreBackup(candidate.file, {
        onProgress: (step) => {
          setProgress(step === "validating" ? "Validating backup…"
            : step === "safety-copy" ? "Creating a safety copy…"
              : step === "restoring" ? "Restoring your data…"
                : "Verifying restored data…");
        },
        ...(isAndroid ? {
          getNativeFocusPreferences: async () => NativeFocus.getBackupPreferences(),
          applyNativeFocusPreferences: async (preferences) => {
            await NativeFocus.restoreBackupPreferences(preferences);
          },
        } : {}),
      });
      setCandidate(null);
      onStatus(`Backup restored. A safety copy was saved on this device (${result.safetyBackup.info.filename}). Reloading Student OS.`);
      window.location.reload();
    } catch (cause) {
      setError(errorMessage(cause, "Could not restore the backup."));
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  const lastBackup = location?.lastBackupAt
    ? `${location.lastBackupName || "Backup"} · ${new Date(location.lastBackupAt).toLocaleString()}`
    : history[0]
      ? `${history[0].name} · ${new Date(history[0].lastModified).toLocaleString()}`
      : "No backup created in this folder yet";

  const refreshDriveList = useCallback(async (token: string) => {
    try {
      const q = encodeURIComponent("name contains 'student-os-backup' and trashed = false");
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=8&fields=files(id,name,size,modifiedTime)`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.status === 401) {
        setDriveToken(null);
        return;
      }
      if (!res.ok) return;
      const body = (await res.json()) as { files?: DriveBackupFile[] };
      setDriveFiles(body.files || []);
    } catch {
      // Non-fatal: offline or transient network error.
    }
  }, []);

  useEffect(() => {
    if (!authUser || !isSupabaseConfigured()) {
      setDriveToken(null);
      setDriveFiles([]);
      return;
    }
    const supabase = createSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.provider_token || null;
      setDriveToken(token);
      if (token) void refreshDriveList(token);
    });
  }, [authUser, refreshDriveList]);

  async function connectGoogleDrive() {
    if (!isSupabaseConfigured()) return;
    setDriveBusy(true);
    setDriveMsg("");
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = getAuthRedirectUrl("/auth/callback?next=/profile-and-settings");
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: isAndroid,
          scopes: `openid email profile ${GOOGLE_DRIVE_SCOPE}`,
          queryParams: { prompt: "consent" },
        },
      });
      if (oauthErr) throw oauthErr;
      if (isAndroid && data?.url) {
        window.open(data.url, "_system");
      }
    } catch (cause) {
      setDriveMsg(errorMessage(cause, "Could not connect Google Drive."));
    } finally {
      setDriveBusy(false);
    }
  }

  async function backupToGoogleDrive() {
    if (!driveToken) {
      void connectGoogleDrive();
      return;
    }
    setDriveBusy(true);
    setDriveMsg("Preparing backup for Google Drive…");
    try {
      const nativeFocusPreferences = isAndroid
        ? await NativeFocus.getBackupPreferences()
        : null;
      const backup = await exportBackup({ nativeFocusPreferences });
      const metadata = {
        name: backup.filename,
        mimeType: "application/zip",
      };
      const form = new FormData();
      form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
      form.append("file", backup.blob, backup.filename);

      setDriveMsg("Uploading to your Google Drive…");
      const res = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,modifiedTime",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${driveToken}` },
          body: form,
        },
      );
      if (res.status === 401 || res.status === 403) {
        setDriveToken(null);
        throw new Error("Google Drive permission expired. Click Reconnect Google Drive and try again.");
      }
      if (!res.ok) throw new Error(`Google Drive upload failed (HTTP ${res.status}).`);
      await refreshDriveList(driveToken);
      setDriveMsg(`Saved ${backup.filename} directly to your Google Drive.`);
      onStatus(`Backup uploaded to your Google Drive: ${backup.filename}.`);
    } catch (cause) {
      setDriveMsg(errorMessage(cause, "Could not upload backup to Google Drive."));
    } finally {
      setDriveBusy(false);
    }
  }

  async function restoreFromDriveFile(item: DriveBackupFile) {
    if (!driveToken) {
      void connectGoogleDrive();
      return;
    }
    setDriveBusy(true);
    setDriveMsg(`Downloading ${item.name} from Google Drive…`);
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media`,
        { headers: { Authorization: `Bearer ${driveToken}` } },
      );
      if (res.status === 401) {
        setDriveToken(null);
        throw new Error("Google Drive session expired. Click Reconnect Google Drive.");
      }
      if (!res.ok) throw new Error(`Could not download backup (HTTP ${res.status}).`);
      const blob = await res.blob();
      const file = new File([blob], item.name, { type: "application/zip" });
      const summary = await inspectBackup(file);
      setCandidate({ file, summary });
      setDriveMsg("");
    } catch (cause) {
      setDriveMsg(errorMessage(cause, "Could not read backup from Google Drive."));
    } finally {
      setDriveBusy(false);
    }
  }

  return (
    <section className="surface backup-manager">
      <div className="section-head">
        <div><div className="section-kicker">PRIVATE DEVICE BACKUPS</div><h3>Backup and restore</h3></div>
      </div>
      <p className="backup-explanation">
        Backups contain your locally stored study data and imported files, but exclude API keys and credentials.
        Android saves through its system folder picker; browsers only access a folder after you grant permission.
      </p>
      <div className="backup-location">
        <div>
          <b>{location?.accessible ? "Backup folder ready" : location?.selected ? "Folder access needs attention" : "No backup folder selected"}</b>
          <small>{location?.folderName || (location?.supported ? "Choose where Student OS should save backups." : "This browser does not support direct folder access.")}</small>
          <small>Last backup: {lastBackup}</small>
        </div>
        <button className="subtle-button" type="button" onClick={() => void chooseFolder()} disabled={busy || (!isAndroid && location?.supported === false)}>
          {location?.selected ? "Change folder" : "Select backup folder"}
        </button>
      </div>
      <div className="backup-controls">
        <button className="primary-btn" type="button" onClick={() => void createBackup()} disabled={busy}>
          Create Backup Now
        </button>
        <button className="subtle-button" type="button" onClick={() => void chooseRestoreFile()} disabled={busy}>
          Restore from file
        </button>
      </div>
      {isAndroid && (
        <label className="backup-auto-row">
          <input
            type="checkbox"
            checked={autoBackup}
            onChange={(event) => {
              const next = event.target.checked;
              try {
                localStorage.setItem(AUTO_BACKUP_KEY, next ? "1" : "0");
              } catch (cause) {
                setError(errorMessage(cause, "Could not save the auto-backup setting."));
                return;
              }
              setError("");
              setAutoBackupPreference({ enabled: next, error: "" });
              onStatus(next
                ? "Daily auto-backup enabled for your selected Android folder."
                : "Daily auto-backup turned off. You can still back up manually anytime.");
            }}
          />
          <span>
            <b>Auto-backup daily (Android)</b>
            <small>Automatically saves a verified backup to your chosen device folder once per day when you open Settings.</small>
          </span>
        </label>
      )}
      {progress && (() => {
        const pct = /verify/i.test(progress) ? 90
          : /restor/i.test(progress) ? 78
          : /writ/i.test(progress) ? 65
          : /safety/i.test(progress) ? 50
          : /validat|read|open/i.test(progress) ? 38
          : 22;
        return (
          <div className="backup-progress-wrap" role="status">
            <div className="backup-progress">
              <span className="spinner" />
              <span>{progress}</span>
              <b className="backup-progress-pct">{pct}%</b>
            </div>
            <div className="backup-progress-track" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })()}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {history.length > 0 && (
        <div className="backup-history">
          <div className="section-kicker">BACKUP HISTORY · {history.length}</div>
          {history.map((item) => (
            <div className="backup-history-item" key={item.documentId || item.name}>
              <span><b>{item.name}</b><small>{formatBytes(item.size)} · {new Date(item.lastModified).toLocaleString()}{item.legacy ? " · older backup" : ""}</small></span>
              <button className="text-button" type="button" onClick={() => void prepareHistoryRestore(item)} disabled={busy}>Restore</button>
            </div>
          ))}
        </div>
      )}
      {!isAndroid && <input
        ref={fileInput}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void prepareRestore(file);
          event.target.value = "";
        }}
      />}

      <div className="gdrive-backup-box">
        <div className="gdrive-backup-head">
          <div>
            <b>Google Drive Backup</b>
            <small>
              {authUser
                ? `Uses your signed-in Google account (${authUser.email}). Files are saved privately to your own Drive — never to our server.`
                : "Sign in with Google to back up and restore directly to your own Google Drive."}
            </small>
          </div>
          <span className={`gdrive-badge${driveToken ? "" : " is-muted"}`}>
            {driveToken ? "Connected" : authUser ? "Needs permission" : "Sign in required"}
          </span>
        </div>

        <div className="backup-controls">
          {!authUser ? (
            <Link href="/login?next=/profile-and-settings" className="primary-btn" style={{ textDecoration: "none" }}>
              Sign in with Google
            </Link>
          ) : driveToken ? (
            <>
              <button type="button" className="primary-btn" disabled={driveBusy || busy} onClick={() => void backupToGoogleDrive()}>
                {driveBusy ? "Working…" : "Back up to Google Drive"}
              </button>
              <button type="button" className="subtle-button" disabled={driveBusy || busy} onClick={() => void refreshDriveList(driveToken)}>
                Refresh list
              </button>
            </>
          ) : (
            <button type="button" className="primary-btn" disabled={driveBusy || busy} onClick={() => void connectGoogleDrive()}>
              {driveBusy ? "Opening Google…" : "Connect / Reconnect Google Drive"}
            </button>
          )}
        </div>

        {driveMsg && <div className="backup-explanation" role="status">{driveMsg}</div>}

        {driveFiles.length > 0 && (
          <div className="gdrive-file-list">
            <div className="section-kicker">DRIVE BACKUPS · {driveFiles.length}</div>
            {driveFiles.map((item) => (
              <div className="gdrive-file-row" key={item.id}>
                <span>
                  <b>{item.name}</b>
                  <small>
                    {item.size ? `${formatBytes(Number(item.size))} · ` : ""}
                    {item.modifiedTime ? new Date(item.modifiedTime).toLocaleString() : "Saved in Drive"}
                  </small>
                </span>
                <button type="button" className="text-button" disabled={driveBusy || busy} onClick={() => void restoreFromDriveFile(item)}>
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {candidate && (
        <div className="backup-confirm-scrim" role="presentation">
          <section className="surface backup-confirm" role="dialog" aria-modal="true" aria-labelledby="backup-confirm-title">
            <div className="section-head">
              <div><div className="section-kicker">RESTORE REVIEW</div><h3 id="backup-confirm-title">Replace local Student OS data?</h3></div>
              <button className="icon-btn" type="button" aria-label="Cancel restore" onClick={() => setCandidate(null)} disabled={busy}>×</button>
            </div>
            <p><b>{candidate.file.name}</b> · version {candidate.summary.version} · created {new Date(candidate.summary.createdAt).toLocaleString()}</p>
            <p>Current local data will be replaced. Student OS first creates a safety copy on this device. The backup will restore these categories:</p>
            <ul>{candidate.summary.categories.map((category) => <li key={category}>{category}{candidate.summary.counts[category as keyof typeof candidate.summary.counts] !== undefined ? ` · ${candidate.summary.counts[category as keyof typeof candidate.summary.counts]} records` : ""}</li>)}</ul>
            {candidate.summary.fileCount > 0 && <p>{candidate.summary.fileCount} imported file(s) are included.</p>}
            {error && <div className="inline-error" role="alert">{error}</div>}
            {progress && (() => {
        const pct = /verify/i.test(progress) ? 90
          : /restor/i.test(progress) ? 78
          : /writ/i.test(progress) ? 65
          : /safety/i.test(progress) ? 50
          : /validat|read|open/i.test(progress) ? 38
          : 22;
        return (
          <div className="backup-progress-wrap" role="status">
            <div className="backup-progress">
              <span className="spinner" />
              <span>{progress}</span>
              <b className="backup-progress-pct">{pct}%</b>
            </div>
            <div className="backup-progress-track" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })()}
            <div className="backup-controls">
              <button className="subtle-button" type="button" onClick={() => setCandidate(null)} disabled={busy}>Cancel</button>
              <button className="primary-btn" type="button" onClick={() => void confirmRestore()} disabled={busy}>Create safety copy and restore</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
