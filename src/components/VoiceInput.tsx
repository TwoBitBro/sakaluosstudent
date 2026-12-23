"use client";

import { useEffect, useRef, useState } from "react";
import { composeVoiceTranscript, type SpeechRecognitionResultLike } from "@/lib/voice-transcript";
import { isAndroidNativeSpeechAvailable, recognizeNativeSpeech } from "@/lib/native-speech";

type SpeechRecognitionEventLike = Event & { results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

function recognitionErrorMessage(error?: string) {
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "Microphone access was blocked. Allow microphone access in your browser or device settings, then try again.";
  }
  if (error === "audio-capture") return "No microphone was found. Connect or enable a microphone, then try again.";
  if (error === "no-speech") return "No speech was heard. Check your microphone and try again.";
  if (error === "language-not-supported") return "Voice input does not support this language in your browser.";
  if (error === "network") return "Voice recognition needs a network connection in this browser.";
  if (error === "aborted") return "Voice input was cancelled.";
  return "Voice recognition stopped unexpectedly. You can type or try again.";
}

export default function VoiceInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [language, setLanguage] = useState("en-US");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestValueRef = useRef(value);
  const baseValueRef = useRef(value);

  useEffect(() => {
    if (!active) latestValueRef.current = value;
  }, [active, value]);

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onend = null;
    recognition.onerror = null;
    recognition.abort();
  }, []);

  function stop() {
    if (!recognitionRef.current) return;
    setStatus("Finishing voice input…");
    recognitionRef.current?.stop();
  }

  async function start() {
    baseValueRef.current = latestValueRef.current;
    if (isAndroidNativeSpeechAvailable()) {
      setActive(true);
      setStatus("Opening Android speech recognition…");
      try {
        const result = await recognizeNativeSpeech(language);
        if (result.cancelled) {
          setStatus("Voice input was cancelled.");
        } else if (result.transcript.trim()) {
          onChange(composeVoiceTranscript(baseValueRef.current, [{
            isFinal: true,
            0: { transcript: result.transcript },
          }]));
          setStatus("Voice input finished. You can edit your question or start again.");
        } else {
          setStatus("No speech was recognized. Check your microphone and try again.");
        }
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Could not start Android speech recognition.");
      } finally {
        setActive(false);
      }
      return;
    }

    if (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setStatus("Microphone access requires a secure connection (HTTPS).");
      return;
    }

    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setStatus("Voice input is not supported by this browser. You can still type your question.");
      return;
    }

    const recognition = new Constructor();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => {
      setActive(true);
      setStatus("Listening… Speak your question, then stop when you’re done.");
    };
    recognition.onresult = (event) => {
      onChange(composeVoiceTranscript(baseValueRef.current, event.results));
    };
    recognition.onerror = (event) => {
      setActive(false);
      setStatus(recognitionErrorMessage(event.error));
    };
    recognition.onend = () => {
      setActive(false);
      setStatus((current) => current.startsWith("Listening") || current.startsWith("Finishing") || current.startsWith("Starting")
        ? "Voice input finished. You can edit your question or start again."
        : current);
      recognitionRef.current = null;
    };

    try {
      setStatus("Starting microphone…");
      setActive(true);
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      setActive(false);
      const name = error instanceof DOMException ? error.name : "";
      setStatus(name === "NotAllowedError" || name === "SecurityError"
        ? recognitionErrorMessage("not-allowed")
        : "Could not start voice input. Check microphone access and try again.");
    }
  }

  return (
    <div className="voice-input">
      <label className="voice-language-label">
        <span>Voice language</span>
        <select
          className="voice-language"
          value={language}
          disabled={active}
          onChange={(event) => setLanguage(event.target.value)}
          aria-label="Voice input language"
        >
          <option value="en-US">English</option>
          <option value="bn-BD">বাংলা</option>
          <option value="hi-IN">हिन्दी</option>
        </select>
      </label>
      <button
        type="button"
        className={`voice-button ${active ? "active" : ""}`}
        onClick={() => { if (active) stop(); else void start(); }}
        disabled={active && isAndroidNativeSpeechAvailable()}
        aria-pressed={active}
      >
        {active ? (isAndroidNativeSpeechAvailable() ? "Listening…" : "Stop listening") : "Speak your question"}
      </button>
      {status && <small className="voice-status" role="status" aria-live="polite">{status}</small>}
    </div>
  );
}
