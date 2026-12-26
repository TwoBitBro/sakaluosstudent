"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";

export default function ThemeTransitionOverlay({
  transition,
  onComplete,
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
}) {
  const filterId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskCircleRef = useRef<SVGCircleElement>(null);
  const edgeCircleRef = useRef<SVGCircleElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const seed = useMemo(() => {
    const id = transition.toTheme.id;
    let hash = 7;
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

    const maskCircle = maskCircleRef.current;
    const edgeCircle = edgeCircleRef.current;
    const overlay = overlayRef.current;
    if (!maskCircle || !edgeCircle || !overlay) {
      onComplete(transition.token);
      return;
    }

    const duration = 1850;
    const start = performance.now();
    let rafId = 0;

    // Smooth, unhurried curve so the liquid ink splash unfolds visibly across the screen
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 2.3);

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = easeOut(t);
      // Expand organic ink drop radius from 0% → 160% of viewport diagonal
      const r = eased * 160;
      maskCircle.setAttribute("r", r.toFixed(2));
      edgeCircle.setAttribute("r", (r + 1.6).toFixed(2));

      // Hold the rich ink edge clearly, then gently fade at the very end
      if (t > 0.78) {
        const fade = 1 - (t - 0.78) / 0.22;
        overlay.style.opacity = Math.max(0, fade).toFixed(3);
      } else {
        overlay.style.opacity = "1";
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

  const fromBg = transition.fromTheme.colors.background;
  const fromSurface = transition.fromTheme.colors.surface;
  const toAccent = transition.toTheme.colors.accent;
  const toSecondary = transition.toTheme.colors.secondary;
  const filterUrl = `url(#ink-disp-${filterId})`;
  const maskUrl = `url(#ink-mask-${filterId})`;

  return (
    <div
      ref={overlayRef}
      className="theme-transition-overlay"
      data-animation="ink-bleed"
      data-from-theme={transition.fromTheme.id}
      data-to-theme={transition.toTheme.id}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        pointerEvents: "none",
        overflow: "hidden",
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
          {/* Organic fractal turbulence creates the liquid ink-bleed edge from the video */}
          <filter id={`ink-disp-${filterId}`} x="-25%" y="-25%" width="150%" height="150%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.035 0.055"
              numOctaves="4"
              seed={seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="18"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          <linearGradient id={`ink-prev-${filterId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fromBg} />
            <stop offset="100%" stopColor={fromSurface} />
          </linearGradient>

          <linearGradient id={`ink-ring-${filterId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={toAccent} stopOpacity="0.92" />
            <stop offset="100%" stopColor={toSecondary} stopOpacity="0.72" />
          </linearGradient>

          {/* Mask: white keeps old theme, black ink splash cuts open the new theme */}
          <mask id={`ink-mask-${filterId}`}>
            <rect x="-10" y="-10" width="120" height="120" fill="white" />
            <circle
              ref={maskCircleRef}
              cx="84"
              cy="14"
              r="0"
              fill="black"
              filter={filterUrl}
            />
          </mask>
        </defs>

        {/* Tinted ink-bleed halo rim matching the incoming theme's own palette */}
        <circle
          ref={edgeCircleRef}
          cx="84"
          cy="14"
          r="0"
          fill="none"
          stroke={`url(#ink-ring-${filterId})`}
          strokeWidth="3.6"
          filter={filterUrl}
        />

        {/* Outgoing theme layer eroded organically by the ink splash */}
        <rect
          x="-5"
          y="-5"
          width="110"
          height="110"
          fill={`url(#ink-prev-${filterId})`}
          mask={maskUrl}
        />
      </svg>
    </div>
  );
}
