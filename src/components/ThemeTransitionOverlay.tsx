"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import {
  createThemeTransitionConfig,
  type ThemeTransitionRequest,
} from "@/lib/theme-transitions";
import ThemeTransitionEffects from "@/components/ThemeTransitionEffects";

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
    ? firstFrame.clipPath
    : "inset(0)";
  const transitionStyle = {
    "--scene-duration": `${config.durationMs}ms`,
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
    const keyframes = mobile ? config.mobileFrames : config.frames;
    const animation = layer.animate([...keyframes], {
      duration: config.durationMs,
      easing: config.easing,
      fill: "forwards",
    });

    animation.onfinish = () => onComplete(transition.token);
    return () => {
      animation.onfinish = null;
      animation.cancel();
    };
  }, [config, onComplete, transition.token]);

  return (
    <div
      ref={layerRef}
      className="theme-transition-overlay"
      data-animation={config.animationType}
      data-from-theme={transition.fromTheme.id}
      data-to-theme={transition.toTheme.id}
      data-mobile-variant={config.mobileAnimationVariant}
      aria-hidden="true"
      style={{
        clipPath: initialClipPath,
        background: `linear-gradient(135deg, ${transition.fromTheme.colors.background}, ${transition.fromTheme.colors.surface})`,
        ...transitionStyle,
      }}
    >
      <ThemeTransitionEffects
        previousColor={transition.fromTheme.colors.surface}
        backgroundColor={transition.toTheme.colors.background}
        primaryColor={config.primaryColor}
        secondaryColor={config.secondaryColor}
      />
    </div>
  );
}
