'use client';

import { useEffect, useState } from 'react';

export default function AppSplashVideo() {
  const [isApp, setIsApp] = useState(false);
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const cap = (window as any).Capacitor;
    const runningInApp = Boolean(cap && cap.isNativePlatform && cap.isNativePlatform());

    if (!runningInApp || sessionStorage.getItem('studentos_app_splash_played')) {
      setVisible(false);
      return;
    }

    setIsApp(true);
    const fallback = setTimeout(() => handleFinish(), 5000);
    return () => clearTimeout(fallback);
  }, []);

  const handleFinish = () => {
    sessionStorage.setItem('studentos_app_splash_played', 'true');
    setFading(true);
    setTimeout(() => setVisible(false), 400);
  };

  if (!isApp || !visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#09090B] transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <video
        src="/splash.mp4"
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={handleFinish}
        onError={handleFinish}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
