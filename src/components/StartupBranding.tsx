"use client";

import { useEffect, useRef, useState } from "react";

export default function StartupBranding() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(true);
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let hideTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let finished = false;

    const updateMotionPreference = () => {
      setReducedMotion(motionPreference.matches);
      if (motionPreference.matches) videoRef.current?.pause();
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      setReady(true);
      hideTimer = window.setTimeout(
        () => setMounted(false),
        motionPreference.matches ? 0 : 220,
      );
    };

    updateMotionPreference();
    motionPreference.addEventListener("change", updateMotionPreference);
    window.addEventListener("student-os:ready", finish, { once: true });

    if (document.documentElement.dataset.studentOsReady === "true") {
      finish();
    } else {
      fallbackTimer = window.setTimeout(finish, 5000);
    }

    return () => {
      motionPreference.removeEventListener("change", updateMotionPreference);
      window.removeEventListener("student-os:ready", finish);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      className={`startup-branding${ready ? " is-ready" : ""}`}
      aria-hidden="true"
    >
      <video
        ref={videoRef}
        className="startup-branding__video"
        src="/branding/splash.mp4"
        poster="/branding/splash-poster.png"
        autoPlay={!reducedMotion}
        loop={!reducedMotion}
        muted
        playsInline
        preload={reducedMotion ? "none" : "auto"}
      />
    </div>
  );
}
