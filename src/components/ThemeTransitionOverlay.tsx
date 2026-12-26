"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";
import {
  THEME_WAVE_DURATION_MS,
  THEME_WAVE_EASING,
  THEME_WAVE_ORIGIN_X_PCT,
  THEME_WAVE_ORIGIN_Y_PCT,
  buildWavySvgPath,
  getMaxWaveRadiusPx,
  getThemeWaveHarmonics,
} from "@/lib/theme-wave";

/**
 * Lightweight, GPU-composited multi-layer wavy splash ring.
 *
 * Uses static pre-computed harmonic SVG `<path>` crests (zero feTurbulence,
 * zero feDisplacementMap, zero blur filters, zero JS rAF loop) animated purely
 * via compositor `transform: scale() rotate()` and `opacity` so switching
 * themes looks organic and wavy at a smooth 60fps even on phones.
 */
export default function ThemeTransitionOverlay({
  transition,
  onComplete,
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
}) {
  const gradId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const primaryRef = useRef<SVGSVGElement>(null);
  const secondaryRef = useRef<SVGSVGElement>(null);
  const trailRef = useRef<SVGSVGElement>(null);

  const harmonics = useMemo(
    () => getThemeWaveHarmonics(transition.toTheme.id),
    [transition.toTheme.id],
  );

  // Normalized paths in a fixed viewBox (-125..125) scaled to exact viewport diameter.
  const paths = useMemo(
    () => ({
      main: buildWavySvgPath(100, harmonics, 92, 1),
      inner: buildWavySvgPath(93.5, harmonics, 80, 1.28),
      innerFine: buildWavySvgPath(88.5, harmonics, 72, 1.4),
      outer: buildWavySvgPath(106.5, harmonics, 80, 0.9),
      foam: buildWavySvgPath(102.2, harmonics, 84, 1.08),
    }),
    [harmonics],
  );

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onComplete(transition.token);
      return;
    }

    const primary = primaryRef.current;
    const secondary = secondaryRef.current;
    const trail = trailRef.current;
    if (!primary || !secondary || !trail) {
      onComplete(transition.token);
      return;
    }

    const maxR = getMaxWaveRadiusPx(window.innerWidth || 1, window.innerHeight || 1);
    // ViewBox radius 100 maps to `maxR` pixels -> full box width = 2.5 * maxR.
    const boxSize = Math.ceil(maxR * 2.5);
    for (const el of [primary, secondary, trail]) {
      el.style.width = `${boxSize}px`;
      el.style.height = `${boxSize}px`;
    }

    // Exact match to ::view-transition-new(root) wavy polygon reveal.
    const anims: Animation[] = [
      primary.animate(
        [
          { transform: "translate(-50%, -50%) scale(0) rotate(0deg)" },
          { transform: "translate(-50%, -50%) scale(1) rotate(4.6deg)" },
        ],
        {
          duration: THEME_WAVE_DURATION_MS,
          easing: THEME_WAVE_EASING,
          fill: "forwards",
        },
      ),
      primary.animate(
        [
          { opacity: 0.95, offset: 0 },
          { opacity: 0.9, offset: 0.72 },
          { opacity: 0, offset: 1 },
        ],
        { duration: THEME_WAVE_DURATION_MS, easing: "linear", fill: "forwards" },
      ),
      // Counter-drifting secondary crest for liquid ripple depth.
      secondary.animate(
        [
          { transform: "translate(-50%, -50%) scale(0) rotate(-6deg)" },
          { transform: "translate(-50%, -50%) scale(1.01) rotate(10deg)" },
        ],
        {
          duration: THEME_WAVE_DURATION_MS,
          easing: THEME_WAVE_EASING,
          fill: "forwards",
        },
      ),
      secondary.animate(
        [
          { opacity: 0.55, offset: 0 },
          { opacity: 0.45, offset: 0.65 },
          { opacity: 0, offset: 1 },
        ],
        { duration: THEME_WAVE_DURATION_MS, easing: "linear", fill: "forwards" },
      ),
      // Soft trailing outer ripple halo.
      trail.animate(
        [
          { transform: "translate(-50%, -50%) scale(0) rotate(8deg)" },
          { transform: "translate(-50%, -50%) scale(1.03) rotate(-5deg)" },
        ],
        {
          duration: THEME_WAVE_DURATION_MS,
          easing: THEME_WAVE_EASING,
          fill: "forwards",
        },
      ),
      trail.animate(
        [
          { opacity: 0.38, offset: 0 },
          { opacity: 0.28, offset: 0.58 },
          { opacity: 0, offset: 1 },
        ],
        { duration: THEME_WAVE_DURATION_MS, easing: "linear", fill: "forwards" },
      ),
    ];

    const timer = window.setTimeout(() => {
      onComplete(transition.token);
    }, THEME_WAVE_DURATION_MS + 40);

    return () => {
      for (const a of anims) a.cancel();
      window.clearTimeout(timer);
    };
  }, [onComplete, transition.token]);

  const toAccent = transition.toTheme.colors.accent;
  const toSecondary = transition.toTheme.colors.secondary;
  const commonStyle = {
    position: "absolute" as const,
    left: `${THEME_WAVE_ORIGIN_X_PCT}%`,
    top: `${THEME_WAVE_ORIGIN_Y_PCT}%`,
    pointerEvents: "none" as const,
    willChange: "transform, opacity",
    transform: "translate(-50%, -50%) scale(0)",
    overflow: "visible",
  };

  return (
    <div
      className="theme-transition-overlay"
      data-animation="gpu-wavy-splash"
      data-to-theme={transition.toTheme.id}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
        overflow: "hidden",
        contain: "strict",
        background: "transparent",
      }}
    >
      {/* Outer soft watercolor band & ripple grain */}
      <svg ref={trailRef} viewBox="-125 -125 250 250" style={commonStyle}>
        <defs>
          <pattern
            id={`wave-grain-${gradId}`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(24)"
          >
            <circle cx="2" cy="2" r="0.9" fill={toAccent} fillOpacity="0.42" />
            <circle cx="6" cy="5.5" r="0.65" fill={toSecondary} fillOpacity="0.34" />
            <line x1="0" y1="7" x2="8" y2="7" stroke={toSecondary} strokeWidth="0.4" strokeOpacity="0.2" />
          </pattern>
        </defs>
        <path
          d={paths.outer}
          fill="none"
          stroke={`url(#wave-grain-${gradId})`}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d={paths.outer}
          fill="none"
          stroke={toSecondary}
          strokeWidth="2.8"
          strokeOpacity="0.4"
          strokeDasharray="18 7 3 7"
          strokeLinecap="round"
        />
      </svg>

      {/* Secondary inner counter-wave with organic stipple & brushstroke dashes */}
      <svg ref={secondaryRef} viewBox="-125 -125 250 250" style={commonStyle}>
        <path
          d={paths.inner}
          fill="none"
          stroke={toSecondary}
          strokeWidth="2.2"
          strokeOpacity="0.72"
          strokeDasharray="14 6 2 6"
          strokeLinecap="round"
        />
        <path
          d={paths.innerFine}
          fill="none"
          stroke={toAccent}
          strokeWidth="1.2"
          strokeOpacity="0.48"
          strokeDasharray="1.5 7"
          strokeLinecap="round"
        />
      </svg>

      {/* Primary textured wavy crest locked directly to the View Transition edge */}
      <svg ref={primaryRef} viewBox="-125 -125 250 250" style={commonStyle}>
        <defs>
          <linearGradient id={`wave-grad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={toAccent} stopOpacity="1" />
            <stop offset="52%" stopColor={toSecondary} stopOpacity="0.94" />
            <stop offset="100%" stopColor={toAccent} stopOpacity="0.88" />
          </linearGradient>
        </defs>
        {/* Soft feathered pigment wash behind crest */}
        <path
          d={paths.main}
          fill="none"
          stroke={toAccent}
          strokeWidth="7.5"
          strokeOpacity="0.16"
        />
        {/* Textured foam / droplet scatter along crest */}
        <path
          d={paths.foam}
          fill="none"
          stroke={toSecondary}
          strokeWidth="2"
          strokeOpacity="0.58"
          strokeDasharray="2 9 6 11"
          strokeLinecap="round"
        />
        {/* Crisp primary gradient ribbon */}
        <path
          d={paths.main}
          fill="none"
          stroke={`url(#wave-grad-${gradId})`}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
