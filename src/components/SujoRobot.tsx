"use client";

import { useEffect, useRef, useState } from "react";
import { tapHaptic } from "@/lib/haptics";

const POSITION_KEY = "student-os-sujo-pos";
const EDGE_MARGIN = 12;
const DRAG_THRESHOLD_PX = 6;

function getRobotSize(): number {
  if (typeof window === "undefined") return 56;
  return window.innerWidth <= 600 ? 52 : 58;
}

type Position = { x: number; y: number };

function clampPosition(pos: Position): Position {
  if (typeof window === "undefined") return pos;
  const size = getRobotSize();
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - size - EDGE_MARGIN);
  const bottomSafe = window.innerWidth <= 780 ? 86 : 26;
  const maxY = Math.max(120, window.innerHeight - size - bottomSafe);
  return {
    x: Math.min(maxX, Math.max(EDGE_MARGIN, pos.x)),
    y: Math.min(maxY, Math.max(120, pos.y)),
  };
}

export default function SujoRobot({
  isOpen,
  onOpen,
}: {
  isOpen: boolean;
  onOpen: () => void;
}) {
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });
  const [mounted, setMounted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const pointerStartRef = useRef<{ px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null);

  useEffect(() => {
    const fallback = (): Position => {
      const size = getRobotSize();
      return {
        x: window.innerWidth - size - EDGE_MARGIN,
        y: window.innerHeight - size - (window.innerWidth <= 780 ? 86 : 24),
      };
    };
    let initial = fallback();
    try {
      const saved = localStorage.getItem(POSITION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Position>;
        const size = getRobotSize();
        const px = parsed.x;
        const py = parsed.y;
        const nearRightEdge = typeof px === "number" && px >= window.innerWidth - size - 48;
        const nearLeftEdge = typeof px === "number" && px <= 48;
        if (
          typeof px === "number" &&
          typeof py === "number" &&
          (nearRightEdge || nearLeftEdge) &&
          py >= window.innerHeight * 0.55
        ) {
          initial = clampPosition({ x: px, y: py });
        } else {
          localStorage.removeItem(POSITION_KEY);
        }
      }
    } catch {
      initial = fallback();
    }
    const timer = window.setTimeout(() => {
      setPosition(clampPosition(initial));
      setMounted(true);
    }, 0);

    const onResize = () => {
      try {
        if (!localStorage.getItem(POSITION_KEY)) {
          setPosition(clampPosition(fallback()));
          return;
        }
      } catch {
        // Ignore storage errors.
      }
      setPosition((current) => clampPosition(current));
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  if (!mounted || isOpen) return null;

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerStartRef.current = {
      px: event.clientX,
      py: event.clientY,
      ox: position.x,
      oy: position.y,
      moved: false,
    };
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const start = pointerStartRef.current;
    if (!start) return;
    const dx = event.clientX - start.px;
    const dy = event.clientY - start.py;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      start.moved = true;
    }
    setPosition(clampPosition({ x: start.ox + dx, y: start.oy + dy }));
  }

  function onPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    setDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already released.
    }
    if (!start) return;

    if (!start.moved) {
      tapHaptic(10);
      onOpen();
      return;
    }

    const size = getRobotSize();
    const snapLeft = position.x + size / 2 < window.innerWidth / 2;
    const snapped = clampPosition({
      x: snapLeft ? EDGE_MARGIN : window.innerWidth - size - EDGE_MARGIN,
      y: position.y,
    });
    tapHaptic(6);
    setPosition(snapped);
    try {
      localStorage.setItem(POSITION_KEY, JSON.stringify(snapped));
    } catch {
      // Ignore storage quota issues for launcher position.
    }
  }

  return (
    <button
      type="button"
      className={`sujo-robot${dragging ? " is-dragging" : ""}`}
      style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        pointerStartRef.current = null;
        setDragging(false);
      }}
      aria-label="Open Sujo AI assistant"
      title="Sujo · Tap to open (drag to move)"
    >
      <span className="sujo-robot__halo" aria-hidden="true" />
      <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true" className="sujo-robot__svg">
        <line x1="32" y1="7" x2="32" y2="16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="32" cy="6" r="3.4" className="sujo-robot__spark" />
        <rect x="13" y="16" width="38" height="29" rx="13" className="sujo-robot__head" />
        <rect x="19" y="22" width="26" height="17" rx="8" className="sujo-robot__visor" />
        <circle cx="26.5" cy="30.5" r="3.1" className="sujo-robot__eye" />
        <circle cx="37.5" cy="30.5" r="3.1" className="sujo-robot__eye" />
        <path d="M27.5 35.2c1.6 1.6 7.4 1.6 9 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="sujo-robot__smile" />
        <rect x="9.5" y="26.5" width="4" height="9" rx="2" className="sujo-robot__ear" />
        <rect x="50.5" y="26.5" width="4" height="9" rx="2" className="sujo-robot__ear" />
        <path d="M22 47h20a4 4 0 0 1 4 4v3.5a2.5 2.5 0 0 1-2.5 2.5h-23a2.5 2.5 0 0 1-2.5-2.5V51a4 4 0 0 1 4-4Z" className="sujo-robot__body" />
        <circle cx="32" cy="52" r="2.2" className="sujo-robot__spark" />
      </svg>
      <span className="sujo-robot__tag" aria-hidden="true">Sujo</span>
    </button>
  );
}
