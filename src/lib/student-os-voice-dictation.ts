import { apiUrl } from "./api-url";
import { isAndroidNativeSpeechAvailable, recognizeNativeSpeech } from "./native-speech";
import { composeVoiceTranscript, type SpeechRecognitionResultLike } from "./voice-transcript";

export type DictationState = "idle" | "recording" | "transcribing" | "done" | "error";
export type DictationMode = "exact" | "smart";
export type DictationLanguage = "auto" | "en-US" | "bn-BD" | "banglish" | "hi-IN";

export const DICTATION_LANGUAGES: { value: DictationLanguage; label: string }[] = [
  { value: "auto", label: "Auto detect" },
  { value: "en-US", label: "English" },
  { value: "bn-BD", label: "বাংলা (Bengali)" },
  { value: "banglish", label: "Banglish" },
  { value: "hi-IN", label: "हिन्दी (Hindi)" },
];

type DictationCallbacks = {
  onStateChange?: (state: DictationState) => void;
  onStatus?: (message: string) => void;
  onInterim?: (text: string) => void;
  onFinal?: (text: string, meta: { provider: string; elapsedMs: number }) => void;
  onError?: (message: string) => void;
};

type BrowserSpeechCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|hmm+|like,|you know,|basically,|literally,)\s*/gi;

/**
 * Lightweight, zero-LLM transcript cleanup.
 * - `exact`: trims, normalizes spacing, capitalizes sentence starts, adds ending punctuation.
 * - `smart`: also removes spoken filler words while keeping technical terms, names, numbers, and Bengali/Hindi script intact.
 */
