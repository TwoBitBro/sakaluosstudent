"use client";

import { useEffect, useState } from "react";
import {
  loadVoicePrefs,
  naturalVoiceEngine,
  saveVoicePrefs,
  VOICE_OPTIONS,
  type NaturalVoiceLang,
  type NaturalVoiceName,
  type NaturalVoiceState,
} from "@/lib/student-os-natural-voice";

const PREVIEW_LINES: Record<NaturalVoiceLang, string> = {
  auto: "Hi! I'm Sujo. Let's study together — clear, calm, and at your own pace.",
  en: "Hi! I'm Sujo. Ready to break down Newton's laws in simple, clear steps?",
  bn: "হাই! আমি সুজো। চলো আজকের physics আর math একসাথে সহজে শিখি!",
  hi: "नमस्ते! मैं सुजो हूँ। चलो आज का topic आसान भाषा में समझते हैं!",
};

export default function VoiceSettingsCard({ onStatus }: { onStatus?: (msg: string) => void }) {
  const [prefs, setPrefs] = useState(loadVoicePrefs);
  const [voiceState, setVoiceState] = useState<NaturalVoiceState>("idle");

  useEffect(() => naturalVoiceEngine.subscribe(setVoiceState), []);

  function update(patch: Partial<typeof prefs>) {
    const next = saveVoicePrefs(patch);
    setPrefs(next);
  }

  function handlePreview() {
    if (voiceState === "speaking" || voiceState === "loading") {
      naturalVoiceEngine.stop();
      return;
    }
    void naturalVoiceEngine.speak(PREVIEW_LINES[prefs.language], prefs, onStatus);
  }

  return (
    <div className="gdrive-backup-box">
      <div className="gdrive-backup-head">
        <div>
          <b>Sujo Natural AI Voice (Neural TTS)</b>
          <small>
            Studio-quality 24 kHz Gemini neural speech for English, বাংলা, Banglish, हिन्दी, and Hinglish. Falls back to device voice only when offline.
          </small>
        </div>
        <span className="gdrive-badge">Gemini 3.1 TTS</span>
      </div>

      <div className="voice-settings-grid">
        <label className="voice-language-label">
          <span>Voice</span>
          <select
            className="voice-language"
            value={prefs.voiceName}
            onChange={(e) => update({ voiceName: e.target.value as NaturalVoiceName })}
          >
            {VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} — {v.tone}
              </option>
            ))}
          </select>
        </label>

        <label className="voice-language-label">
          <span>Preferred language</span>
          <select
            className="voice-language"
            value={prefs.language}
            onChange={(e) => update({ language: e.target.value as NaturalVoiceLang })}
          >
            <option value="auto">Auto detect</option>
            <option value="en">English</option>
            <option value="bn">বাংলা (Bengali)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </label>

        <label className="voice-language-label">
          <span>Speed ({prefs.rate.toFixed(2)}×)</span>
          <input
            type="range"
            min="0.75"
            max="1.35"
            step="0.05"
            value={prefs.rate}
            onChange={(e) => update({ rate: Number(e.target.value) })}
          />
        </label>
      </div>

      <div className="backup-controls">
        <button type="button" className="primary-btn" onClick={handlePreview}>
          {voiceState === "loading"
            ? "Generating preview…"
            : voiceState === "speaking"
              ? "Stop preview"
              : "Preview natural voice"}
        </button>
      </div>
    </div>
  );
}
