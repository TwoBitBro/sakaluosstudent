"use client";

import { useEffect, useState } from "react";
import { exportBackup, inspectBackup, restoreBackup } from "@/lib/storage/backupService";
import {
  downloadBackupFromDrive,
  findDriveBackupFile,
  GOOGLE_DRIVE_SCOPE,
  loadDriveMeta,
  saveDriveMeta,
  uploadBackupToDrive,
  type GoogleDriveMeta,
} from "@/lib/google-drive-sync";

function loadGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as { google?: { accounts?: { oauth2?: unknown } } };
    if (w.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.getElementById("google-gsi-client") as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Google Identity Services.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "google-gsi-client";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Google Identity Services."));
    document.head.appendChild(script);
  });
}

export default function GoogleDriveSync({
  accountEmail,
  onStatus,
}: {
  accountEmail: string | null;
  onStatus: (message: string) => void;
}) {
  const [meta, setMeta] = useState<GoogleDriveMeta>({
    autoSync: true,
    lastSyncedAt: null,
    connectedEmail: null,
    fileId: null,
  });
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  useEffect(() => {
    const timer = window.setTimeout(() => setMeta(loadDriveMeta()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  function updateMeta(next: GoogleDriveMeta) {
    setMeta(next);
    saveDriveMeta(next);
  }

  async function runSync(token: string, currentMeta: GoogleDriveMeta) {
    setBusy(true);
    setError("");
    try {
      const { blob } = await exportBackup();
      const result = await uploadBackupToDrive(token, blob, currentMeta.fileId);
      const updated: GoogleDriveMeta = {
        ...currentMeta,
        fileId: result.id,
        lastSyncedAt: result.syncedAt,
      };
      updateMeta(updated);
      onStatus("Synced your Student OS backup to Google Drive.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sync to Google Drive.");
    } finally {
      setBusy(false);
    }
  }

  async function connectDrive() {
    setError("");
    setNotice("");
    if (!googleClientId) {
      setNotice(
        "Google Drive backup is not configured for this deployment. Configure NEXT_PUBLIC_GOOGLE_CLIENT_ID and enable the Google Drive API to connect it.",
      );
      return;
    }
    setBusy(true);
    try {
      await loadGsiScript();
      const w = window as unknown as {
        google?: {
          accounts?: {
            oauth2?: {
              initTokenClient: (config: {
                client_id: string;
                scope: string;
                hint?: string;
                callback: (response: { access_token?: string; error?: string }) => void;
              }) => { requestAccessToken: () => void };
            };
          };
        };
      };
      const oauth2 = w.google?.accounts?.oauth2;
      if (!oauth2) throw new Error("Google OAuth client failed to initialize.");

      const tokenClient = oauth2.initTokenClient({
        client_id: googleClientId,
        scope: GOOGLE_DRIVE_SCOPE,
        ...(accountEmail ? { hint: accountEmail } : {}),
        callback: (response) => {
          if (response.error || !response.access_token) {
            setBusy(false);
            setError("Google Drive connection was cancelled or denied.");
            return;
          }
          const token = response.access_token;
          setAccessToken(token);
          const nextMeta: GoogleDriveMeta = {
            ...meta,
            connectedEmail: accountEmail || meta.connectedEmail || "Connected Google account",
          };
          updateMeta(nextMeta);
          if (nextMeta.autoSync) {
            void runSync(token, nextMeta);
          } else {
            setBusy(false);
            onStatus("Google Drive connected.");
          }
        },
      });
      tokenClient.requestAccessToken();
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Could not connect Google Drive.");
    }
  }

  async function handleRestore() {
    if (!accessToken) {
      await connectDrive();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const remote = await findDriveBackupFile(accessToken);
      if (!remote) {
        setError("No Student OS backup found in your Google Drive yet.");
        return;
      }
      const file = await downloadBackupFromDrive(accessToken, remote.id);
      const summary = await inspectBackup(file);
      const recordTotal = Object.values(summary.counts).reduce((sum, n) => sum + (n || 0), 0);
      const ok = window.confirm(
        `Restore backup from Google Drive (${recordTotal} records, ${summary.fileCount} files)? This will replace local data on this device.`,
      );
      if (!ok) return;
      await restoreBackup(file);
      onStatus("Restored your backup from Google Drive. Reloading workspace…");
      window.setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore from Google Drive.");
    } finally {
      setBusy(false);
    }
  }

  function disconnectDrive() {
    setAccessToken(null);
    updateMeta({ autoSync: true, lastSyncedAt: null, connectedEmail: null, fileId: null });
    setNotice("");
    setError("");
    onStatus("Disconnected Google Drive. Your Drive files were not deleted.");
  }

  return (
    <section className="gdrive-sync-card" aria-label="Google Drive backup sync">
      <div className="gdrive-sync-head">
        <div>
          <b>Google Drive Auto-Sync</b>
          <small>
            {meta.connectedEmail
              ? `Connected (${meta.connectedEmail})${meta.lastSyncedAt ? ` · Last synced ${new Date(meta.lastSyncedAt).toLocaleString()}` : ""}`
              : "Optional private backup in your Google Drive app folder."}
          </small>
        </div>
        <span className={`pill-tag${accessToken ? " is-connected" : ""}`}>
          {accessToken ? "Connected" : meta.connectedEmail ? "Reconnect to sync" : "Not connected"}
        </span>
      </div>

      <label className="gdrive-autosync-row">
        <input
          type="checkbox"
          checked={meta.autoSync}
          onChange={(e) => updateMeta({ ...meta, autoSync: e.target.checked })}
        />
        <span>Automatically sync backup after connecting Google Drive</span>
      </label>

      {error && <div className="inline-error">{error}</div>}
      {notice && <div className="account-setup-notice">{notice}</div>}

      <div className="gdrive-actions">
        {accessToken ? (
          <>
            <button type="button" className="primary-btn" disabled={busy} onClick={() => void runSync(accessToken, meta)}>
              {busy ? "Syncing…" : "Sync now"}
            </button>
            <button type="button" className="subtle-button" disabled={busy} onClick={() => void handleRestore()}>
              Restore from Drive
            </button>
            <button type="button" className="text-button" onClick={disconnectDrive}>
              Disconnect
            </button>
          </>
        ) : (
          <button type="button" className="primary-btn" disabled={busy} onClick={() => void connectDrive()}>
            {busy ? "Connecting…" : meta.connectedEmail ? "Reconnect Google Drive" : "Connect Google Drive"}
          </button>
        )}
      </div>
    </section>
  );
}
