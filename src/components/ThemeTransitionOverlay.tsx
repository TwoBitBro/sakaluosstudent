"use client";

import { useEffect, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";

/**
 * Ultra-lightweight 60fps theme wave ring.
 *
 * Uses ONE tiny CSS-only circle animated strictly on the GPU compositor
 * (`transform: scale()` + `opacity`) — zero SVG `<pattern>`, zero multi-layer
 * 3000px textures, zero filters, zero JS animation loops — so theme switching
 * feels instant and buttery smooth on Android phones and WebView.
 */
const TRANSITION_DURATION_MS = 950;
const TRANSITION_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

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

    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const refLength = Math.hypot(vw, vh) / Math.SQRT2;
    const diameter = Math.min(Math.ceil(1.6 * refLength * 2), 2600);

    ring.style.width = `${diameter}px`;
    ring.style.height = `${diameter}px`;

    const scaleAnim = ring.animate(
      [
        { transform: "translate3d(-50%, -50%, 0) scale(0)" },
        { transform: "translate3d(-50%, -50%, 0) scale(1)" },
      ],
      {
        duration: TRANSITION_DURATION_MS,
        easing: TRANSITION_EASING,
        fill: "forwards",
      },
    );

    const fadeAnim = ring.animate(
      [
        { opacity: 0.85, offset: 0 },
        { opacity: 0.65, offset: 0.68 },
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
    }, TRANSITION_DURATION_MS + 30);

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
      data-animation="fast-gpu-wave"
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
        style={{
          position: "absolute",
          left: "86%",
          top: "6%",
          borderRadius: "50%",
          pointerEvents: "none",
          willChange: "transform, opacity",
          transform: "translate3d(-50%, -50%, 0) scale(0)",
          border: `3px solid ${toAccent}`,
          outline: `6px solid color-mix(in srgb, ${toSecondary} 24%, transparent)`,
          outlineOffset: "-12px",
        }}
      />
    </div>
  );
}
