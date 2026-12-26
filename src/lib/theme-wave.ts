/**
 * Shared deterministic wavy-splash geometry for theme transitions.
 * Pure math — zero SVG turbulence/displacement filters, zero JS rAF loops —
 * so both desktop and lower-end Android phones render a smooth 60fps liquid wave.
 */

export const THEME_WAVE_DURATION_MS = 1850;
export const THEME_WAVE_EASING = "cubic-bezier(0.38, 0.02, 0.24, 1)";
export const THEME_WAVE_ORIGIN_X_PCT = 86;
export const THEME_WAVE_ORIGIN_Y_PCT = 6;

export interface WaveHarmonics {
  p1: number;
  p2: number;
  p3: number;
  f1: number;
  f2: number;
  f3: number;
}

export function getThemeWaveSeed(themeId: string): number {
  let hash = 17;
  for (let i = 0; i < themeId.length; i += 1) {
    hash = (hash * 31 + themeId.charCodeAt(i)) % 997;
  }
  return hash;
}

export function getThemeWaveHarmonics(themeId: string): WaveHarmonics {
  const seed = getThemeWaveSeed(themeId);
  return {
    f1: 6 + (seed % 3), // 6, 7, or 8 main lobes
    f2: 11 + (seed % 4), // fine ripple harmonics
    f3: 4 + (seed % 2), // broad organic asymmetry
    p1: ((seed * 1.13) % (Math.PI * 2)),
    p2: ((seed * 2.41) % (Math.PI * 2)),
    p3: ((seed * 0.77) % (Math.PI * 2)),
  };
}

/** Normalized radial wave factor around 1.0 (roughly 0.87..1.13). */
export function waveRadiusFactor(theta: number, h: WaveHarmonics, amplitudeScale = 1): number {
  const wave =
    0.075 * Math.sin(h.f1 * theta + h.p1) +
    0.032 * Math.cos(h.f2 * theta - h.p2) +
    0.042 * Math.sin(h.f3 * theta + h.p3);
  return 1 + wave * amplitudeScale;
}

/**
 * Generates an SVG `<path>` `d` attribute centered at (0, 0) with base radius `baseR`.
 * Uses quadratic smoothing between samples for silky organic crests.
 */
export function buildWavySvgPath(
  baseR: number,
  h: WaveHarmonics,
  samples = 84,
  amplitudeScale = 1,
): string {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < samples; i += 1) {
    const theta = (i / samples) * Math.PI * 2;
    const r = baseR * waveRadiusFactor(theta, h, amplitudeScale);
    pts.push({ x: Math.cos(theta) * r, y: Math.sin(theta) * r });
  }

  let d = "";
  for (let i = 0; i < samples; i += 1) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % samples];
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    if (i === 0) {
      const prev = pts[samples - 1];
      d += `M ${((prev.x + p0.x) / 2).toFixed(2)} ${((prev.y + p0.y) / 2).toFixed(2)}`;
    }
    d += ` Q ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  return `${d} Z`;
}

/**
 * Computes pixel radius large enough to cover the farthest corner from origin
 * even at the deepest inward wave trough (~0.84x).
 */
export function getMaxWaveRadiusPx(vw: number, vh: number): number {
  const ox = (THEME_WAVE_ORIGIN_X_PCT / 100) * vw;
  const oy = (THEME_WAVE_ORIGIN_Y_PCT / 100) * vh;
  const maxDist = Math.max(
    Math.hypot(ox, oy),
    Math.hypot(vw - ox, oy),
    Math.hypot(ox, vh - oy),
    Math.hypot(vw - ox, vh - oy),
  );
  // Divide by minimum possible wave trough so 100% of screen is uncovered.
  return Math.ceil(maxDist / 0.82) + 24;
}

/**
 * Builds matched CSS `polygon()` keyframes for `::view-transition-new(root)`.
 * Computing in pixels then converting to `%` guarantees circular/wavy proportions
 * on both narrow phones and ultrawide monitors.
 */
export function buildWavyPolygonClipKeyframes(
  themeId: string,
  vw: number,
  vh: number,
  samples = 56,
): [string, string] {
  const h = getThemeWaveHarmonics(themeId);
  const maxR = getMaxWaveRadiusPx(vw, vh);
  const safeW = Math.max(1, vw);
  const safeH = Math.max(1, vh);
  const ox = THEME_WAVE_ORIGIN_X_PCT;
  const oy = THEME_WAVE_ORIGIN_Y_PCT;

  const makePoly = (baseR: number, rotRad: number) => {
    const coords: string[] = [];
    for (let i = 0; i < samples; i += 1) {
      const theta = (i / samples) * Math.PI * 2;
      const r = baseR * waveRadiusFactor(theta, h, 1);
      const a = theta + rotRad;
      const x = ox + ((Math.cos(a) * r) / safeW) * 100;
      const y = oy + ((Math.sin(a) * r) / safeH) * 100;
      coords.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
    }
    return `polygon(${coords.join(", ")})`;
  };

  return [makePoly(1, 0), makePoly(maxR, 0.08)];
}
