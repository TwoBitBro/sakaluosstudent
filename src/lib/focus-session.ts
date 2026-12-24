export type FocusSessionPhase = "focus" | "break";

export type FocusSessionState = {
  id: string;
  phase: FocusSessionPhase;
  durationMinutes: number;
  endAt: number | null;
  remainingSeconds: number;
};

export function parseFocusSession(value: unknown): FocusSessionState | null {
  if (!value || typeof value !== "object") return null;
  const session = value as Record<string, unknown>;
  if (
    typeof session.id !== "string" ||
    session.id.trim().length === 0 ||
    (session.phase !== "focus" && session.phase !== "break") ||
    typeof session.durationMinutes !== "number" ||
    !Number.isFinite(session.durationMinutes) ||
    session.durationMinutes < 1 ||
    session.durationMinutes > 180 ||
    (session.endAt !== null && (typeof session.endAt !== "number" || !Number.isFinite(session.endAt))) ||
    typeof session.remainingSeconds !== "number" ||
    !Number.isFinite(session.remainingSeconds) ||
    session.remainingSeconds < 0 ||
    session.remainingSeconds > session.durationMinutes * 60
  ) return null;
  return {
    id: session.id,
    phase: session.phase,
    durationMinutes: session.durationMinutes,
    endAt: session.endAt,
    remainingSeconds: session.remainingSeconds,
  };
}

export function getFocusSessionRemainingSeconds(session: FocusSessionState, now: number): number {
  if (session.endAt === null) return Math.max(0, Math.ceil(session.remainingSeconds));
  return Math.max(0, Math.ceil((session.endAt - now) / 1000));
}

export function getCompletedFocusMinutes(session: FocusSessionState, now: number): number {
  return Math.max(
    0,
    Math.floor(session.durationMinutes - getFocusSessionRemainingSeconds(session, now) / 60),
  );
}

export function createFocusSession(
  id: string,
  phase: FocusSessionPhase,
  durationMinutes: number,
  remainingSeconds: number,
  now: number,
): FocusSessionState {
  const remaining = Math.max(1, Math.ceil(remainingSeconds));
  return {
    id,
    phase,
    durationMinutes,
    endAt: now + remaining * 1000,
    remainingSeconds: remaining,
  };
}

export function pauseFocusSession(session: FocusSessionState, now: number): FocusSessionState {
  const remainingSeconds = getFocusSessionRemainingSeconds(session, now);
  return { ...session, endAt: null, remainingSeconds };
}

export function resumeFocusSession(session: FocusSessionState, now: number): FocusSessionState {
  return createFocusSession(
    session.id,
    session.phase,
    session.durationMinutes,
    session.remainingSeconds,
    now,
  );
}
