"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import {
  createThemeTransitionConfig,
  type ThemeTransitionFrame,
  type ThemeTransitionRequest,
} from "@/lib/theme-transitions";
import ThemeCinematicScene from "@/components/ThemeCinematicScene";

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
}: {
  transition: ThemeTransitionRequest;
  onComplete: (token: number) => void;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const config = useMemo(
    () => createThemeTransitionConfig(transition.toTheme),
    [transition.toTheme],
  );
  const firstFrame = config.frames[0];
  const initialClipPath = typeof firstFrame.clipPath === "string"
    ? firstFrame.clipPath.replace(/\$x/g, "50%").replace(/\$y/g, "50%")
    : "inset(0)";
  const sceneStyle = {
    "--scene-duration": `${config.durationMs}ms`,
    "--scene-from-background": transition.fromTheme.colors.background,
    "--scene-from-surface": transition.fromTheme.colors.surface,
    "--scene-primary": config.primaryColor,
    "--scene-secondary": config.secondaryColor,
    "--scene-background": transition.toTheme.colors.background,
    "--scene-surface": transition.toTheme.colors.surface,
    "--scene-text": transition.toTheme.colors.text,
  } as CSSProperties;

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
      || typeof layer.animate !== "function"
    ) {
      onComplete(transition.token);
      return;
    }

    const mobile = window.matchMedia("(max-width: 720px), (pointer: coarse)").matches;
    const origin = config.pointerOrigin && transition.origin
      ? transition.origin
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const x = Math.max(0, Math.min(100, (origin.x / window.innerWidth) * 100));
    const y = Math.max(0, Math.min(100, (origin.y / window.innerHeight) * 100));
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

  return (
    <div
      ref={layerRef}
      className="theme-transition-overlay"
      data-animation={config.animationType}
      data-scene={config.sceneId}
      data-from-theme={transition.fromTheme.id}
      data-mobile-variant={config.mobileAnimationVariant}
      aria-hidden="true"
      style={{
        clipPath: initialClipPath,
        background: `linear-gradient(135deg, ${transition.fromTheme.colors.background}, ${transition.fromTheme.colors.surface})`,
        ...sceneStyle,
      }}
    >
      <ThemeCinematicScene themeId={config.sceneId} />
    </div>
  );
}
