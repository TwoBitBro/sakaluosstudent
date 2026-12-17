"use client";

import type { CSSProperties } from "react";
import AnimatedRays from "@/components/AnimatedRays";

type ThemeTransitionEffectsProps = {
  previousColor: string;
  backgroundColor: string;
  primaryColor: string;
  secondaryColor: string;
};

const fragments = ["northwest", "northeast", "southwest", "southeast"] as const;

export default function ThemeTransitionEffects({
  previousColor,
  backgroundColor,
  primaryColor,
  secondaryColor,
}: ThemeTransitionEffectsProps) {
  const style = {
    "--transition-from": previousColor,
    "--transition-to": backgroundColor,
    "--ray-primary": primaryColor,
    "--ray-secondary": secondaryColor,
  } as CSSProperties;

  return (
    <div className="theme-transition-effects" aria-hidden="true" style={style}>
      <span className="theme-transition-dissolve" />
      <AnimatedRays
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
      />
      <span className="theme-transition-fragment-layer">
        {fragments.map((fragment) => (
          <span className={`theme-transition-fragment theme-transition-fragment-${fragment}`} key={fragment} />
        ))}
      </span>
    </div>
  );
}
