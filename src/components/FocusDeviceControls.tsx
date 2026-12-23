"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { NativeFocus, type NativeFocusStatus } from "@/lib/native-focus";

type Props = {
  sessionId: string | null;
  setupPrompt: "dnd" | null;
  onSessionEnded: () => void;
  onDismissPrompt: () => void;
  onDndReady: () => void;
  onContinueWithoutDnd: () => void;
};

const subscribeToPlatform = () => () => {};
const getPlatformSnapshot = () => Capacitor.getPlatform();
const getServerPlatformSnapshot = () => "web";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Could not update focus settings.";
}

export default function FocusDeviceControls({
  sessionId,
  setupPrompt,
  onSessionEnded,
  onDismissPrompt,
  onDndReady,
  onContinueWithoutDnd,
}: Props) {
  const android = useSyncExternalStore(
    subscribeToPlatform,
    getPlatformSnapshot,
    getServerPlatformSnapshot,
  ) === "android";
  const [status, setStatus] = useState<NativeFocusStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const next = await NativeFocus.getStatus();
    setStatus(next);
    if (sessionId && next.activeSession && next.activeSession.id !== sessionId) onSessionEnded();
    return next;
  }, [onSessionEnded, sessionId]);

  useEffect(() => {
    if (!android) return;
    let active = true;
    void NativeFocus.getStatus().then((next) => {
      if (!active) return;
      setStatus(next);
      if (sessionId && next.activeSession && next.activeSession.id !== sessionId) onSessionEnded();
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason));
    });
    return () => { active = false; };
  }, [android, onSessionEnded, sessionId]);

  useEffect(() => {
    if (!android) return;
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      void refresh().then((next) => {
        if (setupPrompt === "dnd" && next.dndAccess) onDndReady();
      }).catch((reason: unknown) => setError(errorText(reason)));
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [android, onDndReady, refresh, setupPrompt]);

  async function runAction(action: () => Promise<NativeFocusStatus>, success?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      setStatus(result);
      if (success) setMessage(success);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  if (!android) {
    return (
      <section className="focus-device-controls" aria-label="Focus options">
        <div className="focus-device-status">
          <span><i className="focus-status-dot" /> Focus timer works in your browser</span>
          <small>Automatic Do Not Disturb is available in the Android app.</small>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="focus-device-controls" aria-label="Optional focus controls">
        <div className="focus-device-status" aria-label="Focus readiness">
          <span>
            <i className={`focus-status-dot ${status?.dndAccess ? "ready" : ""}`} />
            Do Not Disturb {status?.dndEnabled ? status.dndAccess ? "ready" : "set up on start" : "optional"}
          </span>
        </div>

        <div className="focus-device-options">
          <label className="focus-option-row">
            <span className="focus-option-icon" aria-hidden="true">☾</span>
            <span className="focus-option-copy">
              <b>Do Not Disturb</b>
              <small>Automatically silence notifications during focus sessions.</small>
            </span>
            <input
              type="checkbox"
              checked={status?.dndEnabled ?? false}
              disabled={busy || !status}
              aria-label="Automatically enable Do Not Disturb during focus sessions"
              onChange={(event) => {
                if (!status) return;
                const dndEnabled = event.target.checked;
                void runAction(
                  () => NativeFocus.setPreferences({ dndEnabled }),
                  dndEnabled
                    ? "Do Not Disturb will be enabled during focus sessions."
                    : "Automatic Do Not Disturb turned off.",
                );
              }}
            />
          </label>
          {status?.dndRestorePending && (
            <p className="focus-inline-error" role="status">
              Android still needs to restore your previous Do Not Disturb setting. Reopen focus controls after granting Notification Policy Access.
            </p>
          )}
        </div>

        {sessionId && (
          <div className="focus-active-device-status" role="status">
            <b>Focus session active</b>
            <span>{status?.activeSession?.dndEnabled ? "Notifications are silenced" : "Notifications are unchanged"}</span>
          </div>
        )}
        {(message || error) && (
          <p className={error ? "focus-inline-error" : "focus-inline-message"} role={error ? "alert" : "status"}>
            {error || message}
          </p>
        )}
      </section>

      {setupPrompt && (
        <div className="focus-dialog-backdrop" role="presentation">
          <section className="focus-dialog" role="dialog" aria-modal="true" aria-labelledby="focus-setup-title">
            <button className="focus-dialog-close" type="button" onClick={onDismissPrompt} aria-label="Close">×</button>
            <span className="focus-dialog-symbol" aria-hidden="true">☾</span>
            <h2 id="focus-setup-title">Silence notifications while you study?</h2>
            <p>
              Android needs your permission to enable Do Not Disturb. You can allow it now or start your focus timer without it.
            </p>
            <div className="focus-dialog-actions">
              <button
                className="primary-btn"
                type="button"
                disabled={busy}
                onClick={() => void runAction(async () => {
                  await NativeFocus.openDndAccessSettings();
                  return NativeFocus.getStatus();
                })}
              >
                Allow DND Access
              </button>
              <button className="subtle-button" type="button" onClick={onContinueWithoutDnd}>
                Start without silencing
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
