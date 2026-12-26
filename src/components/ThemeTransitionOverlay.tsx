"use client";

import { useEffect, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";

/**
 * Zero-jank, GPU-composited theme wave that rides the exact same origin
 * (86%, 6%), final radius (165% of CSS circle reference length), duration
 * (1900ms), and cubic-bezier(0.38, 0.02, 0.24, 1) curve as the native
 * View Transition clip-path.
 *
 * Uses a single DOM circle animated exclusively via compositor-only
 * `transform: scale()` and `opacity` (no SVG feTurbulence / feDisplacementMap,
 * no requestAnimationFrame loop) so it stays silky smooth on phones.
 */
const TRANSITION_DURATION_MS = 1900;
const TRANSITION_EASING = "cubic-bezier(0.38, 0.02, 0.24, 1)";
const ORIGIN_X_PCT = 86;
const ORIGIN_Y_PCT = 6;
const FINAL_RADIUS_PCT = 165;

export default function ThemeTransitionOverlay({
  transition,
  onComplete,
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
}) {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onComplete(transition.token);
      return;
    }

    const ring = ringRef.current;
    if (!ring) {
      onComplete(transition.token);
      return;
    }

    // Match CSS `circle(165% at 86% 6%)` reference radius exactly:
    // L = sqrt(vw^2 + vh^2) / sqrt(2)
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const refLength = Math.hypot(vw, vh) / Math.SQRT2;
    const diameter = Math.ceil((FINAL_RADIUS_PCT / 100) * refLength * 2);

    ring.style.width = `${diameter}px`;
    ring.style.height = `${diameter}px`;

    const scaleAnim = ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(0)" },
        { transform: "translate(-50%, -50%) scale(1)" },
      ],
      {
        duration: TRANSITION_DURATION_MS,
        easing: TRANSITION_EASING,
        fill: "forwards",
      },
    );

    const fadeAnim = ring.animate(
      [
        { opacity: 0.9, offset: 0 },
        { opacity: 0.85, offset: 0.76 },
        { opacity: 0, offset: 1 },
      ],
      {
        duration: TRANSITION_DURATION_MS,
        easing: "linear",
        fill: "forwards",
      },
    );

    const timer = window.setTimeout(() => {
      onComplete(transition.token);
    }, TRANSITION_DURATION_MS + 40);

    return () => {
      scaleAnim.cancel();
      fadeAnim.cancel();
      window.clearTimeout(timer);
    };
  }, [onComplete, transition.token]);

  const toAccent = transition.toTheme.colors.accent;
  const toSecondary = transition.toTheme.colors.secondary;

  return (
    <div
      className="theme-transition-overlay"
      data-animation="gpu-calm-wave"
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
      <div
        ref={ringRef}
        className="theme-transition-wave-ring"
        style={{
          position: "absolute",
          left: `${ORIGIN_X_PCT}%`,
          top: `${ORIGIN_Y_PCT}%`,
          borderRadius: "50%",
          pointerEvents: "none",
          willChange: "transform, opacity",
          transform: "translate(-50%, -50%) scale(0)",
          background: "transparent",
          boxShadow: [
            `inset 0 0 0 2px ${toAccent}`,
            `inset 0 0 24px 2px color-mix(in srgb, ${toSecondary} 28%, transparent)`,
            `0 0 18px 2px color-mix(in srgb, ${toAccent} 32%, transparent)`,
          ].join(", "),
        }}
      />
    </div>
  );
}
