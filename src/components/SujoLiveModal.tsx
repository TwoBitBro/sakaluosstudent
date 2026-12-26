"use client";

import { useEffect, useRef, useState } from "react";
import { apiUrl } from "@/lib/api-url";
import {
  SujoLiveClient,
  type SujoLiveState,
  type SujoLiveTurn,
} from "@/lib/sujo-live-client";

const STATE_LABELS: Record<SujoLiveState, string> = {
  idle: "Ready to talk",
  connecting: "Connecting…",
  listening: "Listening",
  processing: "Thinking…",
  speaking: "Speaking",
  interrupted: "Interrupted",
  reconnecting: "Reconnecting…",
  error: "Connection issue",
  ended: "Session ended",
};

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function SujoLiveModal({
  isOpen,
  onClose,
  onSaveTranscript,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaveTranscript?: (turns: SujoLiveTurn[]) => void;
}) {
  const [liveState, setLiveState] = useState<SujoLiveState>("idle");
  const [muted, setMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const [userCaption, setUserCaption] = useState("");
  const [assistantCaption, setAssistantCaption] = useState("");
  const [turns, setTurns] = useState<SujoLiveTurn[]>([]);
  const [error, setError] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);

  const clientRef = useRef<SujoLiveClient | null>(null);
  const orbRef = useRef<HTMLDivElement | null>(null);
  const startedAtRef = useRef<number | null>(null);

  const isActive =
    liveState === "connecting" ||
    liveState === "listening" ||
    liveState === "processing" ||
    liveState === "speaking" ||
    liveState === "interrupted" ||
    liveState === "reconnecting";

  useEffect(() => {
    if (!isOpen) return;
    const client = new SujoLiveClient(apiUrl("/api/sujo-live/token"), {
      onStateChange: (next) => {
        setLiveState(next);
        if (next === "listening" && !startedAtRef.current) {
          startedAtRef.current = Date.now();
        }
        if (next === "ended" || next === "error") {
          startedAtRef.current = null;
        }
      },
      onUserCaption: setUserCaption,
      onAssistantCaption: setAssistantCaption,
      onTranscriptUpdate: setTurns,
      onError: setError,
      onAudioLevel: (lvl) => {
        if (!orbRef.current) return;
        const scale = 1 + lvl * 0.16;
        orbRef.current.style.setProperty("--live-scale", scale.toFixed(3));
      },
    });
    clientRef.current = client;

    return () => {
      client.end();
      clientRef.current = null;
      startedAtRef.current = null;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isActive || !startedAtRef.current) return;
    const id = window.setInterval(() => {
      if (startedAtRef.current) {
        setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isActive]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clientRef.current?.end();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleStart() {
    setError("");
    setElapsedSec(0);
    setUserCaption("");
    setAssistantCaption("");
    setMuted(false);
    clientRef.current?.setMuted(false);
    void clientRef.current?.start();
  }

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    clientRef.current?.setMuted(next);
  }

  function handleEnd() {
    clientRef.current?.end();
  }

  function handleSaveAndClose() {
    if (turns.length > 0) {
      onSaveTranscript?.(turns);
    }
    clientRef.current?.end();
    onClose();
  }

  return (
    <div className="sujo-live-overlay" role="dialog" aria-modal="true" aria-label="Sujo Live Voice Conversation">
      <header className="sujo-live-top">
        <div className="sujo-live-brand">
          <span className={`sujo-live-dot is-${liveState}`} aria-hidden="true" />
          <div>
            <b>Sujo Live</b>
            <small>
              {STATE_LABELS[liveState]}
              {isActive ? ` · ${formatDuration(elapsedSec)}` : ""}
            </small>
          </div>
        </div>
        <button
          type="button"
          className="subtle-button"
          onClick={() => {
            clientRef.current?.end();
            onClose();
          }}
        >
          Back to Text
        </button>
      </header>

      <main className="sujo-live-center">
        <div
          ref={orbRef}
          className={`sujo-live-orb is-${liveState}${muted ? " is-muted" : ""}`}
          onClick={() => {
            if (liveState === "speaking") clientRef.current?.interrupt(true);
            else if (!isActive) handleStart();
          }}
          role="button"
          tabIndex={0}
          aria-label={liveState === "speaking" ? "Interrupt Sujo" : isActive ? STATE_LABELS[liveState] : "Start Sujo Live"}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (liveState === "speaking") clientRef.current?.interrupt(true);
              else if (!isActive) handleStart();
            }
          }}
        >
          <span className="sujo-live-ring sujo-live-ring-1" aria-hidden="true" />
          <span className="sujo-live-ring sujo-live-ring-2" aria-hidden="true" />
          <div className="sujo-live-orb-core">
            <div className="sujo-live-waves" aria-hidden="true">
              <i /><i /><i /><i /><i />
            </div>
            <span>{muted && isActive ? "Muted" : STATE_LABELS[liveState]}</span>
          </div>
        </div>

        <p className="sujo-live-hint">
          {liveState === "idle" || liveState === "ended"
            ? "Tap Start to talk naturally in English, বাংলা, Banglish, Hindi, or Hinglish. Interrupt anytime."
            : liveState === "speaking"
              ? "Speak anytime (or tap the orb) to interrupt Sujo immediately."
              : muted
                ? "Your microphone is muted. Unmute to keep talking."
                : "Just speak — no need to press send."}
        </p>

        {captionsOn && (userCaption || assistantCaption) && (
          <div className="sujo-live-captions" aria-live="polite">
            {userCaption && (
              <div className="sujo-live-cap is-user">
                <small>You</small>
                <p>{userCaption}</p>
              </div>
            )}
            {assistantCaption && (
              <div className="sujo-live-cap is-ai">
                <small>Sujo</small>
                <p>{assistantCaption}</p>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="inline-error sujo-live-error" role="alert">
            {error}
          </div>
        )}
      </main>

      {showTranscript && (
        <aside className="sujo-live-sheet" aria-label="Conversation transcript">
          <div className="sujo-live-sheet-head">
            <b>Live Transcript ({turns.length})</b>
            <button type="button" className="icon-btn" onClick={() => setShowTranscript(false)} aria-label="Close transcript">×</button>
          </div>
          <div className="sujo-live-sheet-body">
            {turns.length ? turns.map((t) => (
              <div key={t.id} className={`sujo-live-turn is-${t.role}`}>
                <small>{t.role === "user" ? "You" : "Sujo"}</small>
                <p>{t.text}</p>
              </div>
            )) : (
              <p className="sujo-live-empty">Your spoken turns will appear here as you talk.</p>
            )}
          </div>
          {turns.length > 0 && onSaveTranscript && (
            <button type="button" className="primary-btn" onClick={handleSaveAndClose}>
              Save summary to Sujo chat
            </button>
          )}
        </aside>
      )}

      <footer className="sujo-live-dock">
        <button
          type="button"
          className={`sujo-live-ctl${muted ? " is-active" : ""}`}
          disabled={!isActive}
          onClick={handleToggleMute}
          aria-label={muted ? "Unmute microphone" : "Mute microphone"}
        >
          {muted ? "Unmute" : "Mute"}
        </button>

        {liveState === "speaking" && (
          <button
            type="button"
            className="sujo-live-ctl is-warn"
            onClick={() => clientRef.current?.interrupt(true)}
          >
            Interrupt
          </button>
        )}

        <button
          type="button"
          className={`sujo-live-ctl${captionsOn ? " is-active" : ""}`}
          onClick={() => setCaptionsOn((v) => !v)}
        >
          Captions
        </button>

        <button
          type="button"
          className={`sujo-live-ctl${showTranscript ? " is-active" : ""}`}
          onClick={() => setShowTranscript((v) => !v)}
        >
          Transcript
        </button>

        {isActive ? (
          <button type="button" className="sujo-live-end" onClick={handleEnd}>
            End
          </button>
        ) : (
          <button type="button" className="sujo-live-start" onClick={handleStart}>
            {liveState === "ended" || liveState === "error" ? "Restart Live" : "Start Live"}
          </button>
        )}
      </footer>
    </div>
  );
}
