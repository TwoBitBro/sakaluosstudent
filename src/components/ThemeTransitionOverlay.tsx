"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";

/**
 * Calm, synchronized glowing ink wave that rides the exact same origin (86%, 6%),
 * radius (0 → 165%), duration (1900ms), and cubic-bezier(0.38, 0.02, 0.24, 1)
 * curve as the real View Transition clip-path so the wave and theme change move
 * together as one silky fluid reveal.
 */
function cubicBezierY(xTarget: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const sampleX = (t: number) =>
    3 * (1 - t) * (1 - t) * t * p1x + 3 * (1 - t) * t * t * p2x + t * t * t;
  const sampleY = (t: number) =>
    3 * (1 - t) * (1 - t) * t * p1y + 3 * (1 - t) * t * t * p2y + t * t * t;
  const sampleDX = (t: number) =>
    3 * (1 - t) * (1 - t) * p1x + 6 * (1 - t) * t * (p2x - p1x) + 3 * t * t * (1 - p2x);

  let t = xTarget;
  for (let i = 0; i < 6; i += 1) {
    const err = sampleX(t) - xTarget;
    const dx = sampleDX(t);
    if (Math.abs(err) < 1e-4 || Math.abs(dx) < 1e-5) break;
    t = Math.max(0, Math.min(1, t - err / dx));
  }
  return sampleY(t);
}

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

    const duration = 1900;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // EXACT same easing as StudentOS.tsx ::view-transition-new(root) clipPath
      const eased = cubicBezierY(t, 0.38, 0.02, 0.24, 1);
      const r = eased * 165;
      rim.setAttribute("r", r.toFixed(2));
      glow.setAttribute("r", Math.max(0, r - 0.5).toFixed(2));

      if (t > 0.78) {
        const fade = 1 - (t - 0.78) / 0.22;
        overlay.style.opacity = Math.max(0, fade).toFixed(3);
      } else {
        overlay.style.opacity = "0.92";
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
      data-animation="calm-wave"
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
          <filter id={`ink-rim-disp-${filterId}`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.025 0.04"
              numOctaves="3"
              seed={seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="6.5"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <linearGradient id={`ink-rim-grad-${filterId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={toAccent} stopOpacity="0.9" />
            <stop offset="100%" stopColor={toSecondary} stopOpacity="0.6" />
          </linearGradient>
        </defs>

        <circle
          ref={glowRef}
          cx="86"
          cy="6"
          r="0"
          fill="none"
          stroke={toAccent}
          strokeOpacity="0.18"
          strokeWidth="5.5"
          filter={filterUrl}
        />
        <circle
          ref={rimRef}
          cx="86"
          cy="6"
          r="0"
          fill="none"
          stroke={`url(#ink-rim-grad-${filterId})`}
          strokeWidth="1.6"
          filter={filterUrl}
        />
      </svg>
    </div>
  );
}
