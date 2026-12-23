"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { NativeFocus, type LaunchableFocusApp, type NativeFocusStatus } from "@/lib/native-focus";

type SetupPrompt = "dnd" | "blocking" | null;

type Props = {
  sessionId: string | null;
  setupPrompt: SetupPrompt;
  onSessionEnded: () => void;
  onDismissPrompt: () => void;
  onDndReady: () => void;
  onBlockingReady: () => void;
  onContinueWithoutDnd: () => void;
  onContinueWithoutBlocking: () => void;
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
  onBlockingReady,
  onContinueWithoutDnd,
  onContinueWithoutBlocking,
}: Props) {
  const android = useSyncExternalStore(subscribeToPlatform, getPlatformSnapshot, getServerPlatformSnapshot) === "android";
  const [status, setStatus] = useState<NativeFocusStatus | null>(null);
  const [apps, setApps] = useState<LaunchableFocusApp[]>([]);
  const [selectedPackages, setSelectedPackages] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<"disclosure" | "apps" | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingEnableBlocking, setPendingEnableBlocking] = useState(false);
  const [continueFocusAfterSetup, setContinueFocusAfterSetup] = useState(false);
  const [showAccessibilitySetup, setShowAccessibilitySetup] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const next = await NativeFocus.getStatus();
    setStatus(next);
    // Only signal ended if native explicitly has a *different* session or cleared after a real start
    if (sessionId && next.activeSession && next.activeSession.id !== sessionId) onSessionEnded();
    return next;
  }, [onSessionEnded, sessionId]);

  useEffect(() => {
    if (!android) return;
    let active = true;
    const refreshStatus = async () => {
      try {
        const next = await NativeFocus.getStatus();
        if (!active) return;
        setStatus(next);
        setSelectedPackages(next.selectedPackages);
        if (sessionId && next.activeSession && next.activeSession.id !== sessionId) onSessionEnded();
      } catch (reason) {
        if (active) setError(errorText(reason));
      }
    };
    void refreshStatus();
    return () => { active = false; };
  }, [android, onSessionEnded, sessionId]);

  useEffect(() => {
    if (!android) return;
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      void refresh().then(async (next) => {
        if (setupPrompt === "dnd" && next.dndAccess) {
          onDndReady();
          return;
        }
        if (pendingEnableBlocking && next.accessibilityEnabled) {
          setPendingEnableBlocking(false);
          if (selectedPackages.length > 0) {
            const updated = await NativeFocus.setPreferences({
              dndEnabled: next.dndEnabled,
              blockingEnabled: true,
            });
            setStatus(updated);
            if (continueFocusAfterSetup) onBlockingReady();
            else setMessage("App blocking is ready for your next focus session.");
          } else {
            setMessage("Choose at least one app before turning on app blocking.");
          }
        } else if (pendingEnableBlocking) {
          setPendingEnableBlocking(false);
          setContinueFocusAfterSetup(false);
          setMessage("App blocking was not turned on. You can try again whenever you’re ready.");
        }
      }).catch((reason: unknown) => setError(errorText(reason)));
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [android, continueFocusAfterSetup, onBlockingReady, onDndReady, pendingEnableBlocking, refresh, selectedPackages.length, setupPrompt]);

  async function runAction(action: () => Promise<NativeFocusStatus>, success?: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      setStatus(result);
      setSelectedPackages(result.selectedPackages);
      if (success) setMessage(success);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  async function loadApps() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await NativeFocus.listLaunchableApps();
      setApps(result.apps);
      setDialog("apps");
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  async function openAppPicker() {
    if (status?.accessibilityConsent) {
      await loadApps();
    } else {
      setConsentChecked(false);
      setDialog("disclosure");
    }
  }

  async function acceptAppDisclosure() {
    const shouldEnableAfterDisclosure = pendingEnableBlocking && selectedPackages.length > 0;
    setBusy(true);
    setError("");
    try {
      const result = await NativeFocus.acceptAccessibilityDisclosure();
      setStatus(result);
      setSelectedPackages(result.selectedPackages);
      await loadApps();
      if (shouldEnableAfterDisclosure) {
        if (result.accessibilityEnabled && result.selectedPackages.length > 0) {
          const updated = await NativeFocus.setPreferences({
            dndEnabled: result.dndEnabled,
            blockingEnabled: true,
          });
          setStatus(updated);
          if (continueFocusAfterSetup) onBlockingReady();
          else setMessage("App blocking is ready for your next focus session.");
        } else {
          await NativeFocus.openAccessibilitySettings();
        }
      } else {
        setPendingEnableBlocking(false);
      }
    } catch (reason) {
      setPendingEnableBlocking(false);
      setContinueFocusAfterSetup(false);
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  async function enableAppBlocking(continueFocus = false) {
    if (!selectedPackages.length) {
      await openAppPicker();
      setMessage("Choose the apps you want Student OS to block first.");
      return;
    }
    if (!status?.accessibilityConsent) {
      setConsentChecked(false);
      setDialog("disclosure");
      setPendingEnableBlocking(true);
      setContinueFocusAfterSetup(continueFocus);
      return;
    }
    if (status.accessibilityEnabled) {
      await runAction(
        () => NativeFocus.setPreferences({
          dndEnabled: status.dndEnabled,
          blockingEnabled: true,
        }),
        "App blocking is ready for your next focus session.",
      );
      return;
    }

    setPendingEnableBlocking(true);
    setContinueFocusAfterSetup(continueFocus);
    setError("");
    if (continueFocus) await openAccessibilitySettings();
    else setShowAccessibilitySetup(true);
  }

  async function openAccessibilitySettings() {
    setShowAccessibilitySetup(false);
    setError("");
    try {
      await NativeFocus.openAccessibilitySettings();
    } catch (reason) {
      setPendingEnableBlocking(false);
      setContinueFocusAfterSetup(false);
      setError(errorText(reason));
    }
  }

  async function saveApps() {
    setBusy(true);
    setError("");
    try {
      const result = await NativeFocus.setSelectedApps({ packages: selectedPackages });
      setStatus(result);
      setSelectedPackages(result.selectedPackages);
      setMessage("Your app selection is saved on this device.");
      setDialog(null);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  const visibleApps = apps.filter((app) => app.label.toLowerCase().includes(search.trim().toLowerCase()));
  const blockingReady = Boolean(status?.accessibilityEnabled && status.selectedPackages.length > 0);
  const blockingLabel = status?.blockingEnabled
    ? blockingReady ? "Ready" : "Finish setup"
    : status?.selectedPackages.length ? "Apps selected" : "Optional";

  if (!android) {
    return (
      <section className="focus-device-controls" aria-label="Focus options">
        <div className="focus-device-status">
          <span><i className="focus-status-dot"/> Focus timer works in your browser</span>
          <small>App blocking and notification silencing are available in the Android app.</small>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="focus-device-controls" aria-label="Optional focus controls">
        <div className="focus-device-status" aria-label="Focus readiness">
          <span><i className={`focus-status-dot ${status?.dndAccess ? "ready" : ""}`}/> Notifications {status?.dndEnabled ? status.dndAccess ? "ready" : "set up on start" : "optional"}</span>
          <span><i className={`focus-status-dot ${blockingReady && status?.blockingEnabled ? "ready" : ""}`}/> App blocking {blockingReady && status?.blockingEnabled ? "ready" : "optional"}</span>
        </div>

        <article className={`focus-app-feature${blockingReady && status?.blockingEnabled ? " is-ready" : ""}`}>
          <div className="focus-app-feature-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 7h6M10 17h4"/></svg>
          </div>
          <div className="focus-app-feature-copy">
            <div className="focus-app-feature-title"><h2>App Blocking</h2><span className={`focus-app-badge${blockingReady && status?.blockingEnabled ? " ready" : ""}`}>{blockingLabel}</span></div>
            <p>Choose which apps to keep away while you study.</p>
            <small>{status?.selectedPackages.length ? `${status.selectedPackages.length} app${status.selectedPackages.length === 1 ? "" : "s"} selected` : "No apps selected yet"}</small>
          </div>
          <button className="focus-app-choose" type="button" disabled={busy || Boolean(sessionId)} onClick={() => void openAppPicker()}>
            Select Apps to Lock <span aria-hidden="true">→</span>
          </button>
        </article>

        <div className="focus-device-options">
          <label className="focus-option-row">
            <span className="focus-option-icon" aria-hidden="true">☾</span>
            <span className="focus-option-copy"><b>Do Not Disturb (Always)</b><small>Keep notifications silenced throughout every focus session.</small></span>
            <input
              type="checkbox"
              checked={status?.dndEnabled ?? true}
              disabled={busy}
              aria-label="Always enable Do Not Disturb during focus sessions"
              onChange={(event) => {
                if (!status) return;
                const dndEnabled = event.target.checked;
                void runAction(() => NativeFocus.setPreferences({
                  dndEnabled,
                  blockingEnabled: status.blockingEnabled,
                }), dndEnabled ? "Do Not Disturb will stay on during focus sessions." : "Do Not Disturb turned off.");
              }}
            />
          </label>
          <label className="focus-option-row">
            <span className="focus-option-icon" aria-hidden="true">▣</span>
            <span className="focus-option-copy"><b>App Blocking (Optional)</b><small>{blockingReady && status?.blockingEnabled ? "Selected apps are blocked during this session." : status?.blockingEnabled ? "Finish setup to block apps during a session." : "Optionally block distracting apps during focus."}</small></span>
            <input
              type="checkbox"
              checked={status?.blockingEnabled ?? false}
              disabled={busy}
              aria-label="Optionally block selected apps during focus sessions"
              onChange={(event) => {
                if (!status) return;
                if (event.target.checked) void enableAppBlocking();
                else void runAction(() => NativeFocus.setPreferences({
                  dndEnabled: status.dndEnabled,
                  blockingEnabled: false,
                }));
              }}
            />
          </label>
          {status?.blockingEnabled && !status.accessibilityEnabled && (
            <button className="focus-setup-link" type="button" disabled={busy} onClick={() => void enableAppBlocking()}>
              Set up app blocking on this phone
            </button>
          )}
        </div>
        {sessionId && (
          <div className="focus-active-device-status" role="status">
            <b>Focus session active</b>
            <span>{status?.activeSession?.dndEnabled ? "Notifications are silenced" : "Notifications are unchanged"}</span>
            <span>{status?.activeSession?.blockingEnabled
              ? `${status.selectedPackages.length} selected app${status.selectedPackages.length === 1 ? "" : "s"} blocked`
              : "App blocking is off for this session"}</span>
          </div>
        )}
        {(message || error) && <p className={error ? "focus-inline-error" : "focus-inline-message"} role={error ? "alert" : "status"}>{error || message}</p>}
      </section>

      {setupPrompt && (
        <div className="focus-dialog-backdrop" role="presentation">
          <section className="focus-dialog" role="dialog" aria-modal="true" aria-labelledby="focus-setup-title">
            <button className="focus-dialog-close" type="button" onClick={onDismissPrompt} aria-label="Close">×</button>
            <span className="focus-dialog-symbol">{setupPrompt === "dnd" ? "☾" : "▣"}</span>
            <h2 id="focus-setup-title">{setupPrompt === "dnd" ? "Silence notifications while you study?" : "Set up app blocking?"}</h2>
            <p>{setupPrompt === "dnd"
              ? "Android needs your permission to silence notifications. You can allow it now, or start your focus timer without it."
              : status?.selectedPackages.length
                ? "To block the apps you chose, turn on Student OS in your phone’s Accessibility settings. Your focus timer can still run without app blocking."
                : "Choose apps first, then turn on app blocking if you want. Your focus timer works either way."}</p>
            {setupPrompt === "dnd" ? (
              <div className="focus-dialog-actions">
                <button className="primary-btn" type="button" disabled={busy} onClick={() => void runAction(async () => {
                  await NativeFocus.openDndAccessSettings();
                  return NativeFocus.getStatus();
                })}>Allow DND Access</button>
                <button className="subtle-button" type="button" onClick={onContinueWithoutDnd}>Start without silencing</button>
              </div>
            ) : (
              <div className="focus-dialog-actions">
                {status?.selectedPackages.length ? (
                  <button className="primary-btn" type="button" disabled={busy} onClick={() => {
                    void enableAppBlocking(true);
                  }}>Set Up App Blocking</button>
                ) : (
                  <button className="primary-btn" type="button" disabled={busy} onClick={() => {
                    onDismissPrompt();
                    void openAppPicker();
                  }}>Choose Apps</button>
                )}
                <button className="subtle-button" type="button" onClick={onContinueWithoutBlocking}>Continue without app blocking</button>
              </div>
            )}
          </section>
        </div>
      )}

      {dialog && (
        <div className="focus-dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setDialog(null);
        }}>
          <section className={`focus-dialog focus-picker-dialog${dialog === "apps" ? " is-picker" : ""}`} role="dialog" aria-modal="true" aria-labelledby="focus-picker-title">
            <button className="focus-dialog-close" type="button" disabled={busy} onClick={() => setDialog(null)} aria-label="Close">×</button>
            {dialog === "disclosure" ? (
              <>
                <span className="focus-dialog-symbol">▣</span>
                <h2 id="focus-picker-title">Choose apps to block</h2>
                <p>Student OS needs to show the apps installed on this phone so you can choose which ones to block. App names stay on this device.</p>
                <label className="focus-consent-check">
                  <input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)}/>
                  <span>I agree to let Student OS show app names and check which app is open during my focus sessions. It does not read your screen, messages, passwords, or keystrokes.</span>
                </label>
                {error && <p className="focus-inline-error" role="alert">{error}</p>}
                <div className="focus-dialog-actions">
                  <button className="primary-btn" type="button" disabled={busy || !consentChecked} onClick={() => void acceptAppDisclosure()}>{busy ? "Loading apps…" : "Continue"}</button>
                  <button className="subtle-button" type="button" disabled={busy} onClick={() => setDialog(null)}>Not now</button>
                </div>
              </>
            ) : (
              <>
                <div className="focus-picker-heading">
                  <span className="focus-dialog-symbol">▣</span>
                  <div><h2 id="focus-picker-title">Choose Apps to Block</h2><p>Choose distracting apps to keep away while you study.</p></div>
                </div>
                <label className="focus-app-search">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
                  <input type="search" placeholder="Search your apps..." value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search installed apps"/>
                </label>
                <div className="focus-picker-tools">
                  <span>{selectedPackages.length} selected</span>
                  <button type="button" disabled={busy || !apps.length} onClick={() => setSelectedPackages(apps.map((app) => app.packageName))}>Select All</button>
                  <button type="button" disabled={busy || !selectedPackages.length} onClick={() => setSelectedPackages([])}>Clear</button>
                </div>
                <div className="focus-app-list">
                  {visibleApps.length ? visibleApps.map((app) => {
                    const checked = selectedPackages.includes(app.packageName);
                    return (
                      <label key={app.packageName} className={`focus-app-row${checked ? " selected" : ""}`}>
                        <span
                          role="img"
                          aria-label={`${app.label} app icon`}
                          style={{ backgroundImage: `url("${app.iconDataUrl}")` }}
                        />
                        <span>{app.label}</span>
                        <input type="checkbox" checked={checked} disabled={busy} onChange={() => setSelectedPackages((current) => checked
                          ? current.filter((value) => value !== app.packageName)
                          : [...current, app.packageName])}/>
                      </label>
                    );
                  }) : <p className="focus-app-empty">{search ? "No apps match your search." : "No apps are available to choose on this phone."}</p>}
                </div>
                {error && <p className="focus-inline-error" role="alert">{error}</p>}
                {message && <p className="focus-inline-message" role="status">{message}</p>}
                <div className="focus-picker-footer">
                  {!status?.accessibilityEnabled && status?.blockingEnabled && (
                    <button className="focus-setup-link" type="button" disabled={busy} onClick={() => void enableAppBlocking()}>Set up app blocking</button>
                  )}
                  {showAccessibilitySetup && (
                    <div className="focus-dialog-backdrop" role="presentation">
                      <section className="focus-dialog" role="dialog" aria-modal="true" aria-labelledby="focus-accessibility-title">
                        <button className="focus-dialog-close" type="button" onClick={() => {
                          setShowAccessibilitySetup(false);
                          setPendingEnableBlocking(false);
                          setContinueFocusAfterSetup(false);
                        }} aria-label="Close">×</button>
                        <span className="focus-dialog-symbol">▣</span>
                        <h2 id="focus-accessibility-title">Turn on app blocking</h2>
                        <p>Android will ask you to turn on Student OS for focus sessions. Student OS checks only which app is open, and blocks only the apps you selected. You can turn it off any time.</p>
                        <div className="focus-dialog-actions">
                          <button className="primary-btn" type="button" disabled={busy} onClick={() => void openAccessibilitySettings()}>Open phone settings</button>
                          <button className="subtle-button" type="button" onClick={() => {
                            setShowAccessibilitySetup(false);
                            setPendingEnableBlocking(false);
                            setContinueFocusAfterSetup(false);
                          }}>Not now</button>
                        </div>
                      </section>
                    </div>
                  )}
                  <button className="primary-btn" type="button" disabled={busy} onClick={() => void saveApps()}>{busy ? "Saving…" : `Save Selection · ${selectedPackages.length}`}</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
