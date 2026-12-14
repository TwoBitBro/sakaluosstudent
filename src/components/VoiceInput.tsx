"use client";

import { useEffect, useRef, useState } from "react";

type SpeechRecognitionEventLike = Event & { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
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

export default function VoiceInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("");
  const [language, setLanguage] = useState("bn-BD");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  function stop() {
    recognitionRef.current?.stop();
  }

  function start() {
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) {
      setStatus("Voice input is not supported by this browser.");
      return;
    }
    const recognition = new Constructor();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i += 1) transcript += event.results[i][0].transcript;
      onChange(`${value.trim()}${value.trim() && transcript ? " " : ""}${transcript}`.trim());
    };
    recognition.onerror = (event) => {
      setActive(false);
      setStatus(event.error === "not-allowed" ? "Microphone permission was denied." : "Voice recognition stopped. You can type or try again.");
    };
    recognition.onend = () => { setActive(false); };
    try {
      recognition.start();
      setActive(true);
      setStatus("Listening… Tap stop when finished.");
    } catch {
      setStatus("Could not start voice input.");
    }
  }

  return (
    <div className="voice-input">
      <select className="voice-language" value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Voice input language">
        <option value="bn-BD">বাংলা</option>
        <option value="en-US">English</option>
      </select>
      <button type="button" className={`voice-button ${active ? "active" : ""}`} onClick={active ? stop : start} aria-pressed={active}>
        {active ? "■ Stop" : "● Voice"}
      </button>
      {status && <small className="voice-status">{status}</small>}
    </div>
  );
}
