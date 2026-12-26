import { apiUrl } from "./api-url";

export type NaturalVoiceName = "Aoede" | "Puck" | "Charon" | "Kore";
export type NaturalVoiceLang = "auto" | "en" | "bn" | "hi";
export type NaturalVoiceState = "idle" | "loading" | "speaking" | "paused" | "error";

export type NaturalVoicePrefs = {
  voiceName: NaturalVoiceName;
  language: NaturalVoiceLang;
  rate: number;
};

export const VOICE_OPTIONS: { id: NaturalVoiceName; label: string; tone: string }[] = [
  { id: "Aoede", label: "Aoede (Default)", tone: "Warm, clear, expressive" },
  { id: "Puck", label: "Puck", tone: "Friendly, upbeat study buddy" },
  { id: "Charon", label: "Charon", tone: "Calm, steady narrator" },
  { id: "Kore", label: "Kore", tone: "Bright, crisp articulation" },
];

const PREFS_KEY = "student-os-natural-voice-v1";
const DEFAULT_PREFS: NaturalVoicePrefs = {
  voiceName: "Aoede",
  language: "auto",
  rate: 1.0,
};

export function loadVoicePrefs(): NaturalVoicePrefs {
  if (typeof window === "undefined") return { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<NaturalVoicePrefs>;
    const voiceName = VOICE_OPTIONS.some((v) => v.id === parsed.voiceName)
      ? (parsed.voiceName as NaturalVoiceName)
      : DEFAULT_PREFS.voiceName;
    const language: NaturalVoiceLang =
      parsed.language === "en" || parsed.language === "bn" || parsed.language === "hi"
        ? parsed.language
        : "auto";
    const rate = Number.isFinite(parsed.rate)
      ? Math.max(0.75, Math.min(1.35, Number(parsed.rate)))
      : DEFAULT_PREFS.rate;
    return { voiceName, language, rate };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveVoicePrefs(next: Partial<NaturalVoicePrefs>): NaturalVoicePrefs {
  const merged: NaturalVoicePrefs = { ...loadVoicePrefs(), ...next };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors.
    }
  }
  return merged;
}

class StudentOSNaturalVoiceEngine {
  private audio: HTMLAudioElement | null = null;
  private cache = new Map<string, string>(); // key -> objectURL (max 12 entries)
  private currentAbort: AbortController | null = null;
  private state: NaturalVoiceState = "idle";
  private listeners = new Set<(state: NaturalVoiceState) => void>();

  public getState(): NaturalVoiceState {
    return this.state;
  }

  public subscribe(listener: (state: NaturalVoiceState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private setState(next: NaturalVoiceState) {
    this.state = next;
    for (const listener of this.listeners) listener(next);
  }

  public stop(): void {
    this.currentAbort?.abort();
    this.currentAbort = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    this.setState("idle");
  }

  public pause(): void {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
      this.setState("paused");
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      this.setState("paused");
    }
  }

  public resume(): void {
    if (this.audio && this.audio.paused) {
      void this.audio.play().catch(() => undefined);
      this.setState("speaking");
      return;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      this.setState("speaking");
    }
  }

  public async speak(
    text: string,
    overrides?: Partial<NaturalVoicePrefs>,
    onFallbackNotice?: (msg: string) => void,
  ): Promise<void> {
    const cleaned = (text || "").trim();
    if (!cleaned) return;

    this.stop();
    const prefs = { ...loadVoicePrefs(), ...overrides };
    const cacheKey = `${prefs.voiceName}|${prefs.language}|${cleaned.slice(0, 600)}|${cleaned.length}`;

    // Instant replay from in-memory cache.
    const cachedUrl = this.cache.get(cacheKey);
    if (cachedUrl) {
      this.playUrl(cachedUrl, prefs.rate);
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      onFallbackNotice?.("Offline — using built-in device voice.");
      this.speakBrowserFallback(cleaned, prefs.language, prefs.rate);
      return;
    }

    this.setState("loading");
    const controller = new AbortController();
    this.currentAbort = controller;

    try {
      const res = await fetch(apiUrl("/api/tts"), {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: cleaned,
          voiceName: prefs.voiceName,
          language: prefs.language,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      // Keep cache lightweight (max 12 clips).
      if (this.cache.size >= 12) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey) {
          const oldestUrl = this.cache.get(oldestKey);
          if (oldestUrl) URL.revokeObjectURL(oldestUrl);
          this.cache.delete(oldestKey);
        }
      }
      this.cache.set(cacheKey, url);

      if (controller.signal.aborted) return;
      this.playUrl(url, prefs.rate);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        this.setState("idle");
        return;
      }
      onFallbackNotice?.(
        err instanceof Error ? `${err.message} Using device voice.` : "Using device voice fallback.",
      );
      this.speakBrowserFallback(cleaned, prefs.language, prefs.rate);
    } finally {
      if (this.currentAbort === controller) this.currentAbort = null;
    }
  }

  private playUrl(url: string, rate: number): void {
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.75, Math.min(1.35, rate));
    this.audio = audio;
    audio.onended = () => {
      if (this.audio === audio) {
        this.audio = null;
        this.setState("idle");
      }
    };
    audio.onerror = () => {
      if (this.audio === audio) {
        this.audio = null;
        this.setState("error");
      }
    };
    this.setState("speaking");
    void audio.play().catch(() => {
      this.setState("error");
    });
  }

  private speakBrowserFallback(text: string, preferredLang: NaturalVoiceLang, rate: number): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.setState("error");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const plain = text.replace(/```[\s\S]*?```/g, " code example ").replace(/[#*_`$]/g, " ").trim();
      const u = new SpeechSynthesisUtterance(plain);
      const targetLang =
        preferredLang === "bn" || /[\u0980-\u09FF]/.test(plain)
          ? "bn-BD"
          : preferredLang === "hi" || /[\u0900-\u097F]/.test(plain)
            ? "hi-IN"
            : "en-US";
      u.lang = targetLang;
      u.rate = Math.max(0.75, Math.min(1.35, rate));
      u.onend = () => this.setState("idle");
      u.onerror = () => this.setState("idle");
      this.setState("speaking");
      window.speechSynthesis.speak(u);
    } catch {
      this.setState("error");
    }
  }
}

export const naturalVoiceEngine = new StudentOSNaturalVoiceEngine();
