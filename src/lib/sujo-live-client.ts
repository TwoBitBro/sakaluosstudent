export type SujoLiveState =
  | "idle"
  | "connecting"
  | "listening"
  | "processing"
  | "speaking"
  | "interrupted"
  | "reconnecting"
  | "error"
  | "ended";

export type SujoLiveTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  at: string;
};

type TokenResponse = {
  token: string;
  model: string;
  wsUrl: string;
  expiresAt: string;
  systemInstruction: string;
  voiceName?: string;
  error?: string;
};

export type SujoLiveCallbacks = {
  onStateChange: (state: SujoLiveState) => void;
  onUserCaption: (text: string) => void;
  onAssistantCaption: (text: string) => void;
  onTranscriptUpdate: (turns: SujoLiveTurn[]) => void;
  onError: (message: string) => void;
  onAudioLevel?: (level: number) => void;
};

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function floatToInt16PCM(input: Float32Array, inputRate: number, targetRate: number): Int16Array {
  if (inputRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputRate / targetRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j];
      count += 1;
    }
    const sample = count ? sum / count : input[start] || 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32PCM(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const floats = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i += 1) {
    floats[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return floats;
}

export class SujoLiveClient {
  private callbacks: SujoLiveCallbacks;
  private tokenEndpoint: string;
  private state: SujoLiveState = "idle";
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextPlayTime = 0;
  private muted = false;
  private closedManually = false;
  private reconnectAttempts = 0;
  private maxReconnects = 2;
  private setupComplete = false;
  private lastLevelEmit = 0;
  private interruptedTimer: number | null = null;

  private turns: SujoLiveTurn[] = [];
  private currentUserBuf = "";
  private currentAssistantBuf = "";

  constructor(tokenEndpoint: string, callbacks: SujoLiveCallbacks) {
    this.tokenEndpoint = tokenEndpoint;
    this.callbacks = callbacks;
  }

  private setState(next: SujoLiveState) {
    if (this.state === next) return;
    this.state = next;
    this.callbacks.onStateChange(next);
  }

  public getState(): SujoLiveState {
    return this.state;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.micStream?.getAudioTracks().forEach((track) => {
      track.enabled = !muted;
    });
  }

  public getTurns(): SujoLiveTurn[] {
    return [...this.turns];
  }

  public async start(): Promise<void> {
    if (this.state === "connecting" || this.state === "listening" || this.state === "speaking") {
      return;
    }
    this.closedManually = false;
    this.reconnectAttempts = 0;
    this.turns = [];
    this.currentUserBuf = "";
    this.currentAssistantBuf = "";
    this.callbacks.onUserCaption("");
    this.callbacks.onAssistantCaption("");
    this.callbacks.onTranscriptUpdate([]);

    if (typeof navigator === "undefined" || !navigator.onLine) {
      this.setState("error");
      this.callbacks.onError("You are offline. Sujo Live needs an internet connection — your Notes and Tasks still work offline.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.setState("error");
      this.callbacks.onError("Your browser or WebView does not support live microphone streaming. Try Chrome, Edge, or the latest Android WebView.");
      return;
    }
    if (typeof WebSocket === "undefined") {
      this.setState("error");
      this.callbacks.onError("WebSocket is unavailable in this environment.");
      return;
    }

    await this.connectInternal(false);
  }

  private async connectInternal(isReconnect: boolean): Promise<void> {
    this.setState(isReconnect ? "reconnecting" : "connecting");
    this.setupComplete = false;

    try {
      // 1. Run microphone capture + ephemeral token fetch in parallel,
      //    BUT keep their error reporting completely separate so a network/token
      //    error is never mislabeled as a microphone error!
      const micTask = (async () => {
        if (this.micStream) return { ok: true as const, stream: this.micStream };
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1,
            },
          });
          return { ok: true as const, stream };
        } catch (firstErr) {
          // Some Android WebViews reject strict audio constraints (OverconstrainedError).
          const firstName = firstErr instanceof DOMException ? firstErr.name : "";
          if (firstName !== "NotAllowedError" && firstName !== "PermissionDeniedError" && firstName !== "NotFoundError") {
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              return { ok: true as const, stream };
            } catch (fallbackErr) {
              return { ok: false as const, error: fallbackErr };
            }
          }
          return { ok: false as const, error: firstErr };
        }
      })();

      const tokenTask = (async () => {
        try {
          const res = await fetch(this.tokenEndpoint, { method: "POST" });
          const data = (await res.json().catch(() => ({}))) as TokenResponse;
          return { ok: res.ok, status: res.status, data };
        } catch (netErr) {
          return { ok: false, status: 0, data: {} as TokenResponse, netErr };
        }
      })();

      const [micOutcome, tokenOutcome] = await Promise.all([micTask, tokenTask]);

      if (!micOutcome.ok) {
        const micErr = micOutcome.error;
        const name = micErr instanceof DOMException ? micErr.name : (micErr instanceof Error ? micErr.name : "");
        const msg = micErr instanceof Error ? micErr.message : "";
        this.setState("error");
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          this.callbacks.onError("Microphone permission was denied. Allow microphone access in your browser or Android app settings and try again.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          this.callbacks.onError("No microphone was detected on this device.");
        } else {
          this.callbacks.onError(`Could not access your microphone (${name || "error"}${msg ? `: ${msg}` : ""}).`);
        }
        return;
      }

      this.micStream = micOutcome.stream;
      this.micStream.getAudioTracks().forEach((t) => {
        t.enabled = !this.muted;
      });

      if ("netErr" in tokenOutcome && tokenOutcome.netErr) {
        this.cleanupAudioOnly();
        this.setState("error");
        const detail = tokenOutcome.netErr instanceof Error ? tokenOutcome.netErr.message : "network error";
        this.callbacks.onError(`Could not reach the Sujo Live server (${detail}). Check your internet connection and try again.`);
        return;
      }

      const tokenData = tokenOutcome.data;
      if (!tokenOutcome.ok || !tokenData?.token || !tokenData?.wsUrl) {
        this.cleanupAudioOnly();
        this.setState("error");
        this.callbacks.onError(tokenData?.error || `Could not start Sujo Live session (HTTP ${tokenOutcome.status}). Please try again.`);
        return;
      }

      // 3. Prepare 24 kHz output AudioContext for gapless AI speech playback.
      if (!this.outputCtx || this.outputCtx.state === "closed") {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });
      }
      if (this.outputCtx.state === "suspended") {
        await this.outputCtx.resume().catch(() => undefined);
      }
      this.nextPlayTime = this.outputCtx.currentTime;

      // 4. Open direct Gemini Live WebSocket with single-use ephemeral token.
      const wsUrl = `${tokenData.wsUrl}?access_token=${encodeURIComponent(tokenData.token)}`;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        const setupPayload = {
          setup: {
            model: tokenData.model,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: tokenData.voiceName || "Aoede",
                  },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: tokenData.systemInstruction }],
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        };
        ws.send(JSON.stringify(setupPayload));
      };

      ws.onmessage = async (event) => {
        let raw = "";
        if (typeof event.data === "string") {
          raw = event.data;
        } else if (event.data instanceof Blob) {
          raw = await event.data.text();
        }
        if (!raw) return;
        this.handleServerMessage(raw);
      };

      ws.onerror = () => {
        if (this.closedManually) return;
        this.callbacks.onError("Live voice connection encountered an error.");
      };

      ws.onclose = (evt) => {
        this.ws = null;
        this.setupComplete = false;
        this.stopPlaybackImmediately();
        if (this.closedManually) {
          this.cleanupAll();
          this.setState("ended");
          return;
        }
        if (this.reconnectAttempts < this.maxReconnects && navigator.onLine) {
          this.reconnectAttempts += 1;
          void this.connectInternal(true);
          return;
        }
        this.cleanupAll();
        this.setState("error");
        const reason = evt.reason ? ` (${evt.reason})` : "";
        this.callbacks.onError(`Sujo Live disconnected${reason}. Tap Start to reconnect or continue in Text chat.`);
      };
    } catch (err) {
      this.cleanupAll();
      this.setState("error");
      this.callbacks.onError(err instanceof Error ? err.message : "Could not initialize Sujo Live.");
    }
  }

  private startMicStreaming() {
    if (!this.micStream || this.processor) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const inputCtx = new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
    this.inputCtx = inputCtx;
    if (inputCtx.state === "suspended") {
      void inputCtx.resume().catch(() => undefined);
    }
    const source = inputCtx.createMediaStreamSource(this.micStream);
    this.sourceNode = source;
    // 1024 samples @ 16kHz ≈ 64ms per low-latency chunk.
    const processor = inputCtx.createScriptProcessor(1024, 1, 1);
    this.processor = processor;

    processor.onaudioprocess = (event) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupComplete || this.muted) {
        return;
      }
      const inputData = event.inputBuffer.getChannelData(0);

      // Throttled mic RMS level for orb visualizer (~16fps max to avoid React churn).
      if (this.callbacks.onAudioLevel) {
        const now = performance.now();
        if (now - this.lastLevelEmit > 90) {
          let sum = 0;
          for (let i = 0; i < inputData.length; i += 8) sum += inputData[i] * inputData[i];
          const rms = Math.sqrt(sum / (inputData.length / 8));
          this.callbacks.onAudioLevel(Math.min(1, rms * 5));
          this.lastLevelEmit = now;
        }
      }

      const pcm = floatToInt16PCM(inputData, inputCtx.sampleRate, INPUT_SAMPLE_RATE);
      const base64 = int16ToBase64(pcm);
      try {
        this.ws.send(
          JSON.stringify({
            realtimeInput: {
              audio: {
                data: base64,
                mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}`,
              },
            },
          }),
        );
      } catch {
        // Handled by ws.onclose.
      }
    };

    source.connect(processor);
    processor.connect(inputCtx.destination);
  }

  private handleServerMessage(raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    if ("setupComplete" in msg) {
      this.setupComplete = true;
      this.reconnectAttempts = 0;
      this.startMicStreaming();
      this.setState("listening");
      return;
    }

    const sc = msg.serverContent as Record<string, unknown> | undefined;
    if (!sc) return;

    // Native barge-in / interruption from Gemini Live.
    if (sc.interrupted === true) {
      this.interrupt(false);
      return;
    }

    // Live user speech transcription.
    const inTrans = sc.inputTranscription as { text?: string } | undefined;
    if (inTrans?.text) {
      this.currentUserBuf = `${this.currentUserBuf} ${inTrans.text}`.replace(/\s+/g, " ").trim();
      this.callbacks.onUserCaption(this.currentUserBuf);
      if (this.state === "listening") this.setState("processing");
    }

    // Live AI speech transcription.
    const outTrans = sc.outputTranscription as { text?: string } | undefined;
    if (outTrans?.text) {
      this.currentAssistantBuf = `${this.currentAssistantBuf}${outTrans.text}`;
      this.callbacks.onAssistantCaption(this.currentAssistantBuf.trim());
    }

    // Incoming 24 kHz PCM audio chunks.
    const modelTurn = sc.modelTurn as { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> } | undefined;
    if (modelTurn?.parts?.length) {
      for (const part of modelTurn.parts) {
        const inline = part.inlineData;
        if (inline?.data && (!inline.mimeType || inline.mimeType.includes("pcm"))) {
          if (this.currentUserBuf) {
            this.commitTurn("user", this.currentUserBuf);
            this.currentUserBuf = "";
          }
          this.enqueuePcmChunk(inline.data);
          this.setState("speaking");
        }
      }
    }

    if (sc.turnComplete === true) {
      if (this.currentUserBuf) {
        this.commitTurn("user", this.currentUserBuf);
        this.currentUserBuf = "";
      }
      if (this.currentAssistantBuf.trim()) {
        this.commitTurn("assistant", this.currentAssistantBuf.trim());
        this.currentAssistantBuf = "";
      }
      if (this.activeSources.size === 0 && !this.closedManually) {
        this.setState("listening");
      }
    }
  }

  private commitTurn(role: "user" | "assistant", text: string) {
    const clean = text.trim();
    if (!clean) return;
    this.turns = [
      ...this.turns,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role,
        text: clean,
        at: new Date().toISOString(),
      },
    ];
    this.callbacks.onTranscriptUpdate([...this.turns]);
  }

  private enqueuePcmChunk(base64: string) {
    if (!this.outputCtx || this.outputCtx.state === "closed") return;
    const floats = base64ToFloat32PCM(base64);
    if (!floats.length) return;
    const buffer = this.outputCtx.createBuffer(1, floats.length, OUTPUT_SAMPLE_RATE);
    buffer.copyToChannel(floats, 0);

    const src = this.outputCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    if (this.nextPlayTime < now + 0.02) {
      this.nextPlayTime = now + 0.02;
    }
    const startAt = this.nextPlayTime;
    this.nextPlayTime = startAt + buffer.duration;

    this.activeSources.add(src);
    src.onended = () => {
      this.activeSources.delete(src);
      if (this.activeSources.size === 0 && this.state === "speaking" && !this.closedManually) {
        this.setState("listening");
      }
    };
    src.start(startAt);
  }

  private stopPlaybackImmediately() {
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes.
      }
    }
    this.activeSources.clear();
    if (this.outputCtx && this.outputCtx.state !== "closed") {
      this.nextPlayTime = this.outputCtx.currentTime;
    }
  }

  public interrupt(showManualFeedback = true) {
    this.stopPlaybackImmediately();
    if (this.currentAssistantBuf.trim()) {
      this.commitTurn("assistant", `${this.currentAssistantBuf.trim()} —`);
      this.currentAssistantBuf = "";
    }
    if (showManualFeedback && this.ws?.readyState === WebSocket.OPEN) {
      // Gently clear output buffer on client; user speaking next resumes turn naturally.
    }
    this.setState("interrupted");
    if (this.interruptedTimer) window.clearTimeout(this.interruptedTimer);
    this.interruptedTimer = window.setTimeout(() => {
      if (!this.closedManually && this.ws?.readyState === WebSocket.OPEN) {
        this.setState("listening");
      }
    }, 320);
  }

  public end() {
    this.closedManually = true;
    if (this.currentUserBuf) {
      this.commitTurn("user", this.currentUserBuf);
      this.currentUserBuf = "";
    }
    if (this.currentAssistantBuf.trim()) {
      this.commitTurn("assistant", this.currentAssistantBuf.trim());
      this.currentAssistantBuf = "";
    }
    this.cleanupAll();
    this.setState("ended");
  }

  private cleanupAudioOnly() {
    if (this.interruptedTimer) {
      window.clearTimeout(this.interruptedTimer);
      this.interruptedTimer = null;
    }
    this.stopPlaybackImmediately();
    try {
      this.processor?.disconnect();
    } catch { /* ignore */ }
    this.processor = null;
    try {
      this.sourceNode?.disconnect();
    } catch { /* ignore */ }
    this.sourceNode = null;
    this.micStream?.getTracks().forEach((track) => track.stop());
    this.micStream = null;
    if (this.inputCtx && this.inputCtx.state !== "closed") {
      void this.inputCtx.close().catch(() => undefined);
    }
    this.inputCtx = null;
  }

  private cleanupAll() {
    this.cleanupAudioOnly();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch { /* ignore */ }
      this.ws = null;
    }
    if (this.outputCtx && this.outputCtx.state !== "closed") {
      void this.outputCtx.close().catch(() => undefined);
    }
    this.outputCtx = null;
    this.setupComplete = false;
  }
}
