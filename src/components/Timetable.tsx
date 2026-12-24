"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { OFFLINE_AI_MESSAGE } from "@/lib/ai-offline";
import { makeSafeId } from "@/lib/safe-id";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const CATEGORIES = ["Class/Lecture", "Deep Study", "Revision", "Practice", "Break"] as const;
const SUBJECT_COLORS = ["purple", "blue", "teal", "amber", "pink"] as const;
const START_MINUTE = 6 * 60;
const END_MINUTE = 24 * 60;
const HOUR_HEIGHT = 64;
const STORAGE_KEY = "student-os-timetable-v1";

type Category = (typeof CATEGORIES)[number];
type Priority = "High" | "Medium" | "Low";
type ScheduleSession = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  subject: string;
  category: Category;
  done: boolean;
};
type SubjectPriority = { id: string; name: string; priority: Priority };
type BusyHour = { id: string; title: string; start: string; end: string };
type GeneratorSettings = {
  subjects: SubjectPriority[];
  wakeStart: string;
  dayEnd: string;
  busyHours: BusyHour[];
  sessionLength: number;
  breakDuration: number;
  peakFocus: "Morning" | "Afternoon" | "Night";
  extraNotes: string;
};
type SessionDraft = Omit<ScheduleSession, "id" | "done"> & { id?: string; done: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function parseTime(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function displayTime(value: string): string {
  const minutes = parseTime(value);
  if (minutes === null) return value;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function dayIndex(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 7) return value;
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const index = DAYS.findIndex((day) => day.toLowerCase() === normalized);
  if (index >= 0) return index;
  const shortIndex = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(normalized.slice(0, 3));
  return shortIndex >= 0 ? shortIndex : null;
}

function categoryValue(value: unknown): Category {
  return CATEGORIES.includes(value as Category) ? value as Category : "Deep Study";
}

function makeId(): string {
  return makeSafeId("tt");
}

function normalizeSchedule(value: unknown): ScheduleSession[] {
  const root = isRecord(value) ? value : null;
  const rows = Array.isArray(value) ? value : root && Array.isArray(root.schedule) ? root.schedule : [];
  return rows.flatMap((row) => {
    if (!isRecord(row)) return [];
    const day = dayIndex(row.day ?? row.dayIndex);
    const start = readString(row, "start").trim() || readString(row, "startTime").trim();
    const end = readString(row, "end").trim() || readString(row, "endTime").trim();
    const startMinutes = parseTime(start);
    const endMinutes = parseTime(end);
    if (day === null || startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return [];
    return [{
      id: readString(row, "id") || makeId(),
      day,
      start: formatTime(startMinutes),
      end: formatTime(endMinutes),
      title: readString(row, "title").trim() || readString(row, "subject").trim() || "Study session",
      subject: readString(row, "subject").trim() || "Study",
      category: categoryValue(row.category),
      done: row.done === true,
    }];
  });
}

const DEFAULT_SETTINGS: GeneratorSettings = {
  subjects: [],
  wakeStart: "07:00",
  dayEnd: "22:00",
  busyHours: [],
  sessionLength: 50,
  breakDuration: 10,
  peakFocus: "Morning",
  extraNotes: "",
};

type TimetableRecord = StoredRecord & {
  schedule: ScheduleSession[];
  settings: GeneratorSettings;
};

function extractJSON(answer: string): unknown {
  const cleaned = answer.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.search(/[[{]/);
  const end = Math.max(cleaned.lastIndexOf("]"), cleaned.lastIndexOf("}"));
  if (start < 0 || end < start) throw new Error("The AI response did not contain a schedule.");
  return JSON.parse(cleaned.slice(start, end + 1)) as unknown;
}

function overlaps(start: number, end: number, busyStart: number, busyEnd: number): boolean {
  return start < busyEnd && end > busyStart;
}

function generateFallback(settings: GeneratorSettings): ScheduleSession[] {
  const subjects = settings.subjects.length ? settings.subjects : [{ id: makeId(), name: "Study", priority: "Medium" as Priority }];
  const wake = parseTime(settings.wakeStart) ?? 7 * 60;
  const dayEnd = parseTime(settings.dayEnd) ?? 22 * 60;
  const sessionLength = settings.sessionLength;
  const breakLength = settings.breakDuration;
  const busy = settings.busyHours.flatMap((hour) => {
    const start = parseTime(hour.start);
    const end = parseTime(hour.end);
    return start !== null && end !== null && end > start ? [{ start, end }] : [];
  });
  const peakStart = settings.peakFocus === "Morning" ? 8 * 60 : settings.peakFocus === "Afternoon" ? 13 * 60 : 18 * 60;
  const schedule: ScheduleSession[] = [];
  const weekendMath = /math/i.test(settings.extraNotes);

  DAYS.forEach((_, day) => {
    let cursor = wake;
    let subjectIndex = day % subjects.length;
    let sessionsToday = 0;
    while (cursor + sessionLength <= dayEnd && sessionsToday < 3) {
      const end = cursor + sessionLength;
      const conflict = busy.find((hour) => overlaps(cursor, end, hour.start, hour.end));
      if (conflict) {
        cursor = conflict.end;
        continue;
      }
      const subject = weekendMath && day >= 5 && /math/i.test(subjects[subjectIndex]?.name || "")
        ? subjects[subjectIndex]
        : subjects[subjectIndex];
      const category: Category = sessionsToday === 0 ? "Deep Study" : sessionsToday === 1 ? "Revision" : "Practice";
      schedule.push({
        id: makeId(),
        day,
        start: formatTime(cursor),
        end: formatTime(end),
        title: `${subject.name} · ${category}`,
        subject: subject.name,
        category,
        done: false,
      });
      sessionsToday += 1;
      cursor = end + breakLength;
      subjectIndex = (subjectIndex + 1) % subjects.length;
    }
    if (sessionsToday === 0) {
      const fallbackStart = Math.max(wake, peakStart);
      const fallbackEnd = fallbackStart + sessionLength;
      if (fallbackEnd <= dayEnd) {
        schedule.push({
          id: makeId(),
          day,
          start: formatTime(fallbackStart),
          end: formatTime(fallbackEnd),
          title: `${subjects[0].name} · Deep Study`,
          subject: subjects[0].name,
          category: "Deep Study",
          done: false,
        });
      }
    }
  });
  return schedule;
}

function buildPrompt(settings: GeneratorSettings): string {
  return `Create a realistic weekly study timetable. Return only valid JSON with this shape:
{"schedule":[{"day":"Monday","start":"07:00","end":"07:50","title":"Topic","subject":"Subject","category":"Deep Study"}]}

Use day names Monday-Sunday. Categories must be exactly one of: Class/Lecture, Deep Study, Revision, Practice, Break.
Subjects and priorities: ${settings.subjects.map((item) => `${item.name} (${item.priority})`).join(", ") || "General Study"}.
Available routine: wake/start ${settings.wakeStart}, end ${settings.dayEnd}.
Blocked busy hours: ${settings.busyHours.map((item) => `${item.title} ${item.start}-${item.end}`).join(", ") || "none"}.
Study style: ${settings.sessionLength} minute sessions, ${settings.breakDuration} minute breaks, peak focus ${settings.peakFocus}.
Extra rules: ${settings.extraNotes || "none"}.
Schedule around blocked hours. Keep JSON compact and include only the schedule array.`;
}

function durationMinutes(session: ScheduleSession): number {
  const start = parseTime(session.start);
  const end = parseTime(session.end);
  return start === null || end === null ? 0 : Math.max(0, end - start);
}

function sessionPosition(session: ScheduleSession, hourHeight: number): { top: number; height: number } {
  const start = parseTime(session.start) ?? START_MINUTE;
  const end = parseTime(session.end) ?? start;
  return {
    top: ((Math.max(START_MINUTE, start) - START_MINUTE) / 60) * hourHeight,
    height: Math.max(30, ((Math.max(start + 30, end) - Math.max(START_MINUTE, start)) / 60) * hourHeight),
  };
}

export default function Timetable() {
  const [schedule, setSchedule] = useState<ScheduleSession[]>([]);
  const [scheduleLoaded, setScheduleLoaded] = useState(false);
  const [scheduleLoadError, setScheduleLoadError] = useState("");
  const [viewMode, setViewMode] = useState<"week" | "day">("week");
  const [zoomHeight, setZoomHeight] = useState<48 | 64 | 80>(HOUR_HEIGHT);
  const [selectedDay, setSelectedDay] = useState(0);
  const [clockNow, setClockNow] = useState(0);
  const [editing, setEditing] = useState<SessionDraft | null>(null);
  const [editError, setEditError] = useState("");
  const [status, setStatus] = useState("");
  const [draggedId, setDraggedId] = useState("");
  const [aiOpen, setAiOpen] = useState(false);
  const [previewSchedule, setPreviewSchedule] = useState<ScheduleSession[]>([]);
  const [generating, setGenerating] = useState(false);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [aiError, setAiError] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectPriority, setSubjectPriority] = useState<Priority>("Medium");
  const [busyTitle, setBusyTitle] = useState("");
  const [busyStart, setBusyStart] = useState("09:00");
  const [busyEnd, setBusyEnd] = useState("10:00");
  const sessionTargetRef = useRef<HTMLButtonElement | null>(null);
  const [settings, setSettings] = useState<GeneratorSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const saved = await getRecord<TimetableRecord>("timetable", "weekly-schedule");
        if (!active) return;
        if (saved) {
          if (!Array.isArray(saved.schedule) || !isRecord(saved.settings)) {
            throw new Error("The saved timetable has an unsupported format. Its data was left unchanged.");
          }
          setSchedule(normalizeSchedule(saved.schedule));
          setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
        } else {
          const legacy = localStorage.getItem(STORAGE_KEY);
          if (legacy) {
            setSchedule(normalizeSchedule(JSON.parse(legacy) as unknown));
          }
        }
        setScheduleLoaded(true);
      } catch (error) {
        if (active) {
          setScheduleLoadError(error instanceof Error
            ? `Could not read saved timetable: ${error.message}`
            : "Could not read saved timetable.");
        }
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!scheduleLoaded) return;
    void putRecord("timetable", {
      id: "weekly-schedule",
      schedule,
      settings,
    }).then(() => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        setStatus(error instanceof Error
          ? `Timetable saved, but its old browser copy could not be removed: ${error.message}`
          : "Timetable saved, but its old browser copy could not be removed.");
      }
    }).catch((error: unknown) => {
      setStatus(error instanceof Error ? `Could not save timetable: ${error.message}` : "Could not save timetable.");
    });
  }, [schedule, scheduleLoaded, settings]);

  useEffect(() => {
    const update = () => setClockNow(Date.now());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!clockNow) return;
    const today = (new Date(clockNow).getDay() + 6) % 7;
    const timer = window.setTimeout(() => setSelectedDay(today), 0);
    return () => window.clearTimeout(timer);
  }, [clockNow]);

  const currentDay = clockNow ? (new Date(clockNow).getDay() + 6) % 7 : -1;
  const currentMinutes = clockNow ? new Date(clockNow).getHours() * 60 + new Date(clockNow).getMinutes() : -1;
  const activeSession = schedule.find((session) =>
    session.day === currentDay &&
    (parseTime(session.start) ?? -1) <= currentMinutes &&
    currentMinutes < (parseTime(session.end) ?? -1),
  );
  const nextSession = schedule
    .filter((session) => session.day === currentDay && (parseTime(session.start) ?? -1) > currentMinutes)
    .sort((a, b) => (parseTime(a.start) ?? 0) - (parseTime(b.start) ?? 0))[0];

  useEffect(() => {
    if (!scheduleLoaded) return;
    const timer = window.setTimeout(() => {
      sessionTargetRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [scheduleLoaded, activeSession?.id, nextSession?.id]);

  const subjectMinutes = useMemo(() => {
    const totals = new Map<string, number>();
    schedule.filter((session) => session.category !== "Break").forEach((session) => {
      totals.set(session.subject, (totals.get(session.subject) || 0) + durationMinutes(session));
    });
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [schedule]);
  const totalMinutes = subjectMinutes.reduce((total, [, minutes]) => total + minutes, 0);
  const todaySessions = schedule.filter((session) => session.day === currentDay);
  const todayDone = todaySessions.filter((session) => session.done).length;
  const todayCompletion = todaySessions.length ? Math.round((todayDone / todaySessions.length) * 100) : 0;
  const conflictingIds = useMemo(() => {
    const conflicts = new Set<string>();
    for (let i = 0; i < schedule.length; i += 1) {
      const a = schedule[i];
      const aStart = parseTime(a.start);
      const aEnd = parseTime(a.end);
      if (aStart === null || aEnd === null) continue;
      for (let j = i + 1; j < schedule.length; j += 1) {
        const b = schedule[j];
        if (a.day !== b.day) continue;
        const bStart = parseTime(b.start);
        const bEnd = parseTime(b.end);
        if (bStart !== null && bEnd !== null && overlaps(aStart, aEnd, bStart, bEnd)) {
          conflicts.add(a.id);
          conflicts.add(b.id);
        }
      }
    }
    return conflicts;
  }, [schedule]);

  if (!scheduleLoaded) {
    return <section className="surface module-placeholder">
      <div className="section-kicker">LOCAL STUDY PLANNER</div>
      <h2>{scheduleLoadError ? "Your saved timetable was not changed" : "Loading your saved timetable…"}</h2>
      <p>{scheduleLoadError || "Opening the planner and its settings from this device."}</p>
      {scheduleLoadError && <button className="primary-btn" onClick={() => window.location.reload()}>
        Retry loading
      </button>}
    </section>;
  }

  function openAdd(day = selectedDay) {
    setEditError("");
    setEditing({
      day,
      start: "18:00",
      end: "19:00",
      title: "",
      subject: "",
      category: "Deep Study",
      done: false,
    });
  }

  function openEdit(session: ScheduleSession) {
    setEditError("");
    setEditing({ ...session });
  }

  function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const start = parseTime(editing.start);
    const end = parseTime(editing.end);
    if (!editing.title.trim() || !editing.subject.trim()) {
      setEditError("Add a session title and subject.");
      return;
    }
    if (start === null || end === null || end <= start) {
      setEditError("End time must be later than start time.");
      return;
    }
    const session: ScheduleSession = {
      id: editing.id || makeId(),
      day: editing.day,
      start: formatTime(start),
      end: formatTime(end),
      title: editing.title.trim(),
      subject: editing.subject.trim(),
      category: editing.category,
      done: editing.done,
    };
    setSchedule((current) => editing.id
      ? current.map((item) => item.id === editing.id ? session : item)
      : [...current, session]);
    setEditing(null);
    setStatus(editing.id ? "Schedule slot updated." : "Schedule slot added.");
  }

  function deleteEditing() {
    if (!editing?.id) return;
    setSchedule((current) => current.filter((item) => item.id !== editing.id));
    setEditing(null);
    setStatus("Schedule slot deleted.");
  }

  function toggleDone(id: string) {
    setSchedule((current) => current.map((session) =>
      session.id === id ? { ...session, done: !session.done } : session,
    ));
  }

  function handleDrop(day: number, event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!draggedId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeY = Math.max(0, event.clientY - rect.top);
    const rounded = Math.round((relativeY / HOUR_HEIGHT) * 2) / 2;
    const start = Math.min(END_MINUTE - 30, START_MINUTE + rounded * 60);
    setSchedule((current) => current.map((session) => {
      if (session.id !== draggedId) return session;
      const duration = durationMinutes(session);
      return { ...session, day, start: formatTime(start), end: formatTime(Math.min(END_MINUTE, start + duration)) };
    }));
    setDraggedId("");
  }

  function clearSchedule() {
    if (!window.confirm("Clear the complete timetable? This cannot be undone.")) return;
    setSchedule([]);
    setStatus("Timetable cleared.");
  }

  function exportSchedule() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), schedule }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "student-os-timetable.json";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Timetable JSON exported.");
  }

  function addSubject() {
    const name = subjectName.trim();
    if (!name) return;
    setSettings((current) => ({
      ...current,
      subjects: [...current.subjects, { id: makeId(), name, priority: subjectPriority }],
    }));
    setSubjectName("");
  }

  function addBusyHour() {
    const title = busyTitle.trim();
    if (!title || parseTime(busyStart) === null || parseTime(busyEnd) === null || parseTime(busyEnd)! <= parseTime(busyStart)!) return;
    setSettings((current) => ({
      ...current,
      busyHours: [...current.busyHours, { id: makeId(), title, start: busyStart, end: busyEnd }],
    }));
    setBusyTitle("");
  }

  async function generateWithAI() {
    setGenerating(true);
    setAiError("");
    setFallbackUsed(false);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setPreviewSchedule(generateFallback(settings));
      setFallbackUsed(true);
      setAiError(`${OFFLINE_AI_MESSAGE} An offline timetable was created instead.`);
      setGenerating(false);
      return;
    }
    try {
      const form = new FormData();
      form.set("feature", "tutor");
      form.set("prompt", buildPrompt(settings));
      const response = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const result = await readAPIResponse<{ answer: string }>(response);
      if (!result.ok) throw new Error(result.error);
      const generated = normalizeSchedule(extractJSON(result.data.answer));
      if (!generated.length) throw new Error("The AI returned an empty schedule.");
      setPreviewSchedule(generated);
    } catch (error) {
      setPreviewSchedule(generateFallback(settings));
      setFallbackUsed(true);
      const online = typeof navigator === "undefined" || navigator.onLine;
      const offlineMessage = !online || error instanceof TypeError
        ? `${OFFLINE_AI_MESSAGE} An offline timetable was created instead.`
        : error instanceof Error
          ? `AI unavailable — offline timetable created: ${error.message}`
          : "AI unavailable — offline timetable created.";
      setAiError(offlineMessage);
    } finally {
      setGenerating(false);
    }
  }

  function applyPreview(mode: "replace" | "merge") {
    setSchedule((current) => mode === "replace" ? previewSchedule : [...current, ...previewSchedule]);
    setPreviewSchedule([]);
    setAiOpen(false);
    setStatus(mode === "replace" ? "AI timetable replaced your schedule." : "AI timetable merged with your schedule.");
  }

  function renderSession(session: ScheduleSession) {
    const position = sessionPosition(session, zoomHeight);
    const active = activeSession?.id === session.id;
    const next = nextSession?.id === session.id;
    const hasConflict = conflictingIds.has(session.id);
    return (
      <button
        key={session.id}
        type="button"
        ref={(element) => {
          if (active || next) sessionTargetRef.current = element;
        }}
        draggable
        onDragStart={() => setDraggedId(session.id)}
        onClick={() => openEdit(session)}
        className={`timetable-session category-${session.category.toLowerCase().replace(/[^a-z]+/g, "-")} ${session.done ? "done" : ""} ${active ? "active" : ""} ${next ? "next" : ""} ${hasConflict ? "conflict" : ""}`}
        style={{ top: position.top, height: position.height }}
        aria-label={`${session.title}, ${displayTime(session.start)} to ${displayTime(session.end)}${hasConflict ? ", time conflict" : ""}`}
      >
        <span className="timetable-session-top">
          <b>{session.title}</b>
          <span
            role="checkbox"
            aria-checked={session.done}
            tabIndex={0}
            className="timetable-done"
            onClick={(event) => { event.stopPropagation(); toggleDone(session.id); }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                toggleDone(session.id);
              }
            }}
          >{session.done ? "✓" : ""}</span>
        </span>
        <small>{displayTime(session.start)} – {displayTime(session.end)}</small>
        <span className="timetable-category">{session.category}</span>
        {hasConflict && <span className="timetable-conflict-flag">Conflict</span>}
      </button>
    );
  }

  const nowTop = currentMinutes >= START_MINUTE && currentMinutes <= END_MINUTE
    ? ((currentMinutes - START_MINUTE) / 60) * zoomHeight
    : -1;

  return (
    <div className="page-content tool-page timetable-page">
      <div className="page-heading tool-heading timetable-heading">
        <div>
          <div className="eyebrow"><span className="live-dot"/> YOUR WEEK, IN VIEW</div>
          <h1>Timetable &amp; Schedule</h1>
          <p>Shape a calm weekly rhythm, then adjust it as your day changes.</p>
        </div>
        <div className="timetable-header-actions">
          <button className="subtle-button" onClick={exportSchedule}>Export JSON</button>
          <button className="subtle-button danger-text" onClick={clearSchedule}>Clear schedule</button>
          <button className="primary-btn" onClick={() => setAiOpen(true)}>✨ Generate with AI</button>
        </div>
      </div>

      <section className="timetable-analytics" aria-label="Timetable summary">
        <div className="timetable-stat">
          <span>Weekly study</span>
          <b>{Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</b>
          <small>{schedule.length} scheduled slots</small>
        </div>
        <div className="timetable-breakdown">
          <span>Subject breakdown</span>
          <div className="timetable-breakdown-bar">
            {subjectMinutes.map(([subject, minutes], index) => (
              <i
                key={subject}
                title={`${subject}: ${Math.round(minutes / 60 * 10) / 10}h`}
                style={{
                  width: `${totalMinutes ? minutes / totalMinutes * 100 : 0}%`,
                  backgroundColor: `var(--${SUBJECT_COLORS[index % SUBJECT_COLORS.length]})`,
                }}
              />
            ))}
          </div>
          <div className="timetable-breakdown-labels">
            {subjectMinutes.slice(0, 5).map(([subject, minutes], index) => (
              <span key={subject}><i style={{ backgroundColor: `var(--${SUBJECT_COLORS[index % SUBJECT_COLORS.length]})` }}/>{subject} · {Math.round(minutes / 60 * 10) / 10}h</span>
            ))}
          </div>
        </div>
        <div className="timetable-stat completion-stat">
          <span>Today completed</span>
          <b>{todayCompletion}%</b>
          <div className="timetable-progress"><i style={{ width: `${todayCompletion}%` }}/></div>
          <small>{todayDone} of {todaySessions.length} done</small>
        </div>
      </section>

      <section className="surface timetable-shell">
        <div className="timetable-toolbar">
          <div className="timetable-view-switch">
            <button className={viewMode === "week" ? "active" : ""} onClick={() => setViewMode("week")}>Weekly grid</button>
            <button className={viewMode === "day" ? "active" : ""} onClick={() => setViewMode("day")}>Daily timeline</button>
          </div>
          <div className="timetable-toolbar-actions">
            {conflictingIds.size > 0 && (
              <span className="timetable-conflict-pill" role="status">
                {conflictingIds.size} overlapping
              </span>
            )}
            <div className="timetable-zoom-control" role="group" aria-label="Grid density">
              <button type="button" className={zoomHeight === 48 ? "active" : ""} onClick={() => setZoomHeight(48)}>Compact</button>
              <button type="button" className={zoomHeight === 64 ? "active" : ""} onClick={() => setZoomHeight(64)}>Standard</button>
              <button type="button" className={zoomHeight === 80 ? "active" : ""} onClick={() => setZoomHeight(80)}>Spacious</button>
            </div>
            <button className="subtle-button" onClick={() => sessionTargetRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
              inline: "center",
            })}>Jump to current</button>
            <button className="primary-btn" onClick={() => openAdd()}>+ Add slot</button>
          </div>
        </div>

        {status && <div className="timetable-status">{status}</div>}

        {viewMode === "week" ? (
          <div className="timetable-week-scroll">
            <div className="timetable-week">
              <div className="timetable-week-header">
                <span/>
                {DAYS.map((day, index) => (
                  <button key={day} className={index === currentDay ? "today" : ""} onClick={() => { setSelectedDay(index); setViewMode("day"); }}>
                    <b>{day.slice(0, 3)}</b><small>{index === currentDay ? "Today" : ""}</small>
                  </button>
                ))}
              </div>
              <div className="timetable-week-body" style={{ height: 18 * zoomHeight }}>
                <div className="timetable-time-gutter">
                  {Array.from({ length: 18 }, (_, index) => <span key={index} style={{ top: index * zoomHeight }}>{displayTime(`${index + 6}:00`)}</span>)}
                </div>
                {DAYS.map((day, dayIndexValue) => (
                  <div
                    key={day}
                    className={`timetable-day-column ${dayIndexValue === currentDay ? "today" : ""}`}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDrop(dayIndexValue, event)}
                    onDoubleClick={() => openAdd(dayIndexValue)}
                  >
                    {schedule.filter((session) => session.day === dayIndexValue).map(renderSession)}
                    {dayIndexValue === currentDay && nowTop >= 0 && (
                      <div className="timetable-now-line" style={{ top: nowTop }}>
                        <span>{displayTime(`${new Date(clockNow).getHours()}:${String(new Date(clockNow).getMinutes()).padStart(2, "0")}`)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="timetable-daily">
            <div className="timetable-day-tabs">
              {DAYS.map((day, index) => (
                <button key={day} className={selectedDay === index ? "active" : ""} onClick={() => setSelectedDay(index)}>
                  {day.slice(0, 3)}
                </button>
              ))}
            </div>
            <div className="timetable-daily-canvas" style={{ height: 18 * zoomHeight }}>
              <div className="timetable-daily-hours">
                {Array.from({ length: 18 }, (_, index) => <span key={index} style={{ top: index * zoomHeight }}>{displayTime(`${index + 6}:00`)}</span>)}
              </div>
              <div className="timetable-daily-column" onDoubleClick={() => openAdd(selectedDay)}>
                {schedule.filter((session) => session.day === selectedDay).map(renderSession)}
                {selectedDay === currentDay && nowTop >= 0 && (
                  <div className="timetable-now-line" style={{ top: nowTop }}>
                    <span>{displayTime(`${new Date(clockNow).getHours()}:${String(new Date(clockNow).getMinutes()).padStart(2, "0")}`)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <div className="timetable-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditing(null);
        }}>
          <form className="timetable-modal" onSubmit={saveEdit} role="dialog" aria-modal="true" aria-label="Edit schedule slot">
            <div className="timetable-modal-head">
              <div><span className="section-kicker">SCHEDULE SLOT</span><h2>{editing.id ? "Edit session" : "Add a session"}</h2></div>
              <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Close">×</button>
            </div>
            <label>Session title<input value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} placeholder="e.g. Quadratic equations" required/></label>
            <label>Subject<input value={editing.subject} onChange={(event) => setEditing({ ...editing, subject: event.target.value })} placeholder="e.g. Mathematics" required/></label>
            <div className="timetable-form-grid">
              <label>Day<select value={editing.day} onChange={(event) => setEditing({ ...editing, day: Number(event.target.value) })}>{DAYS.map((day, index) => <option value={index} key={day}>{day}</option>)}</select></label>
              <label>Category<select value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value as Category })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Start<input type="time" value={editing.start} onChange={(event) => setEditing({ ...editing, start: event.target.value })}/></label>
              <label>End<input type="time" value={editing.end} onChange={(event) => setEditing({ ...editing, end: event.target.value })}/></label>
            </div>
            <label className="timetable-check-label"><input type="checkbox" checked={editing.done} onChange={(event) => setEditing({ ...editing, done: event.target.checked })}/> Mark complete</label>
            {editError && <div className="inline-error">{editError}</div>}
            <div className="timetable-modal-actions">
              {editing.id && <button type="button" className="danger-button" onClick={deleteEditing}>Delete</button>}
              <button type="button" className="subtle-button" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="primary-btn">Save slot</button>
            </div>
          </form>
        </div>
      )}

      {aiOpen && (
        <div className="timetable-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAiOpen(false);
        }}>
          <div className="timetable-modal ai-timetable-modal" role="dialog" aria-modal="true" aria-label="AI timetable generator">
            <div className="timetable-modal-head">
              <div><span className="section-kicker">AI TIMETABLE GENERATOR</span><h2>{previewSchedule.length ? "Preview your timetable" : "Build your ideal week"}</h2></div>
              <button type="button" className="icon-btn" onClick={() => { setAiOpen(false); setPreviewSchedule([]); }} aria-label="Close">×</button>
            </div>

            {previewSchedule.length ? (
              <>
                <div className="timetable-preview-note">
                  {fallbackUsed ? "AI was unavailable, so a smart offline timetable was created." : "Your AI timetable is ready for review."}
                </div>
                <div className="timetable-preview-list">
                  {previewSchedule.map((session) => (
                    <div key={session.id}>
                      <span><b>{DAYS[session.day]}</b> · {displayTime(session.start)}–{displayTime(session.end)}</span>
                      <strong>{session.subject} · {session.title}</strong>
                      <small>{session.category}</small>
                    </div>
                  ))}
                </div>
                {aiError && <div className="inline-error">{aiError}</div>}
                <div className="timetable-modal-actions">
                  <button type="button" className="subtle-button" onClick={() => setPreviewSchedule([])}>Back to setup</button>
                  <button type="button" className="subtle-button" onClick={generateWithAI} disabled={generating}>{generating ? "Generating…" : "Regenerate"}</button>
                  <button type="button" className="subtle-button" onClick={() => applyPreview("merge")}>Merge with existing</button>
                  <button type="button" className="primary-btn" onClick={() => applyPreview("replace")}>Replace current timetable</button>
                </div>
              </>
            ) : (
              <>
                <div className="timetable-generator-section">
                  <h3>Subjects &amp; priorities</h3>
                  <div className="timetable-inline-form">
                    <input value={subjectName} onChange={(event) => setSubjectName(event.target.value)} placeholder="Subject or topic"/>
                    <select value={subjectPriority} onChange={(event) => setSubjectPriority(event.target.value as Priority)}>
                      <option>High</option><option>Medium</option><option>Low</option>
                    </select>
                    <button type="button" className="subtle-button" onClick={addSubject}>Add</button>
                  </div>
                  <div className="timetable-chip-list">
                    {settings.subjects.map((subject) => (
                      <button key={subject.id} type="button" onClick={() => setSettings((current) => ({
                        ...current,
                        subjects: current.subjects.filter((item) => item.id !== subject.id),
                      }))}>{subject.name} · {subject.priority} ×</button>
                    ))}
                  </div>
                </div>

                <div className="timetable-generator-section">
                  <h3>Daily routine</h3>
                  <div className="timetable-form-grid">
                    <label>Wake / start<input type="time" value={settings.wakeStart} onChange={(event) => setSettings({ ...settings, wakeStart: event.target.value })}/></label>
                    <label>End of day<input type="time" value={settings.dayEnd} onChange={(event) => setSettings({ ...settings, dayEnd: event.target.value })}/></label>
                  </div>
                  <div className="timetable-inline-form">
                    <input value={busyTitle} onChange={(event) => setBusyTitle(event.target.value)} placeholder="School, coaching, meal…"/>
                    <input type="time" value={busyStart} onChange={(event) => setBusyStart(event.target.value)}/>
                    <input type="time" value={busyEnd} onChange={(event) => setBusyEnd(event.target.value)}/>
                    <button type="button" className="subtle-button" onClick={addBusyHour}>Add busy hour</button>
                  </div>
                  <div className="timetable-chip-list">
                    {settings.busyHours.map((hour) => (
                      <button key={hour.id} type="button" onClick={() => setSettings((current) => ({
                        ...current,
                        busyHours: current.busyHours.filter((item) => item.id !== hour.id),
                      }))}>{hour.title} · {displayTime(hour.start)}–{displayTime(hour.end)} ×</button>
                    ))}
                  </div>
                </div>

                <div className="timetable-generator-section">
                  <h3>Study style</h3>
                  <div className="timetable-form-grid">
                    <label>Session length<select value={settings.sessionLength} onChange={(event) => setSettings({ ...settings, sessionLength: Number(event.target.value) })}><option value={25}>25m Pomodoro</option><option value={50}>50m Deep Work</option><option value={90}>90m Block</option></select></label>
                    <label>Break duration<select value={settings.breakDuration} onChange={(event) => setSettings({ ...settings, breakDuration: Number(event.target.value) })}><option value={5}>5 minutes</option><option value={10}>10 minutes</option><option value={15}>15 minutes</option></select></label>
                    <label>Peak focus<select value={settings.peakFocus} onChange={(event) => setSettings({ ...settings, peakFocus: event.target.value as GeneratorSettings["peakFocus"] })}><option>Morning</option><option>Afternoon</option><option>Night</option></select></label>
                  </div>
                  <label>Extra rules<textarea rows={3} value={settings.extraNotes} onChange={(event) => setSettings({ ...settings, extraNotes: event.target.value })} placeholder="Extra Math practice on weekends, keep Sunday evening free…"/></label>
                </div>
                {aiError && <div className="inline-error">{aiError}</div>}
                <div className="timetable-modal-actions">
                  <button type="button" className="subtle-button" onClick={() => setAiOpen(false)}>Cancel</button>
                  <button type="button" className="primary-btn" onClick={generateWithAI} disabled={generating}>{generating ? "Generating…" : "✨ Generate timetable"}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
