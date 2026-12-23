"use client";

import { useEffect, useRef } from "react";

/**
 * Lightweight, theme-aware ambient particle field powered by Three.js.
 * Only mounts on desktop viewports (>= 781px) when reduced-motion is off,
 * keeping Android APK battery and frame pacing fast.
 */
export default function AmbientMotionBg() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === "undefined") return;
    if (window.innerWidth < 781) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let rafId = 0;
    let cleanup: (() => void) | null = null;

    void import("three").then((THREE) => {
      if (disposed || !container) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
      camera.position.z = 24;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      } catch {
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      container.appendChild(renderer.domElement);

      const count = 42;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 44;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 26;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const material = new THREE.PointsMaterial({
        color: 0x0f766e,
        size: 0.42,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });

      const points = new THREE.Points(geometry, material);
      scene.add(points);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      let t = 0;
      const tick = () => {
        if (disposed) return;
        if (!document.hidden) {
          t += 0.0022;
          points.rotation.y = Math.sin(t) * 0.14;
          points.rotation.x = Math.cos(t * 0.8) * 0.06;
          renderer.render(scene, camera);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      tick();

      cleanup = () => {
        window.removeEventListener("resize", onResize);
        window.cancelAnimationFrame(rafId);
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      cleanup?.();
    };
  }, []);

  return <div ref={mountRef} className="ambient-three-bg" aria-hidden="true" />;
}
