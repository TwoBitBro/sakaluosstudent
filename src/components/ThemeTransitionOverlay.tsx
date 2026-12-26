"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";

/**
 * Translucent ink-bleed rim that rides along the real View Transition reveal edge.
 * Never paints a solid blank white/opaque sheet over the UI — both the real old
 * theme and real new theme remain visible throughout the transition.
 */
export default function ThemeTransitionOverlay({
  transition,
  onComplete,
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
}) {
  const filterId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rimRef = useRef<SVGCircleElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const seed = useMemo(() => {
    const id = transition.toTheme.id;
    let hash = 11;
    for (let i = 0; i < id.length; i += 1) {
      hash = (hash * 31 + id.charCodeAt(i)) % 997;
    }
    return hash;
  }, [transition.toTheme.id]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onComplete(transition.token);
      return;
    }

    const rim = rimRef.current;
    const glow = glowRef.current;
    const overlay = overlayRef.current;
    if (!rim || !glow || !overlay) {
      onComplete(transition.token);
      return;
    }

    const duration = 1350;
    const start = performance.now();
    let rafId = 0;
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 2.4);

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const r = easeOut(t) * 155;
      rim.setAttribute("r", r.toFixed(2));
      glow.setAttribute("r", Math.max(0, r - 0.8).toFixed(2));

      if (t > 0.72) {
        const fade = 1 - (t - 0.72) / 0.28;
        overlay.style.opacity = Math.max(0, fade).toFixed(3);
      } else {
        overlay.style.opacity = "0.95";
      }

      if (t < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        onComplete(transition.token);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [onComplete, transition.token]);

  const toAccent = transition.toTheme.colors.accent;
  const toSecondary = transition.toTheme.colors.secondary;
  const filterUrl = `url(#ink-rim-disp-${filterId})`;

  return (
    <div
      ref={overlayRef}
      className="theme-transition-overlay"
      data-animation="ink-rim"
      data-to-theme={transition.toTheme.id}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
        overflow: "hidden",
        background: "transparent",
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        style={{ display: "block", width: "100%", height: "100%" }}
      >
        <defs>
          <filter id={`ink-rim-disp-${filterId}`} x="-25%" y="-25%" width="150%" height="150%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.032 0.05"
              numOctaves="4"
              seed={seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="16"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <linearGradient id={`ink-rim-grad-${filterId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={toAccent} stopOpacity="0.95" />
            <stop offset="100%" stopColor={toSecondary} stopOpacity="0.7" />
          </linearGradient>
        </defs>

        <circle
          ref={glowRef}
          cx="86"
          cy="12"
          r="0"
          fill="none"
          stroke={toAccent}
          strokeOpacity="0.22"
          strokeWidth="6.5"
          filter={filterUrl}
        />
        <circle
          ref={rimRef}
          cx="86"
          cy="12"
          r="0"
          fill="none"
          stroke={`url(#ink-rim-grad-${filterId})`}
          strokeWidth="1.9"
          filter={filterUrl}
        />
      </svg>
    </div>
  );
}
