"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import {
  createThemeTransitionConfig,
  type ThemeParticleEffect,
  type ThemeTransitionFrame,
  type ThemeTransitionRequest,
} from "@/lib/theme-transitions";
import ThemeCinematicScene from "@/components/ThemeCinematicScene";

function getParticleShapes(effect: ThemeParticleEffect) {
  switch (effect) {
    case "petals":
      return (
        <>
          <ellipse className="theme-particle major" cx="18" cy="24" rx="2.2" ry="4.3" transform="rotate(-32 18 24)" />
          <ellipse className="theme-particle minor" cx="69" cy="16" rx="1.8" ry="3.6" transform="rotate(24 69 16)" />
          <ellipse className="theme-particle major" cx="83" cy="62" rx="2.1" ry="4" transform="rotate(-48 83 62)" />
          <ellipse className="theme-particle minor" cx="38" cy="78" rx="1.6" ry="3.2" transform="rotate(31 38 78)" />
        </>
      );
    case "leaves":
      return (
        <>
          <path className="theme-particle major" d="M17 29c7-8 12-7 14-7-1 8-5 14-14 15-2-2-2-5 0-8Z" />
          <path className="theme-particle minor" d="M72 18c6-7 11-7 13-7-1 7-5 12-13 13-2-2-2-4 0-6Z" />
          <path className="theme-particle major" d="M78 69c6-7 11-7 13-7-1 7-5 12-13 13-2-2-2-4 0-6Z" />
          <path className="theme-particle minor" d="M32 80c5-6 10-6 12-6-1 6-4 10-11 11-2-1-2-3-1-5Z" />
        </>
      );
    case "snow":
      return (
        <>
          <circle className="theme-particle major" cx="14" cy="24" r="1.4" />
          <circle className="theme-particle minor" cx="36" cy="62" r="1" />
          <circle className="theme-particle major" cx="61" cy="18" r="1.7" />
          <circle className="theme-particle minor" cx="82" cy="48" r="1.1" />
          <circle className="theme-particle major" cx="74" cy="82" r="1.5" />
        </>
      );
    case "stars":
      return (
        <>
          <path className="theme-particle major" d="m18 18 1.5 4.5L24 24l-4.5 1.5L18 30l-1.5-4.5L12 24l4.5-1.5L18 18Z" />
          <path className="theme-particle minor" d="m70 24 1 3L74 28l-3 1-1 3-1-3-3-1 3-1 1-3Z" />
          <path className="theme-particle major" d="m82 70 1.4 4.2 4.2 1.4-4.2 1.4-1.4 4.2-1.4-4.2-4.2-1.4 4.2-1.4 1.4-4.2Z" />
          <circle className="theme-particle minor" cx="40" cy="78" r="1.2" />
        </>
      );
    case "burst":
      return (
        <>
          <path className="theme-particle major" d="m18 17 2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z" />
          <path className="theme-particle minor" d="m73 15 1.4 5 5 1.5-5 1.4-1.4 5-1.5-5-5-1.4 5-1.5 1.5-5Z" />
          <path className="theme-particle major" d="m80 68 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z" />
          <circle className="theme-particle minor" cx="35" cy="78" r="2" />
        </>
      );
    case "hearts":
      return (
        <>
          <path className="theme-particle major" d="M18 29c-8-5-2-14 4-8 6-6 12 3 4 8l-4 4-4-4Z" />
          <path className="theme-particle minor" d="M72 21c-6-4-2-10 3-6 4-4 9 2 3 6l-3 3-3-3Z" />
          <path className="theme-particle major" d="M80 71c-7-5-2-12 3-7 5-5 10 2 3 7l-3 3-3-3Z" />
        </>
      );
  }
}

function resolveFrames(
  keyframes: readonly ThemeTransitionFrame[],
  x: number,
  y: number,
): Keyframe[] {
  return keyframes.map((frame) => ({
    ...frame,
    ...(typeof frame.clipPath === "string"
      ? { clipPath: frame.clipPath.replace(/\$x/g, `${x}%`).replace(/\$y/g, `${y}%`) }
      : {}),
  }));
}