export function cleanupTranscript(raw: string, mode: DictationMode = "smart"): string {
  let text = (raw || "").replace(/\s+/g, " ").trim();
  if (!text) return "";

  if (mode === "smart") {
    text = text.replace(FILLER_REGEX, "");
    text = text.replace(/\s+([,.;:!?])/g, "$1").replace(/\s+/g, " ").trim();
  }

  // Capitalize ASCII sentence starts without touching Bengali/Hindi scripts.
  text = text.replace(/(^|[.!?]\s+)([a-z])/g, (_, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`);

  // Add trailing punctuation only when missing (respect Bengali '।' and standard marks).
  if (text && !/[.!?।,:;]$/.test(text)) {
    text = `${text}.`;
  }
  return text;
}

/**
 * Inserts dictated text cleanly at the cursor/selection without overwriting existing text unexpectedly.
 */
export function insertDictatedText(
  existing: string,
  incoming: string,
  selectionStart?: number | null,
  selectionEnd?: number | null,
): string {
  const cleanIncoming = (incoming || "").trim();
  if (!cleanIncoming) return existing;

  if (
    typeof selectionStart === "number" &&
    typeof selectionEnd === "number" &&
    selectionStart >= 0 &&
    selectionEnd >= selectionStart &&
    selectionEnd <= existing.length
  ) {
    const before = existing.slice(0, selectionStart);
    const after = existing.slice(selectionEnd);
    const needLeadSpace = before.length > 0 && !/\s$/.test(before);
    const needTrailSpace = after.length > 0 && !/^\s/.test(after);
    return `${before}${needLeadSpace ? " " : ""}${cleanIncoming}${needTrailSpace ? " " : ""}${after}`;
  }

  const base = existing.trim();
  return base ? `${base} ${cleanIncoming}` : cleanIncoming;
}

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) || "";
}

function getBrowserSpeechCtor(): BrowserSpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechCtor;
    webkitSpeechRecognition?: BrowserSpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export class StudentOSVoiceDictation {
  private state: DictationState = "idle";
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private recognition: InstanceType<BrowserSpeechCtor> | null = null;
  private startedAt = 0;
  private stoppedAt = 0;
  private activeLanguage: DictationLanguage = "auto";
  private activeMode: DictationMode = "smart";
  private callbacks: DictationCallbacks = {};

  public getState(): DictationState {
    return this.state;
  }

  private setState(next: DictationState) {
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  public isRecording(): boolean {
    return this.state === "recording";
  }

  public async start(options: {
    language?: DictationLanguage;
    mode?: DictationMode;
    callbacks?: DictationCallbacks;
  }): Promise<void> {
    if (this.state === "recording" || this.state === "transcribing") {
      return;
    }
    this.activeLanguage = options.language || "auto";
    this.activeMode = options.mode || "smart";
    this.callbacks = options.callbacks || {};
    this.chunks = [];
    this.startedAt = performance.now();

    // Primary: fast MediaRecorder capture → /api/dictation (Groq Whisper / Gemini Audio).
    const canRecord =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined" &&
      navigator.onLine;

    if (canRecord) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
        const mimeType = pickRecorderMimeType();
        const recorder = mimeType
          ? new MediaRecorder(this.stream, { mimeType, audioBitsPerSecond: 32000 })
          : new MediaRecorder(this.stream);
        this.recorder = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) this.chunks.push(event.data);
        };
        recorder.onstop = () => {
          this.stoppedAt = performance.now();
          const finalMime = recorder.mimeType || mimeType || "audio/webm";
          this.releaseStream();
          void this.uploadAndTranscribe(finalMime);
        };
        recorder.onerror = () => {
          this.releaseStream();
          this.recorder = null;
          this.setState("error");
          this.callbacks.onError?.("Microphone recording failed. Please try again.");
        };

        // Slice chunks every 250ms so Stop finishes immediately with zero flush lag.
        recorder.start(250);
        this.setState("recording");
        this.callbacks.onStatus?.("Recording… Tap Stop when done.");
        return;
      } catch (err) {
        this.releaseStream();
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          this.setState("error");
          this.callbacks.onError?.("Microphone permission denied. Allow mic access in browser/device settings.");
          return;
        }
        // Otherwise fall through cleanly to fallback providers.
      }
    }

    // Fallback 1: Browser-native SpeechRecognition (provides interim words if offline/no MediaRecorder).
    const Ctor = getBrowserSpeechCtor();
    if (Ctor) {
      this.startBrowserFallback(Ctor);
      return;
    }

    // Fallback 2: Android native speech dialog (last resort on Capacitor APK).
    if (isAndroidNativeSpeechAvailable()) {
      this.setState("recording");
      this.callbacks.onStatus?.("Opening Android speech recognition…");
      try {
        const lang = this.activeLanguage === "auto" || this.activeLanguage === "banglish" ? "en-US" : this.activeLanguage;
        const result = await recognizeNativeSpeech(lang);
        if (result.cancelled || !result.transcript.trim()) {
          this.setState("idle");
          this.callbacks.onStatus?.(result.cancelled ? "Dictation cancelled." : "No speech detected.");
          return;
        }
        const cleaned = cleanupTranscript(result.transcript, this.activeMode);
        this.setState("done");
        this.callbacks.onFinal?.(cleaned, {
          provider: "android-native-fallback",
          elapsedMs: Math.round(performance.now() - this.startedAt),
        });
      } catch (err) {
        this.setState("error");
        this.callbacks.onError?.(err instanceof Error ? err.message : "Could not start Android speech recognition.");
      }
      return;
    }

    this.setState("error");
    this.callbacks.onError?.("Voice dictation is not supported on this device/browser.");
  }

  public stop(): void {
    if (this.recorder && this.recorder.state !== "inactive") {
      this.setState("transcribing");
      this.callbacks.onStatus?.("Transcribing…");
      this.recorder.stop();
      this.recorder = null;
      return;
    }
    if (this.recognition) {
      this.recognition.stop();
      this.recognition = null;
    }
  }

  public cancel(): void {
    if (this.recorder) {
      this.recorder.ondataavailable = null;
      this.recorder.onstop = null;
      if (this.recorder.state !== "inactive") this.recorder.stop();
      this.recorder = null;
    }
    this.releaseStream();
    if (this.recognition) {
      this.recognition.abort();
      this.recognition = null;
    }
    this.chunks = [];
    this.setState("idle");
    this.callbacks.onStatus?.("");
  }

  private async uploadAndTranscribe(mimeType: string): Promise<void> {
    if (!this.chunks.length) {
      this.setState("idle");
      this.callbacks.onStatus?.("No speech recorded.");
      return;
    }
    const ext = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
    const blob = new Blob(this.chunks, { type: mimeType });
    this.chunks = [];

    if (blob.size < 400) {
      this.setState("idle");
      this.callbacks.onStatus?.("Recording was too short. Hold/speak a bit longer.");
      return;
    }

    this.setState("transcribing");
    this.callbacks.onStatus?.("Transcribing fast…");

    try {
      const form = new FormData();
      form.append("audio", blob, `dictation.${ext}`);
      form.append("language", this.activeLanguage);

      const res = await fetch(apiUrl("/api/dictation"), {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        provider?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Transcription failed.");
      }

      const rawText = (data.text || "").trim();
      if (!rawText) {
        this.setState("idle");
        this.callbacks.onStatus?.("No speech heard. Try speaking closer to the mic.");
        return;
      }

      const cleaned = cleanupTranscript(rawText, this.activeMode);
      const elapsedMs = Math.round(performance.now() - (this.stoppedAt || this.startedAt));
      this.setState("done");
      this.callbacks.onFinal?.(cleaned, { provider: data.provider || "server", elapsedMs });
      this.callbacks.onStatus?.(`Done in ${(elapsedMs / 1000).toFixed(1)}s`);
    } catch (err) {
      this.setState("error");
      this.callbacks.onError?.(err instanceof Error ? err.message : "Could not transcribe audio.");
    }
  }

  private startBrowserFallback(Ctor: BrowserSpeechCtor): void {
    const rec = new Ctor();
    this.recognition = rec;
    rec.lang = this.activeLanguage === "auto" || this.activeLanguage === "banglish" ? "en-US" : this.activeLanguage;
    rec.continuous = true;
    rec.interimResults = true;
    let latest = "";
    let errored = false;

    rec.onresult = (event) => {
      latest = composeVoiceTranscript("", event.results);
      this.callbacks.onInterim?.(latest);
    };
    rec.onerror = (event) => {
      errored = true;
      this.setState("error");
      this.callbacks.onError?.(
        event.error === "not-allowed"
          ? "Microphone access was blocked."
          : "Fallback speech recognition failed. Try typing or reconnecting.",
      );
    };
    rec.onend = () => {
      this.recognition = null;
      if (errored) return;
      if (latest.trim()) {
        const cleaned = cleanupTranscript(latest, this.activeMode);
        this.setState("done");
        this.callbacks.onFinal?.(cleaned, {
          provider: "browser-speech-fallback",
          elapsedMs: Math.round(performance.now() - this.startedAt),
        });
        this.callbacks.onStatus?.("Voice input finished.");
      } else {
        this.setState("idle");
        this.callbacks.onStatus?.("No speech detected.");
      }
    };

    try {
      this.setState("recording");
      this.callbacks.onStatus?.("Listening (browser fallback)…");
      rec.start();
    } catch {
      this.recognition = null;
      this.setState("error");
      this.callbacks.onError?.("Could not start microphone recognition.");
    }
  }

  private releaseStream() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}

export const studentOSVoiceDictation = new StudentOSVoiceDictation();
