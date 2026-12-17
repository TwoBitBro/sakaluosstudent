"use client";

import type { CSSProperties, ReactNode } from "react";

type AnimatedRaysProps = {
  primaryColor: string;
  secondaryColor: string;
  className?: string;
  children?: ReactNode;
};

export default function AnimatedRays({
  primaryColor,
  secondaryColor,
  className = "",
  children,
}: AnimatedRaysProps) {
  const style = {
    "--ray-primary": primaryColor,
    "--ray-secondary": secondaryColor,
  } as CSSProperties;

  return (
    <section className={`animated-rays ${className}`} style={style}>
      <div className="animated-rays__background" aria-hidden="true">
        <div className="animated-rays__overlay" />
      </div>
      {children && <div className="animated-rays__content">{children}</div>}
    </section>
  );
}