export default function ThemeTransitionOverlay({
  transition,
  onComplete,
  onSkip,
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
  onSkip: (token: number) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const config = useMemo(
    () => createThemeTransitionConfig(transition.toTheme),
    [transition.toTheme],
  );

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onComplete(transition.token);
      return;
    }

    if (typeof layer.animate !== "function") {
      onComplete(transition.token);
      return;
    }

    const mobile = window.matchMedia("(max-width: 720px), (pointer: coarse)").matches;
    const { innerWidth, innerHeight } = window;
    const origin = config.pointerOrigin && transition.origin
      ? transition.origin
      : { x: innerWidth / 2, y: innerHeight / 2 };
    const x = Math.max(0, Math.min(100, (origin.x / innerWidth) * 100));
    const y = Math.max(0, Math.min(100, (origin.y / innerHeight) * 100));
    const keyframes = mobile ? config.mobileFrames : config.frames;
    const animation = layer.animate(resolveFrames(keyframes, x, y), {
      duration: config.durationMs,
      easing: config.easing,
      fill: "forwards",
    });

    animation.onfinish = () => onComplete(transition.token);
    return () => {
      animation.onfinish = null;
      animation.cancel();
    };
  }, [config, onComplete, transition.origin, transition.token]);

  const maskId = `theme-transition-mask-${transition.token}`;
  const gradientId = `theme-transition-gradient-${transition.token}`;
  const particleCount = config.particleCount;
  const variant = transition.token % 2 === 0 ? "flame" : "water";
  const firstFrame = config.frames[0];
  const initialClipPath = typeof firstFrame.clipPath === "string"
    ? firstFrame.clipPath.replace(/\$x/g, "50%").replace(/\$y/g, "50%")
    : "inset(0)";
  const sceneStyle = {
    "--scene-duration": `${config.durationMs}ms`,
    "--scene-primary": config.primaryColor,
    "--scene-secondary": config.secondaryColor,
    "--scene-background": transition.toTheme.colors.background,
    "--scene-surface": transition.toTheme.colors.surface,
    "--scene-text": transition.toTheme.colors.text,
  } as CSSProperties;

  return (
    <div
      ref={layerRef}
      className="theme-transition-overlay"
      data-animation={config.animationType}
      data-scene={config.sceneId}
      data-mode={transition.mode}
      data-style={config.transitionStyle}
      data-mobile-variant={config.mobileAnimationVariant}
      data-layers={config.layers.join(" ")}
      role="group"
      aria-label={`${transition.mode === "preview" ? "Previewing" : "Switching to"} ${transition.toTheme.name}`}
      style={{
        clipPath: initialClipPath,
        background: `linear-gradient(135deg, ${transition.fromTheme.colors.background}, ${transition.fromTheme.colors.surface})`,
        ...sceneStyle,
      }}
    >
      <ThemeCinematicScene themeId={config.sceneId} variant={variant} />
      <span
        className="theme-transition-glow"
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse at 50% 50%, ${config.primaryColor} 0%, ${config.secondaryColor} 34%, transparent 76%)`,
        }}
      />
      {config.particleEffect && (
        <svg className="theme-transition-particles" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {getParticleShapes(config.particleEffect)}
          {Array.from({ length: particleCount }, (_, index) => {
            const x = (index * 37 + 13) % 100;
            const y = (index * 53 + 19) % 100;
            const radius = index % 4 === 0 ? 1.4 : 0.8;
            return (
              <circle
                key={`${config.themeId}-${index}`}
                className={`theme-particle generated-particle ${index % 3 === 0 ? "major" : "minor"} ${index >= config.mobileParticleCount ? "mobile-particle-hidden" : ""}`}
                cx={x}
                cy={y}
                r={radius}
                style={{ animationDelay: `${(index % 8) * -0.07}s` }}
              />
            );
          })}
        </svg>
      )}
      {config.transitionStyle === "peel" && (
        <svg className="theme-transition-peel" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor={config.primaryColor} stopOpacity=".4" />
              <stop offset="1" stopColor={config.secondaryColor} stopOpacity=".16" />
            </linearGradient>
            <mask id={maskId} x="0" y="0" width="100" height="100" maskUnits="userSpaceOnUse">
              <rect width="100" height="100" fill="white" />
              <path d="M76 0H100V30L90 24 84 15Z" fill="black" />
            </mask>
          </defs>
          <rect width="100" height="100" fill={`url(#${gradientId})`} mask={`url(#${maskId})`} />
          <path d="M76 0 84 15 90 24 100 30" fill="none" stroke={config.secondaryColor} strokeOpacity=".7" strokeWidth=".35" />
        </svg>
      )}
      <button
        type="button"
        className="theme-transition-skip"
        aria-label={`Skip animation and show ${transition.toTheme.name}`}
        onClick={() => onSkip(transition.token)}
      >
        Skip
      </button>
    </div>
  );
}
