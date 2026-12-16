import type { ThemeSoundEffect } from "./theme-transitions";

export type StopThemeTransitionSound = () => void;

const waveforms: Record<ThemeSoundEffect["kind"], OscillatorType> = {
  chime: "sine",
  impact: "triangle",
  pulse: "sine",
  slash: "sawtooth",
  sweep: "triangle",
  texture: "square",
  water: "sine",
  wind: "sine",
};

export function playThemeTransitionSound(
  effect: ThemeSoundEffect,
  onUnavailable: () => void,
): StopThemeTransitionSound | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") {
    onUnavailable();
    return null;
  }

  let context: AudioContext;
  try {
    context = new window.AudioContext();
  } catch (error) {
    if (error instanceof DOMException && ["NotAllowedError", "NotSupportedError", "SecurityError"].includes(error.name)) {
      onUnavailable();
      return null;
    }
    throw error;
  }

  const startedAt = context.currentTime;
  const duration = effect.durationMs / 1000;
  const master = context.createGain();
  const filter = context.createBiquadFilter();
  const oscillators: OscillatorNode[] = [];
  let stopped = false;
  let cleanupTimer = 0;

  filter.type = effect.kind === "slash" ? "bandpass" : "lowpass";
  filter.frequency.setValueAtTime(effect.kind === "slash" ? 1500 : 2400, startedAt);
  master.gain.setValueAtTime(0.0001, startedAt);
  master.gain.exponentialRampToValueAtTime(0.045, startedAt + 0.045);
  master.gain.exponentialRampToValueAtTime(0.0001, startedAt + duration);
  filter.connect(master);
  master.connect(context.destination);

  const frequencies = [effect.startHz, ...(effect.overtoneHz ? [effect.overtoneHz] : [])];
  for (const [index, frequency] of frequencies.entries()) {
    const oscillator = context.createOscillator();
    const voice = context.createGain();
    oscillator.type = waveforms[effect.kind];
    oscillator.frequency.setValueAtTime(index === 0 ? effect.startHz : frequency, startedAt);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, index === 0 ? effect.endHz : frequency * 0.72),
      startedAt + duration,
    );
    voice.gain.setValueAtTime(index === 0 ? 0.8 : 0.22, startedAt);
    oscillator.connect(voice);
    voice.connect(filter);
    oscillator.start(startedAt);
    oscillator.stop(startedAt + duration);
    oscillators.push(oscillator);
  }

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(cleanupTimer);
    for (const oscillator of oscillators) oscillator.stop();
    if (context.state !== "closed") {
      void context.close().catch((error: unknown) => {
        console.error("Could not close the theme transition audio context.", error);
      });
    }
  };

  cleanupTimer = window.setTimeout(stop, effect.durationMs + 120);
  void context.resume().catch((error: unknown) => {
    stop();
    if (!(error instanceof DOMException) || !["NotAllowedError", "InvalidStateError"].includes(error.name)) {
      console.error("Could not resume the theme transition audio context.", error);
    }
    onUnavailable();
  });

  return stop;
}
