"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import AIAnswer from "@/components/AIAnswer";
import BackupManager from "@/components/BackupManager";
import ScholarshipFinder from "@/components/ScholarshipFinder";
import FocusDeviceControls from "@/components/FocusDeviceControls";
import VoiceInput from "@/components/VoiceInput";
import ThemeStudio from "@/components/ThemeStudio";
import ThemeTransitionOverlay from "@/components/ThemeTransitionOverlay";
import BtsThemeStickers from "@/components/BtsThemeStickers";
import DemonSlayerThemeStickers from "@/components/DemonSlayerThemeStickers";
import AotThemeStickers from "@/components/AotThemeStickers";
import DocumentLibrary, { type LibraryItem } from "@/components/DocumentLibrary";
import Timetable from "@/components/Timetable";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { hasBtsThemeStickers } from "@/lib/bts-theme-stickers";
import { themes, type ThemeCategory } from "@/lib/themes";
import type { ThemeTransitionRequest } from "@/lib/theme-transitions";
import { clearAllLocalData, initializeLocalStorage, requestPersistentStorage } from "@/lib/storage/storageManager";
import { listRecords, putRecord, replaceRecords, type StoredRecord } from "@/lib/storage/storageService";
import { aiNetworkErrorMessage, OFFLINE_AI_MESSAGE } from "@/lib/ai-offline";
import { describeTaskDeadline } from "@/lib/task-deadlines";
import { NativeFocus } from "@/lib/native-focus";
import { getFocusSetupPrompt } from "@/lib/focus-readiness";
import {
  createFocusSession,
  getCompletedFocusMinutes,
  getFocusSessionRemainingSeconds,
  parseFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  type FocusSessionState,
} from "@/lib/focus-session";

type Task = { id: string; title: string; subject: string; dueDate: string | null; priority: string; completed: boolean; [key: string]: unknown };
type Flashcard = { id: string; q: string; a: string; dueAt: number; interval: number; [key: string]: unknown };
type FocusRecord = StoredRecord & { focusTotal?: number; focusHistory?: Record<string, number>; focusMinutes?: number; breakMinutes?: number; activeFocusSession?: unknown };
type Provider = { id: "gemini" | "openrouter"; name: string; model: string; supportsFiles: boolean; note: string };
type View = "Dashboard" | "AI Study Companion" | "AI Personal Tutor" | "Study Planner" | "To-do List" | "Focus Mode" | "AI Question Generator" | "AI Summarizer" | "Ask My Notes" | "Smart Flashcards" | "Exam Mode" | "Syllabus Tracker" | "Performance Analytics" | "AI Doubt Solver" | "Revision Centre" | "Scholarship Finder" | "Student Community" | "Document Library" | "Notifications" | "Profile and Settings";

const nav: { title: View; icon: string; group: string }[] = [
  { title: "Dashboard", icon: "grid", group: "LEARN" },
  { title: "AI Study Companion", icon: "spark", group: "LEARN" },
  { title: "AI Personal Tutor", icon: "book", group: "LEARN" },
  { title: "Study Planner", icon: "calendar", group: "PLAN" },
  { title: "To-do List", icon: "check", group: "PLAN" },
  { title: "Focus Mode", icon: "timer", group: "PLAN" },
  { title: "AI Question Generator", icon: "brain", group: "STUDY TOOLS" },
  { title: "AI Summarizer", icon: "file", group: "STUDY TOOLS" },
  { title: "Ask My Notes", icon: "search", group: "STUDY TOOLS" },
  { title: "Smart Flashcards", icon: "layers", group: "STUDY TOOLS" },
  { title: "Exam Mode", icon: "award", group: "STUDY TOOLS" },
  { title: "Syllabus Tracker", icon: "list", group: "INSIGHTS" },
  { title: "Performance Analytics", icon: "chart", group: "INSIGHTS" },
  { title: "Scholarship Finder", icon: "award", group: "INSIGHTS" },
  { title: "AI Doubt Solver", icon: "help", group: "INSIGHTS" },
  { title: "Revision Centre", icon: "refresh", group: "INSIGHTS" },
  { title: "Student Community", icon: "users", group: "MORE" },
  { title: "Document Library", icon: "folder", group: "MORE" },
  { title: "Notifications", icon: "bell", group: "MORE" },
  { title: "Profile and Settings", icon: "settings", group: "MORE" },
];

const pageDescriptions: Record<View, string> = {
  Dashboard: "Your private Student OS dashboard for planning study, finding focus, and learning with AI.",
  "AI Study Companion": "Get thoughtful AI study support grounded in the page, notes, or question you share.",
  "AI Personal Tutor": "Work through difficult ideas step by step with your private AI study companion.",
  "Study Planner": "Organize classes and study sessions into a clear weekly timetable.",
  "To-do List": "Track study tasks, priorities, and clear deadline reminders in your private workspace.",
  "Focus Mode": "Set a focus session, take a planned break, and keep your study time on track.",
  "AI Question Generator": "Create practice questions from the study material you choose to share.",
  "AI Summarizer": "Turn a chapter or study document into focused revision notes with AI.",
  "Ask My Notes": "Ask questions about your notes and study documents in a private workspace.",
  "Smart Flashcards": "Create and review flashcards with a simple spaced-review schedule.",
  "Exam Mode": "Practice with questions based on the study material you provide.",
  "Syllabus Tracker": "Keep study tasks and saved materials organized as you work through your syllabus.",
  "Performance Analytics": "Review the focus sessions and task progress you have logged on this device.",
  "Scholarship Finder": "Review scholarship matches using information processed locally in your browser.",
  "AI Doubt Solver": "Get a step-by-step explanation for the part of a study problem where you are stuck.",
  "Revision Centre": "Prepare for revision with questions based on the material you share.",
  "Student Community": "Explore the Student OS workspace and its study tools.",
  "Document Library": "Browse and manage notes and study materials saved on this device.",
  Notifications: "Review Student OS status messages and keep your workspace up to date.",
  "Profile and Settings": "Manage your private device workspace, backups, and Student OS themes.",
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.1L12 19l-1.9-5.9L4 11l6.1-2.2L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17a2 2 0 0 1 2-2h14M8 7h8M8 10h6"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    check: <><path d="m5 12 4 4L19 6"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></>,
    timer: <><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/></>,
    brain: <><path d="M12 18V5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 3 7h5ZM12 18V5a3 3 0 0 1 5.8-1A4 4 0 0 1 20 11a4 4 0 0 1-3 7h-5Z"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5M8 10.5h5"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    award: <><circle cx="12" cy="8" r="6"/><path d="m8.2 13-1 8 4.8-3 4.8 3-1-8"/></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.5 1.5c-.9 1.1-2 1.2-2 3M12 17h.01"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6"/></>,
    folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.2 1-1.5 2.6-1.5-.6a8 8 0 0 1-1.5.9l-.3 1.6h-3l-.3-1.6a8 8 0 0 1-1.5-.9l-1.5.6-1.5-2.6 1.2-1a8 8 0 0 1 0-1.8l-1.2-1 1.5-2.6 1.5.6a8 8 0 0 1 1.5-.9l.3-1.6h3l.3 1.6a8 8 0 0 1 1.5.9l1.5-.6 1.5 2.6-1.2 1a8 8 0 0 1 0 1.8Z"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v4h16v-4"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
    moon: <><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></>,
    palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.6 1.6 0 0 1 1.1-2.7H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="10" r=".8" fill="currentColor"/><circle cx="10" cy="6.8" r=".8" fill="currentColor"/><circle cx="14.3" cy="7.2" r=".8" fill="currentColor"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.spark}</svg>;
}

const dayLabel = () => new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
const DEFAULT_FOCUS_MINUTES = 25;
const DEFAULT_BREAK_MINUTES = 5;
const featureFor: Partial<Record<View, string>> = {
  "AI Personal Tutor": "tutor", "AI Question Generator": "questions", "AI Summarizer": "summarize",
  "Ask My Notes": "notes", "AI Doubt Solver": "doubt", "AI Study Companion": "tutor",
  "Scholarship Finder": undefined,
};

function TaskDeadline({
  dueDate,
  subject,
  important = false,
}: {
  dueDate: string | null;
  subject: string;
  important?: boolean;
}) {
  const deadline = describeTaskDeadline(dueDate);

  return (
    <small className="task-deadline">
      {subject}
      <span className="deadline-status-separator" aria-hidden="true"> · </span>
      <span className={`deadline-status ${deadline.status}`}>
        {important && <><b>Important</b> · </>}
        {deadline.label}
      </span>
    </small>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("Dashboard");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState("purple");
  const activeThemeRef = useRef(theme);
  const [selectedThemeId, setSelectedThemeId] = useState("purple");
  const [themeTransition, setThemeTransition] = useState<ThemeTransitionRequest | null>(null);
  const themeTransitionRef = useRef<ThemeTransitionRequest | null>(null);
  const transitionTokenRef = useRef(0);
  const [themeCategory, setThemeCategory] = useState<ThemeCategory>("dark");
  const [localStateLoaded, setLocalStateLoaded] = useState(false);
  const [localStateError, setLocalStateError] = useState("");
  const [localStateAttempt, setLocalStateAttempt] = useState(0);
  const [clockNow, setClockNow] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiFeature, setAiFeature] = useState("tutor");
  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiMonthlyRemaining, setAiMonthlyRemaining] = useState(400);
  const [aiMonthlyLimit, setAiMonthlyLimit] = useState(400);
  const [aiProvider, setAiProvider] = useState<Provider["id"] | "">("");
  const [answerProvider, setAnswerProvider] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSubject, setTaskSubject] = useState("");
  const [taskDate, setTaskDate] = useState("");
  const [taskPriority, setTaskPriority] = useState("Medium");
  const [taskError, setTaskError] = useState("");
  const [focusMinutes, setFocusMinutes] = useState(DEFAULT_FOCUS_MINUTES);
  const [breakMinutes, setBreakMinutes] = useState(DEFAULT_BREAK_MINUTES);
  const [seconds, setSeconds] = useState(DEFAULT_FOCUS_MINUTES * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [focusSession, setFocusSession] = useState<FocusSessionState | null>(null);
  const [isBreak, setIsBreak] = useState(false);
  const [focusTotal, setFocusTotal] = useState(0);
  const [focusHistory, setFocusHistory] = useState<Record<string, number>>({});
  const [focusSetupPrompt, setFocusSetupPrompt] = useState<"dnd" | "blocking" | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flashQ, setFlashQ] = useState("");
  const [flashA, setFlashA] = useState("");
  const [cardIndex, setCardIndex] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);
  const [status, setStatus] = useState("");
  const [ttsActive, setTtsActive] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const themeTimer = window.setTimeout(() => {
      const saved = localStorage.getItem("student-os-theme");
      const savedTheme = themes.find((item) => item.id === saved);
      if (savedTheme) {
        activeThemeRef.current = savedTheme.id;
        setSelectedThemeId(savedTheme.id);
        setTheme(savedTheme.id);
        setThemeCategory(savedTheme.category);
      }
      setSidebarCollapsed(localStorage.getItem("student-os-sidebar-collapsed") === "true");
    }, 0);
    const installHandler = (event: Event) => { event.preventDefault(); setInstallPrompt(event); };
    window.addEventListener("beforeinstallprompt", installHandler);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => { window.clearTimeout(themeTimer); window.removeEventListener("beforeinstallprompt", installHandler); };
  }, []);

  useEffect(() => {
    if (!localStateLoaded && !localStateError) return;
    document.documentElement.dataset.studentOsReady = "true";
    window.dispatchEvent(new Event("student-os:ready"));
  }, [localStateLoaded, localStateError]);

  useEffect(() => {
    fetch(apiUrl("/api/ai")).then(async (res) => {
      const result = await readAPIResponse<{ providers: Provider[]; quota: { monthlyRemaining: number; monthlyLimit: number } }>(res);
      return result.ok ? result.data : null;
    }).then((data) => {
      if (!data) return;
      const available = data.providers as Provider[];
      setAiProvider((current) => available.some((provider) => provider.id === current) ? current : available[0]?.id || "");
      if (data.quota) { setAiMonthlyRemaining(data.quota.monthlyRemaining); setAiMonthlyLimit(data.quota.monthlyLimit); }
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setClockNow(Date.now()), 0);
    const interval = window.setInterval(() => setClockNow(Date.now()), 60_000);
    return () => { window.clearTimeout(timer); window.clearInterval(interval); };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setClockNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, [flashcards]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void (async () => {
      try {
        await initializeLocalStorage();
        const [savedTasks, savedItems, savedFlashcards, performance] = await Promise.all([
          listRecords<Task>("tasks"),
          listRecords<LibraryItem>("aiStudyMaterials"),
          listRecords<Flashcard>("flashcards"),
          listRecords<StoredRecord>("performanceRecords"),
        ]);
        const focus = performance.find((record) => record.id === "legacy-focus") as FocusRecord | undefined;
        const savedFocusMinutes = Number(focus?.focusMinutes);
        const savedBreakMinutes = Number(focus?.breakMinutes);
        const savedFocusTotal = Number(focus?.focusTotal) || 0;
        const savedFocusHistory = focus?.focusHistory && typeof focus.focusHistory === "object" ? focus.focusHistory : {};
        setTasks(savedTasks); setItems(savedItems);
        setFlashcards(savedFlashcards);
        setFocusTotal(savedFocusTotal);
        setFocusHistory(savedFocusHistory);
        if (savedFocusMinutes >= 1 && savedFocusMinutes <= 180) {
          setFocusMinutes(savedFocusMinutes);
          setSeconds(savedFocusMinutes * 60);
        }
        if ([5, 10, 15].includes(savedBreakMinutes)) setBreakMinutes(savedBreakMinutes);
        const savedSession = parseFocusSession(focus?.activeFocusSession);
        if (savedSession) {
          const remaining = getFocusSessionRemainingSeconds(savedSession, Date.now());
          if (savedSession.endAt !== null && remaining === 0) {
            setIsBreak(savedSession.phase === "focus");
            setSeconds(savedSession.phase === "focus"
              ? ([5, 10, 15].includes(savedBreakMinutes) ? savedBreakMinutes : DEFAULT_BREAK_MINUTES) * 60
              : (savedFocusMinutes >= 1 && savedFocusMinutes <= 180 ? savedFocusMinutes : DEFAULT_FOCUS_MINUTES) * 60);
            if (savedSession.phase === "focus") {
              const key = new Date().toISOString().slice(0, 10);
              setFocusTotal(savedFocusTotal + savedSession.durationMinutes);
              setFocusHistory({ ...savedFocusHistory, [key]: (savedFocusHistory[key] || 0) + savedSession.durationMinutes });
              setStatus("Your focus session completed while Student OS was closed. Your local focus history is updated.");
            } else {
              setStatus("Your break ended while Student OS was closed. Start another focus session whenever you’re ready.");
            }
          } else {
            setFocusSession({ ...savedSession, remainingSeconds: remaining });
            setIsBreak(savedSession.phase === "break");
            setSeconds(remaining);
            setTimerRunning(savedSession.endAt !== null);
          }
        }
        setLocalStateError("");
        setLocalStateLoaded(true);
        try {
          if (!(await requestPersistentStorage())) {
            setStatus("The browser may clear local data when storage is low. Export a backup from Settings to protect it.");
          }
        } catch {
          setStatus("Could not request persistent browser storage. Export a backup from Settings to protect your data.");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not initialize local data.";
        setLocalStateError(message);
      }
    })(); }, 0);
    return () => window.clearTimeout(timer);
  }, [localStateAttempt]);

  useEffect(() => {
    if (!localStateLoaded) return;
    void Promise.all([
      replaceRecords("tasks", tasks),
      replaceRecords("aiStudyMaterials", items),
      replaceRecords("flashcards", flashcards),
      putRecord("performanceRecords", {
        id: "legacy-focus",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        focusTotal,
        focusHistory,
        focusMinutes,
        breakMinutes,
        activeFocusSession: focusSession,
      }),
    ]).catch((error: unknown) => {
      setStatus(error instanceof Error ? `Could not save local data: ${error.message}` : "Could not save local data.");
    });
  }, [localStateLoaded, tasks, items, flashcards, focusTotal, focusHistory, focusMinutes, breakMinutes, focusSession]);

  const recordFocusMinutes = useCallback((minutes: number) => {
    const completedMinutes = Math.max(0, Math.floor(minutes));
    if (completedMinutes === 0) return;
    setFocusTotal((total) => total + completedMinutes);
    setFocusHistory((history) => {
      const key = new Date().toISOString().slice(0, 10);
      return { ...history, [key]: (history[key] || 0) + completedMinutes };
    });
  }, []);

  useEffect(() => {
    if (!timerRunning || !focusSession?.endAt) return;
    let completed = false;
    const updateTimer = () => {
      const remaining = getFocusSessionRemainingSeconds(focusSession, Date.now());
      setSeconds(remaining);
      if (remaining > 0 || completed) return;
      completed = true;
      setTimerRunning(false);
      setFocusSession(null);
      if (focusSession.phase === "focus") {
        recordFocusMinutes(focusSession.durationMinutes);
        setIsBreak(true);
        setSeconds(breakMinutes * 60);
        setStatus("Focus session complete. Your break is ready when you are.");
      } else {
        setIsBreak(false);
        setSeconds(focusMinutes * 60);
        setStatus("Break complete. Start another focus session whenever you’re ready.");
      }
      if (Capacitor.getPlatform() === "android") {
        void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
          setStatus(error instanceof Error ? `Session ended, but Android cleanup failed: ${error.message}` : "Session ended, but Android cleanup failed.");
        });
      }
    };
    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, focusSession, focusMinutes, breakMinutes, recordFocusMinutes]);

  const handleNativeSessionEnded = useCallback(() => {
    if (focusSession?.endAt && focusSession.endAt <= Date.now()) return;
    if (focusSession?.phase === "focus") {
      recordFocusMinutes(getCompletedFocusMinutes(focusSession, Date.now()));
    }
    setFocusSession(null);
    setTimerRunning(false);
    setIsBreak(false);
    setSeconds(focusMinutes * 60);
    setStatus("The Android focus session ended early. Selected apps are unblocked.");
  }, [focusMinutes, focusSession, recordFocusMinutes]);

  useEffect(() => {
    if (!localStateLoaded || Capacitor.getPlatform() !== "android") return;
    let active = true;
    void NativeFocus.getStatus().then(async (nativeStatus) => {
      if (!active) return;
      if (nativeStatus.activeSession && nativeStatus.activeSession.id !== focusSession?.id) {
        await NativeFocus.stopFocusSession({ sessionId: nativeStatus.activeSession.id });
        if (active) setStatus("An Android focus session without matching local timer data was stopped.");
        return;
      }
      if (
        !nativeStatus.activeSession &&
        focusSession?.endAt !== null &&
        focusSession?.endAt !== undefined &&
        focusSession.endAt > Date.now()
      ) {
        handleNativeSessionEnded();
      }
    }).catch((error: unknown) => {
      if (active) {
        setStatus(error instanceof Error ? `Could not reconcile Android focus state: ${error.message}` : "Could not reconcile Android focus state.");
      }
    });
    return () => { active = false; };
  }, [localStateLoaded, focusSession, handleNativeSessionEnded]);

  async function toggleFocusTimer(options: { skipDndPrompt?: boolean; skipBlockingPrompt?: boolean } = {}) {
    if (!localStateLoaded) {
      setStatus("Local study data is still loading. Try again in a moment.");
      return;
    }

    if (timerRunning && focusSession) {
      const paused = pauseFocusSession(focusSession, Date.now());
      try {
        if (Capacitor.getPlatform() === "android") {
          await NativeFocus.pauseFocusSession({
            sessionId: focusSession.id,
            remainingMillis: paused.remainingSeconds * 1000,
          });
        }
        setFocusSession(paused);
        setTimerRunning(false);
        setSeconds(paused.remainingSeconds);
        setStatus("Focus session paused. Android DND is restored and app blocking is inactive while paused.");
      } catch (error) {
        setStatus(error instanceof Error ? `Could not pause Android focus protections: ${error.message}` : "Could not pause Android focus protections.");
      }
      return;
    }

    const duration = seconds > 0 ? seconds : (isBreak ? breakMinutes : focusMinutes) * 60;
    const nextSession = focusSession
      ? resumeFocusSession(focusSession, Date.now())
      : createFocusSession(
          crypto.randomUUID(),
          isBreak ? "break" : "focus",
          isBreak ? breakMinutes : focusMinutes,
          duration,
          Date.now(),
        );
    try {
      if (Capacitor.getPlatform() === "android") {
        const nativeStatus = await NativeFocus.getStatus();
        const setupPrompt = getFocusSetupPrompt(nativeStatus, {
          phase: nextSession.phase,
          skipDndPrompt: options.skipDndPrompt,
          skipBlockingPrompt: options.skipBlockingPrompt,
        });
        if (setupPrompt) {
          setFocusSetupPrompt(setupPrompt);
          return;
        }
        await NativeFocus.startFocusSession({
          sessionId: nextSession.id,
          durationMillis: getFocusSessionRemainingSeconds(nextSession, Date.now()) * 1000,
          restrictions: nextSession.phase === "focus",
        });
      }
      setFocusSession(nextSession);
      setTimerRunning(true);
      setSeconds(getFocusSessionRemainingSeconds(nextSession, Date.now()));
      setFocusSetupPrompt(null);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not start the focus session.");
    }
  }

  async function stopFocusTimer() {
    if (focusSession?.phase === "focus") {
      recordFocusMinutes(getCompletedFocusMinutes(focusSession, Date.now()));
    }
    if (focusSession && Capacitor.getPlatform() === "android") {
      try {
        await NativeFocus.stopFocusSession({ sessionId: focusSession.id });
      } catch (error) {
        setStatus(error instanceof Error ? `Could not confirm Android cleanup: ${error.message}` : "Could not confirm Android cleanup.");
      }
    }
    setTimerRunning(false);
    setFocusSession(null);
    setIsBreak(false);
    setSeconds(focusMinutes * 60);
  }

  function chooseFocusDuration(minutes: number) {
    if (focusSession && Capacitor.getPlatform() === "android") {
      void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
        setStatus(error instanceof Error ? `Could not stop Android focus protections: ${error.message}` : "Could not stop Android focus protections.");
      });
    }
    setFocusSession(null);
    setTimerRunning(false);
    setIsBreak(false);
    setFocusMinutes(minutes);
    setSeconds(minutes * 60);
  }

  const visibleNav = useMemo(() => nav.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase())), [query]);
  const openAI = (feature: string, label?: View) => { setAiFeature(feature); setAiPrompt(""); setAiFile(null); setAiError(""); setAiAnswer(""); setView(label || (feature === "questions" ? "AI Question Generator" : feature === "summarize" ? "AI Summarizer" : feature === "notes" ? "Ask My Notes" : feature === "doubt" ? "AI Doubt Solver" : "AI Personal Tutor")); };
  const openThemeStudio = () => {
    setThemeCategory(themes.find((item) => item.id === theme)?.category || "dark");
    setMenuOpen(false);
    setView("Profile and Settings");
    window.setTimeout(() => document.getElementById("theme-studio")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };
  const selectTheme = (nextThemeId: string) => {
    const nextTheme = themes.find((item) => item.id === nextThemeId);
    if (!nextTheme) {
      setStatus("That theme is no longer available.");
      return;
    }

    const fromTheme = themes.find((item) => item.id === activeThemeRef.current) || themes[0];
    activeThemeRef.current = nextTheme.id;
    setTheme(nextTheme.id);
    setSelectedThemeId(nextTheme.id);
    setThemeCategory(nextTheme.category);

    const request: ThemeTransitionRequest = {
      token: ++transitionTokenRef.current,
      fromTheme,
      toTheme: nextTheme,
    };
    themeTransitionRef.current = request;
    setThemeTransition(request);
  };
  const completeThemeTransition = useCallback((token: number) => {
    const current = themeTransitionRef.current;
    if (!current || current.token !== token) return;

    localStorage.setItem("student-os-theme", current.toTheme.id);
    themeTransitionRef.current = null;
    setThemeTransition(null);
  }, []);

  async function addTask(event: FormEvent) {
    event.preventDefault(); setTaskError("");
    const title = taskTitle.trim();
    if (!title) return;
    setTasks((current) => [...current, { id: crypto.randomUUID(), title, subject: taskSubject.trim() || "General", dueDate: taskDate || null, priority: taskPriority, completed: false }]);
    setTaskTitle(""); setTaskDate("");
  }

  async function toggleTask(task: Task) {
    const completed = !task.completed;
    setTasks((current) => current.map((row) => row.id === task.id ? { ...row, completed } : row));
  }

  async function removeTask(id: string) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  async function runAI(event: FormEvent) {
    event.preventDefault();
    setAiError(""); setAiAnswer(""); setStatus("");
    if (!navigator.onLine) {
      setAiError(OFFLINE_AI_MESSAGE);
      return;
    }
    setAiBusy(true);
    if (aiFile) {
      const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"];
      if (!allowedTypes.includes(aiFile.type)) {
        setAiBusy(false); setAiError("The uploaded file could not be processed. Choose a PDF or supported image.");
        return;
      }
      if (aiFile.size > 15 * 1024 * 1024) {
        setAiBusy(false); setAiError("The uploaded file could not be processed. Choose a file smaller than 15 MB.");
        return;
      }
    }
    const form = new FormData(); form.set("feature", aiFeature); form.set("prompt", aiPrompt); form.set("provider", aiProvider); if (aiFile) form.set("file", aiFile);
    try {
      const response = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const result = await readAPIResponse<{ answer: string; provider: string; model: string; monthlyRemaining?: number; monthlyLimit?: number }>(response);
      if (!result.ok) { setAiError(result.error); return; }
      setAiAnswer(result.data.answer);
      setAnswerProvider(`AI study assistant · ${result.data.model || "server-selected model"}`);
      if (result.data.monthlyRemaining !== undefined) setAiMonthlyRemaining(result.data.monthlyRemaining);
      if (result.data.monthlyLimit !== undefined) setAiMonthlyLimit(result.data.monthlyLimit);
    } catch (error) {
      setAiError(aiNetworkErrorMessage(error, navigator.onLine));
    } finally {
      setAiBusy(false);
    }
  }

  async function saveAnswer() {
    const title = aiFile?.name || `${view} · ${new Date().toLocaleDateString()}`;
    setItems((current) => [{ id: crypto.randomUUID(), title, kind: aiFeature, content: aiAnswer, createdAt: new Date().toISOString() }, ...current]);
    setStatus("Saved to this device’s private library.");
  }

  async function clearLocalData() {
    if (!window.confirm("Permanently remove this device’s tasks, notes, flashcards and focus history? This cannot be undone.")) return;
    try {
      await clearAllLocalData();
      setTasks([]); setItems([]); setFlashcards([]); setFocusTotal(0); setFocusHistory({});
      setStatus("Study data removed from this browser.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not clear local data.");
    }
  }

  function listenToAnswer() {
    if (!("speechSynthesis" in window) || !aiAnswer) {
      setStatus("Text-to-speech is not supported by this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(aiAnswer.replace(/[#*_`$]/g, " "));
    utterance.lang = /[\u0980-\u09FF]/.test(aiAnswer) ? "bn-BD" : "en-US";
    utterance.rate = 0.95;
    utterance.onend = () => setTtsActive(false);
    utterance.onerror = () => setTtsActive(false);
    setTtsActive(true);
    setTtsPaused(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopListening() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setTtsActive(false);
    setTtsPaused(false);
  }

  function pauseListening() {
    if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setTtsPaused(true);
    }
  }

  function resumeListening() {
    if ("speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setTtsPaused(false);
    }
  }

  const dueCards = flashcards.filter((card) => clockNow > 0 && card.dueAt <= clockNow);
  const activeCard = dueCards.length ? dueCards[cardIndex % dueCards.length] : null;
  const upcomingTasks = tasks.filter((task) => !task.completed).slice(0, 4);
  const completeCount = tasks.filter((task) => task.completed).length;
  const progress = tasks.length ? Math.round(completeCount / tasks.length * 100) : 0;
  const weekActivity = Array.from({ length: 7 }, (_, index) => { const date = new Date(); date.setDate(date.getDate() - (6 - index)); const key = date.toISOString().slice(0, 10); return { key, label: new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date), minutes: focusHistory[key] || 0 }; });
  const chartMax = Math.max(60, ...weekActivity.map((day) => day.minutes));
  const activeTheme = themes.find((item) => item.id === theme) || themes[0];
  const isArmyTheme = theme.startsWith("army");
  const hasBtsStickers = hasBtsThemeStickers(theme);

  useEffect(() => {
    const title = view === "Dashboard" ? "Student OS — One platform. Every student’s academic life." : `${view} | Student OS`;
    const description = pageDescriptions[view];
    document.title = title;
    for (const [selector, content] of [
      ['meta[name="description"]', description],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', description],
    ]) {
      document.querySelector(selector)?.setAttribute("content", content);
    }
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", activeTheme.colors.background);
  }, [activeTheme.colors.background, view]);

  const feature = featureFor[view] || (view === "Exam Mode" ? "questions" : view === "Revision Centre" ? "questions" : "tutor");
  const aiTitle: Record<string, string> = { tutor: "Your personal tutor", explain: "Explain this material", summarize: "A clearer set of notes", questions: "Practice that sticks", notes: "Answers from your notes", doubt: "Let’s solve this together" };
  const aiDesc: Record<string, string> = { tutor: "Ask anything. We’ll take it one step at a time.", explain: "Upload a page, diagram or worksheet to unpack it together.", summarize: "Turn a dense chapter into focused revision notes.", questions: "Build a practice set from your class material.", notes: "Ask a question and get a grounded answer from the document you share.", doubt: "Show us where you got stuck. We’ll work through it together." };
  const isAiView = ["AI Study Companion", "AI Personal Tutor", "AI Question Generator", "AI Summarizer", "Ask My Notes", "AI Doubt Solver", "Exam Mode", "Revision Centre"].includes(view);
  if (!localStateLoaded) {
    return <main className="app-shell purple">
      <section className="page-content tool-page">
        <div className="surface module-placeholder">
          <div className="section-kicker">PRIVATE DEVICE STORAGE</div>
          <h2>{localStateError ? "Your local workspace could not be opened" : "Opening your local workspace…"}</h2>
          <p>{localStateError
            ? `${localStateError} Existing data has not been replaced.`
            : "Your tasks, notes, planner, focus history and flashcards are being loaded from this device."}</p>
          {localStateError && <button className="primary-btn" onClick={() => setLocalStateAttempt((attempt) => attempt + 1)}>
            Try again <Icon name="refresh" size={15}/>
          </button>}
        </div>
      </section>
    </main>;
  }

  return <div className={`app-shell ${theme}${activeTheme.category === "neutral" ? " light" : ""}`}>
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <div className="side-brand"><span className="brand-mark"><Icon name="spark" size={19}/></span><span>student<span>OS</span></span><button className="mobile-close icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><Icon name="close"/></button></div>
      <div className="workspace-label">YOUR WORKSPACE <span className="workspace-dot"/></div>
      <label className="nav-search"><Icon name="search" size={16}/><input placeholder="Find a tool…" value={query} onChange={(e) => setQuery(e.target.value)}/><kbd>⌘ K</kbd></label>
      <nav className="main-nav">{[...new Set(visibleNav.map((item) => item.group))].map((group) => <div className="nav-group" key={group}><div className="nav-caption">{group}</div>{visibleNav.filter((item) => item.group === group).map((item) => <button key={item.title} className={`nav-link ${view === item.title ? "active" : ""}`} data-tooltip={item.title} aria-label={item.title} onClick={() => { setView(item.title); const nextFeature=featureFor[item.title]; if(nextFeature)setAiFeature(nextFeature); if(item.title==="Exam Mode"||item.title==="Revision Centre")setAiFeature("questions"); setMenuOpen(false); setStatus(""); }}>{view === item.title && <i/>}<Icon name={item.icon}/><span>{item.title}</span>{["AI Question Generator", "Focus Mode"].includes(item.title) && <span className="nav-shortcut">↵</span>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom">
        <button className="profile-chip" onClick={() => setView("Profile and Settings")}><span className="avatar">S</span><span className="profile-text"><b>This device</b><small>Private workspace</small></span><Icon name="settings" size={16}/></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Icon name="menu"/></button><button className="sidebar-collapse icon-btn" onClick={() => setSidebarCollapsed((current) => { const next = !current; localStorage.setItem("student-os-sidebar-collapsed", String(next)); return next; })} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}><Icon name="menu"/></button><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>{view}</b></div><div className="top-actions"><button className="install-button" onClick={async () => { if (installPrompt) { const prompt = installPrompt as Event & { prompt?: () => Promise<void> }; await prompt.prompt?.(); setInstallPrompt(null); } else setStatus("To install, open your browser menu and choose ‘Install app’ or ‘Add to Home Screen’."); }}><Icon name="upload" size={15}/> Install app</button><button className="icon-btn theme-btn" onClick={openThemeStudio} aria-label="Open Theme Studio"><Icon name="palette"/></button><button className="icon-btn notification-btn" onClick={() => setView("Notifications")} aria-label="Notifications"><Icon name="bell"/></button><button className="top-avatar" onClick={() => setView("Profile and Settings")} aria-label="Profile">S</button></div></header>
      <div className="page-scroll">
        {status && <div className="status-toast"><Icon name="check" size={15}/>{status}<button onClick={() => setStatus("")} aria-label="Dismiss"><Icon name="close" size={14}/></button></div>}
        {view === "Dashboard" && <div className="page-content dashboard-page">
          <div className="page-heading dashboard-heading"><div><div className="eyebrow"><span className="live-dot"/>{dayLabel().toUpperCase()}</div><h1>{isArmyTheme ? "Welcome, ARMY" : "Good morning"} <span className="wave">{isArmyTheme ? "♡" : "✳"}</span></h1><p>A little progress today adds up to a lot over time.</p></div><button className="primary-btn" onClick={() => setView("Study Planner")}><Icon name="plus" size={16}/> Plan your day</button></div>
          <section className={`welcome-panel${hasBtsStickers ? " has-bts-stickers" : ""}${theme === "demon-slayer-tanjiro" ? " has-demon-slayer-stickers" : ""}`}>
            <div className="welcome-copy">
              <span className="welcome-tag"><Icon name="spark" size={14}/>{isArmyTheme ? "A LITTLE PURPLE MAGIC · 7 ALWAYS" : "YOUR AI STUDY COMPANION"}</span>
              <h2>{isArmyTheme ? <>Seven hearts, one purple sky.</> : <>What are you working<br/>through today?</>}</h2>
              <p>{isArmyTheme ? "Make today a little brighter, one study step at a time." : "Drop in a page, ask a question, or start with a plan."}</p>
              <button className="welcome-action" onClick={() => openAI("tutor", "AI Personal Tutor")}>Ask your tutor <Icon name="arrow" size={16}/></button>
            </div>
            <div className="welcome-orbit orbit-one"/>
            <div className="welcome-orbit orbit-two"/>
            <div className="welcome-sparkle">✳</div>
            <BtsThemeStickers themeId={theme}/>
            <DemonSlayerThemeStickers themeId={theme} placement="logo"/>
            <div className="welcome-cube"><Icon name="book" size={30}/><span>{isArmyTheme ? "♡ · 7 · ♡" : "LET’S LEARN"}</span></div>
            {isArmyTheme && <div className="army-welcome-mark" aria-hidden="true"><span>♡</span><span className="army-member-dots">{Array.from({ length: 7 }, (_, index) => <i key={index}/>)}</span><span>✦ 7 ✦ ♡</span></div>}
          </section>
          <div className="stats-grid"><article className="stat-card"><div className="stat-label">TASKS COMPLETED <span className="stat-icon violet"><Icon name="check" size={17}/></span></div><div className="stat-number">{completeCount}<small>/{tasks.length}</small></div><div className="stat-foot"><div className="mini-track"><i style={{ width: `${progress}%` }}/></div><span>{tasks.length ? `${progress}% done` : "Add your first task"}</span></div></article><article className="stat-card"><div className="stat-label">FOCUS THIS WEEK <span className="stat-icon blue"><Icon name="timer" size={17}/></span></div><div className="stat-number">{Math.floor(focusTotal / 60)}<small>h</small> {focusTotal % 60}<small>m</small></div><div className="stat-foot"><span>Tracked on this device</span></div></article><article className="stat-card"><div className="stat-label">SAVED MATERIALS <span className="stat-icon teal"><Icon name="folder" size={17}/></span></div><div className="stat-number">{items.length}<small> items</small></div><div className="stat-foot"><button className="text-button" onClick={() => setView("Document Library")}>Open library <Icon name="arrow" size={13}/></button></div></article></div>
          <div className="dashboard-grid">
            <section className="surface schedule-card">
              <div className="section-head">
                <div>
                  <div className="section-kicker">YOUR PLAN</div>
                  <h3>On your list <span className="count-pill">{tasks.filter((task) => !task.completed).length}</span></h3>
                </div>
                <button className="subtle-button" onClick={() => setView("To-do List")}>View all <Icon name="arrow" size={14}/></button>
              </div>
              {upcomingTasks.length ? (
                <div className="task-preview-list">
                  {upcomingTasks.map((task) => (
                    <button key={task.id} className="task-preview" onClick={() => setView("To-do List")}>
                      <span className="unchecked-circle"/>
                      <span className="task-preview-copy">
                        <b>{task.title}</b>
                        <TaskDeadline dueDate={task.dueDate} subject={task.subject} important={task.priority === "High"}/>
                      </span>
                      <span className={`priority-dot p-${task.priority.toLowerCase()}`} aria-label={`${task.priority} priority`}/>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <span className="empty-icon"><Icon name="calendar" size={21}/></span>
                  <b>Nothing on the list yet</b>
                  <span>Add a task to give your day a little structure.</span>
                  <button className="subtle-button" onClick={() => setView("Study Planner")}>Make a plan <Icon name="arrow" size={14}/></button>
                </div>
              )}
            </section>
            <section className="surface weekly-card">
              <div className="section-head">
                <div><div className="section-kicker">A LITTLE AT A TIME</div><h3>Your study rhythm</h3></div>
                <span className="range-label">This week</span>
              </div>
              <div className="chart-area">
                <div className="chart-y">
                  <span>{Math.ceil(chartMax/60)}h</span><span>{Math.round(chartMax/60*.75)}h</span><span>{Math.round(chartMax/60*.5)}h</span><span>{Math.round(chartMax/60*.25)}h</span><span>0</span>
                </div>
                <div className="chart-bars">
                  <div className="grid-line one"/><div className="grid-line two"/><div className="grid-line three"/>
                  {weekActivity.map((day)=><div className="bar-day" key={day.key} title={`${day.minutes} focus minutes`}><div className="bar-pair"><i style={{height:`${day.minutes ? Math.max(3,day.minutes/chartMax*100) : 0}%`}}/></div><span>{day.label}</span></div>)}
                  {!focusTotal&&<span className="chart-empty-note">Your focus sessions will show up here</span>}
                </div>
              </div>
              <div className="chart-legend"><span><i className="legend-a"/> Focus time</span><small>Based on sessions on this device</small></div>
            </section>
          </div>
          <section className="quick-section"><div className="section-head"><div><div className="section-kicker">READY WHEN YOU ARE</div><h3>Pick up where you need</h3></div><span className="quick-subtitle">Simple tools for your next step</span></div><div className="quick-grid"><button onClick={() => openAI("tutor", "AI Personal Tutor")} className="quick-card"><span className="quick-icon qi-purple"><Icon name="spark"/></span><b>Ask your tutor</b><small>Work through a tricky idea</small><Icon name="arrow" size={15} /></button><button onClick={() => openAI("summarize", "AI Summarizer")} className="quick-card"><span className="quick-icon qi-blue"><Icon name="file"/></span><b>Summarize a PDF</b><small>Get the key ideas, faster</small><Icon name="arrow" size={15} /></button><button onClick={() => openAI("questions", "AI Question Generator")} className="quick-card"><span className="quick-icon qi-amber"><Icon name="brain"/></span><b>Generate questions</b><small>Practice with your material</small><Icon name="arrow" size={15} /></button><button onClick={() => openAI("notes", "Ask My Notes")} className="quick-card"><span className="quick-icon qi-teal"><Icon name="search"/></span><b>Ask your notes</b><small>Find a clear answer in a page</small><Icon name="arrow" size={15} /></button></div></section>
          {items.length > 0 && <section className="surface recent-card"><div className="section-head"><div><div className="section-kicker">PICK UP AGAIN</div><h3>Recently saved</h3></div><button className="subtle-button" onClick={() => setView("Document Library")}>Open library <Icon name="arrow" size={14}/></button></div><div className="recent-row">{items.slice(0,3).map((item) => <button key={item.id} className="recent-item" onClick={() => { setAiAnswer(item.content); setView("Document Library"); }}><span className="recent-file"><Icon name="file"/></span><span><b>{item.title}</b><small>{item.kind} · Saved notes</small></span><Icon name="arrow" size={15}/></button>)}</div></section>}
          <section className="dashboard-theme-shortcut" aria-label="Personalize Student OS">
            <span className="dashboard-theme-icon"><Icon name="palette" size={21}/></span>
            <span className="dashboard-theme-copy"><b>Make Student OS yours</b><small>Explore themes and personalize your study space.</small></span>
            <span className="dashboard-theme-swatches" aria-label={`Current theme: ${activeTheme.name}`}>
              {[activeTheme.colors.background, activeTheme.colors.surface, activeTheme.colors.accent, activeTheme.colors.secondary].map((color, index) => <i key={index} style={{ backgroundColor: color }} />)}
            </span>
            <button type="button" className="primary-btn" onClick={openThemeStudio}>Explore Themes <Icon name="arrow" size={15}/></button>
            <DemonSlayerThemeStickers themeId={theme} placement="muichiro"/>
          </section>
          <footer className="page-footer"><span>STUDENT OS <i>·</i> A LITTLE PROGRESS GOES A LONG WAY</span><button onClick={() => setView("Profile and Settings")}>Privacy &amp; settings</button><DemonSlayerThemeStickers themeId={theme} placement="giyu"/></footer>
        </div>}

        {isAiView && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow"><span className="live-dot"/> AI STUDY SPACE</div><h1>{view}</h1><p>{aiDesc[feature] || "A little support for the next step in your learning."}</p></div></div>
          <div className="ai-layout"><section className="surface ai-panel"><div className="panel-top"><div className="panel-avatar"><Icon name="spark" size={18}/></div><div><b>{aiTitle[aiFeature]}</b><small>Grounded in what you share</small></div><span className="secure-label"><i/> NOT SAVED</span></div>
            {view === "AI Personal Tutor" && <AotThemeStickers themeId={theme} placement="tutor-levi"/>}
            {(view === "Exam Mode" || view === "Revision Centre") && <AotThemeStickers themeId={theme} placement="exam-eren"/>}
            <form onSubmit={runAI} className="ai-form"><div className="ai-prompt-label">{aiFeature === "questions" ? "WHAT SHOULD WE PRACTICE?" : aiFeature === "summarize" ? "WHAT SHOULD WE SUMMARIZE?" : aiFeature === "notes" ? "ASK A QUESTION ABOUT YOUR NOTES" : aiFeature === "explain" ? "WHAT SHOULD WE EXPLAIN?" : "WHAT’S ON YOUR MIND?"}</div><textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder={aiFeature === "questions" ? "e.g. Make 8 practice questions about photosynthesis, with an answer key…" : aiFeature === "summarize" ? "e.g. Summarize chapter 4 and highlight the formulas I should remember…" : aiFeature === "notes" ? "e.g. What does the author mean by natural selection?" : "e.g. Can you explain how quadratic equations work?"} rows={4}/>
              <VoiceInput value={aiPrompt} onChange={setAiPrompt}/>
              <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/gif,.pdf,.jpg,.jpeg,.png,.webp,.gif" className="file-input" onChange={(e) => setAiFile(e.target.files?.[0] || null)}/>
              {aiFile ? <div className="attached-file"><span className="attached-icon"><Icon name={aiFile.type === "application/pdf" ? "file" : "upload"} size={17}/></span><span><b>{aiFile.name}</b><small>{(aiFile.size / 1024 / 1024).toFixed(2)} MB · ready to attach</small></span><button type="button" className="icon-btn" onClick={() => { setAiFile(null); if (fileRef.current) fileRef.current.value = ""; }} aria-label="Remove file"><Icon name="close" size={15}/></button></div> : <button type="button" className="upload-zone" onClick={() => fileRef.current?.click()} onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{e.preventDefault();const selected=e.dataTransfer.files[0];if(selected)setAiFile(selected);}}><span className="upload-zone-icon"><Icon name="upload" size={18}/></span><span><b>Drop in a page, photo or PDF</b><small>Click to browse · PDF or image · up to 15 MB</small></span><span className="browse-label">Browse</span></button>}
              {aiError && <div className="inline-error">{aiError}</div>}<div className="ai-actions"><span><Icon name="settings" size={14}/> Files are processed only for this request and are not saved by Student OS.</span><button className="primary-btn" disabled={aiBusy || (!aiPrompt.trim() && !aiFile)}>{aiBusy ? <><span className="spinner"/> Thinking…</> : <>Let’s work on it <Icon name="arrow" size={15}/></>}</button></div>
            </form>
          </section><aside className="ai-side"><div className="surface ai-tip"><span className="tip-icon"><Icon name="spark" size={17}/></span><div className="section-kicker">A USEFUL LITTLE TIP</div><h3>Share what you’re looking at.</h3><p>A photo of a problem, a page from your notes, or a quick description all make a great starting point.</p><div className="tip-divider"/><div className="tip-trust"><Icon name="settings" size={15}/><span>AI responses can make mistakes. Double-check important details.</span></div>{view === "AI Personal Tutor" && <AotThemeStickers themeId={theme} placement="tutor-eren"/>}</div><div className="surface ai-mode-list"><div className="section-kicker">JUMP TO A TOOL</div>{[["tutor","Personal tutor","book"],["explain","Explain a page","book"],["summarize","Summarize notes","file"],["questions","Practice questions","brain"],["doubt","Solve a doubt","help"]].map(([id,label,icon])=><button key={id} className={aiFeature===id?"selected":""} onClick={()=>openAI(id, id==="tutor"||id==="explain"?"AI Personal Tutor":id==="summarize"?"AI Summarizer":id==="questions"?"AI Question Generator":"AI Doubt Solver")}><Icon name={icon} size={16}/>{label}<Icon name="arrow" size={14}/></button>)}</div></aside></div>
          {aiAnswer && <section className="surface answer-panel"><div className="section-head"><div><div className="section-kicker">YOUR STUDY NOTES</div><h3>Here’s a place to start</h3></div><button className="save-button" onClick={saveAnswer}><Icon name="folder" size={15}/> Save to library</button></div><div className="answer-content"><AIAnswer content={aiAnswer}/></div><div className="answer-foot"><span><Icon name="spark" size={14}/> {answerProvider} · check important details</span><div className="tts-actions"><button className="text-button" onClick={listenToAnswer}>Listen</button>{ttsActive&&<button className="text-button" onClick={ttsPaused?resumeListening:pauseListening}>{ttsPaused?"Resume":"Pause"}</button>}<button className="text-button" onClick={ttsActive ? stopListening : listenToAnswer}>{ttsActive ? "Stop" : "Replay"}</button><button className="text-button" onClick={()=>openAI(aiFeature,view)}>Ask a follow-up <Icon name="arrow" size={13}/></button></div></div></section>}
          <div className="tool-footnote">You can upload a PDF or photo to generate questions, summarize it, or get a step-by-step explanation. Files are processed for this request and are not saved unless you choose to save the generated notes.</div>
        </div>}

        {view === "Study Planner" && <Timetable/>}

        {view === "To-do List" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> YOUR WEEK, IN VIEW</div>
                <h1>A list that feels doable</h1>
                <p>Keep the next step in sight. Your list stays private on this device.</p>
              </div>
              <span className="count-pill large-count">{tasks.filter((t)=>!t.completed).length} open</span>
            </div>
            <div className="planner-layout">
              <section className="surface task-manager">
                <div className="section-head">
                  <div><div className="section-kicker">A FRESH START</div><h3>Add a study task</h3></div>
                </div>
                <form className="task-form" onSubmit={addTask}>
                  <label>What would you like to do?<input value={taskTitle} onChange={(e)=>setTaskTitle(e.target.value)} placeholder="e.g. Review biology chapter 3" required maxLength={180}/></label>
                  <div className="task-form-row">
                    <label>Subject<input value={taskSubject} onChange={(e)=>setTaskSubject(e.target.value)} placeholder="e.g. Biology" maxLength={60}/></label>
                    <label>Due date<input type="date" value={taskDate} onChange={(e)=>setTaskDate(e.target.value)}/></label>
                    <label>Priority<select value={taskPriority} onChange={(e)=>setTaskPriority(e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></label>
                  </div>
                  {taskError && <div className="inline-error">{taskError}</div>}
                  <button className="primary-btn" type="submit"><Icon name="plus" size={16}/> Add to my plan</button>
                </form>
              </section>
              <section className="surface all-tasks">
                <div className="section-head">
                  <div><div className="section-kicker">YOUR TASKS</div><h3>In your plan</h3></div>
                  <span className="range-label">{completeCount} completed</span>
                </div>
                {tasks.length ? (
                  <div className="full-task-list">
                    {tasks.map((task)=>(
                      <div key={task.id} className={`full-task ${task.completed?"done":""}`}>
                        <button className={`task-check ${task.completed?"checked":""}`} onClick={()=>toggleTask(task)} aria-label={task.completed?"Mark incomplete":"Complete task"}>{task.completed&&<Icon name="check" size={14}/>}</button>
                        <div className="full-task-copy">
                          <b>{task.title}</b>
                          <TaskDeadline dueDate={task.dueDate} subject={task.subject}/>
                        </div>
                        <span className={`priority-label pr-${task.priority.toLowerCase()}`}>{task.priority}</span>
                        <button className="icon-btn task-delete" onClick={()=>removeTask(task.id)} aria-label="Delete task"><Icon name="trash" size={15}/></button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon"><Icon name="check"/></span>
                    <b>Your plan is ready when you are</b>
                    <span>Add the first task above and it will show up here.</span>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {view === "Focus Mode" && <div className="page-content tool-page focus-page">
          <div className="page-heading tool-heading">
            <div><div className="eyebrow"><span className="live-dot"/> FOCUS MODE</div><h1>Make space to focus</h1><p>Choose how long to study, then begin when you’re ready.</p></div>
          </div>
          <section className={`surface focus-panel${timerRunning ? " focus-panel-active" : ""}`}>
            <div className="focus-orbit">
              <div className="focus-ring">
                <div className="focus-inner">
                  <span>{isBreak ? "BREAK TIME" : timerRunning ? "FOCUS SESSION" : "READY WHEN YOU ARE"}</span>
                  <strong>{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</strong>
                  <small>{isBreak ? "TIME TO RESET" : timerRunning ? `${focusSession?.durationMinutes ?? focusMinutes} MINUTES` : "MINUTES OF FOCUS"}</small>
                </div>
              </div>
            </div>
            <div className="focus-controls">
              <div className="section-kicker">{timerRunning ? "YOU’RE DOING GREAT" : "HOW LONG WOULD YOU LIKE TO STUDY?"}</div>
              {timerRunning ? (
                <p className="focus-active-copy">
                  Your {focusSession?.durationMinutes ?? focusMinutes}-minute session is underway. Stay with one thing at a time.
                </p>
              ) : (
                <>
                  <div className="duration-choices">
                    {[25, 50].map((minutes) => (
                      <button
                        key={minutes}
                        className={focusMinutes === minutes ? "picked" : ""}
                        onClick={() => chooseFocusDuration(minutes)}
                      >
                        {minutes}<small>min</small>
                      </button>
                    ))}
                  </div>
                  <label className="custom-focus">
                    Custom
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={focusMinutes}
                      onChange={(event) => {
                        const minutes = Math.max(1, Math.min(180, Number(event.target.value) || 1));
                        chooseFocusDuration(minutes);
                      }}
                    />
                    <span>min</span>
                  </label>
                  <div className="break-setting">
                    <span>Break after session</span>
                    <select
                      value={breakMinutes}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (focusSession?.phase === "break" && Capacitor.getPlatform() === "android") {
                          void NativeFocus.stopFocusSession({ sessionId: focusSession.id }).catch((error: unknown) => {
                            setStatus(error instanceof Error ? `Could not stop Android focus protections: ${error.message}` : "Could not stop Android focus protections.");
                          });
                          setFocusSession(null);
                        }
                        setBreakMinutes(value);
                        if (isBreak) setSeconds(value * 60);
                      }}
                    >
                      <option value={5}>5 minutes</option>
                      <option value={10}>10 minutes</option>
                      <option value={15}>15 minutes</option>
                    </select>
                  </div>
                </>
              )}
              <button className="primary-btn focus-start" onClick={() => void toggleFocusTimer()}>
              {timerRunning ? `Pause ${isBreak ? "break" : "session"}` : isBreak ? "Start break" : focusSession ? "Resume focusing" : "Start Focusing"}
                <Icon name={timerRunning ? "check" : "arrow"} size={16}/>
              </button>
              {focusSession && <button className="focus-end-session" onClick={() => void stopFocusTimer()}>End Session</button>}
            </div>
          </section>
          <FocusDeviceControls
            sessionId={focusSession?.id || null}
            setupPrompt={focusSetupPrompt}
            onSessionEnded={handleNativeSessionEnded}
            onDismissPrompt={() => setFocusSetupPrompt(null)}
            onDndReady={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipDndPrompt: true });
            }}
            onBlockingReady={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipBlockingPrompt: true });
            }}
            onContinueWithoutDnd={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipDndPrompt: true });
            }}
            onContinueWithoutBlocking={() => {
              setFocusSetupPrompt(null);
              void toggleFocusTimer({ skipBlockingPrompt: true });
            }}
          />
          <div className="focus-summary">
            <span><Icon name="chart" size={16}/> <b>{Math.floor(focusTotal / 60)}h {focusTotal % 60}m</b> focused on this device</span>
            <span><Icon name="spark" size={16}/> A good place to start: <button onClick={() => setView("To-do List")}>{tasks.filter((task) => !task.completed)[0]?.title || "add one small task"}</button></span>
          </div>
        </div>}

        {view === "Smart Flashcards" && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow"><span className="live-dot"/> LITTLE AND OFTEN</div><h1>Smart flashcards</h1><p>Make a few cards and come back to them as you learn.</p></div><span className="count-pill large-count">{flashcards.length} cards</span></div><div className="flash-layout"><section className="surface flash-study"><AotThemeStickers themeId={theme} placement="flashcards-eren"/><div className="section-head"><div><div className="section-kicker">YOUR NEXT CARD</div><h3>{activeCard?`Card ${cardIndex%dueCards.length+1} of ${dueCards.length}`:"A fresh stack"}</h3></div><span className="range-label">Spaced review</span></div>{activeCard?<><button className={`flash-card ${cardRevealed?"revealed":""}`} onClick={()=>setCardRevealed(!cardRevealed)}><span className="section-kicker">{cardRevealed?"ANSWER":"QUESTION · TAP TO REVEAL"}</span><strong>{cardRevealed?activeCard.a:activeCard.q}</strong><small>{cardRevealed?"Tap to see the question":"Try to recall before you reveal"}</small></button>{cardRevealed&&<div className="review-buttons"><button onClick={()=>{setFlashcards(cards=>cards.map((c)=>c.id===activeCard?.id?{...c,dueAt:Date.now()+86400000,interval:1}:c));setCardIndex(i=>i+1);setCardRevealed(false);}}>Needs another look <small>Tomorrow</small></button><button onClick={()=>{setFlashcards(cards=>cards.map((c)=>c.id===activeCard?.id?{...c,dueAt:Date.now()+Math.max(4,c.interval*2)*86400000,interval:Math.max(4,c.interval*2)}:c));setCardIndex(i=>i+1);setCardRevealed(false);}}>I remembered <small>In a few days</small></button></div>}<button className="text-button" onClick={()=>{setCardIndex(i=>i+1);setCardRevealed(false);}}>Skip this card <Icon name="arrow" size={13}/></button></>:<div className="empty-state"><span className="empty-icon"><Icon name="layers"/></span><b>{flashcards.length?"You’re all caught up":"Nothing in your stack yet"}</b><span>{flashcards.length?"Next card is due "+new Date(Math.min(...flashcards.map((card)=>card.dueAt))).toLocaleDateString()+".":"Add a card on the right to begin a review."}</span></div>}</section><section className="surface flash-create"><div className="section-head"><div><div className="section-kicker">ADD A CARD</div><h3>Build your stack</h3></div></div><form className="auth-form" onSubmit={(e)=>{e.preventDefault();if(!flashQ.trim()||!flashA.trim())return;setFlashcards(cards=>[...cards,{id:crypto.randomUUID(),q:flashQ.trim(),a:flashA.trim(),dueAt:Date.now(),interval:1}]);setFlashQ("");setFlashA("");setStatus("Card added to your review stack.");}}><label>Front · question<textarea rows={3} value={flashQ} onChange={(e)=>setFlashQ(e.target.value)} placeholder="What should you remember?" required/></label><label>Back · answer<textarea rows={4} value={flashA} onChange={(e)=>setFlashA(e.target.value)} placeholder="The key idea, definition or formula…" required/></label><button className="primary-btn"><Icon name="plus" size={15}/> Add flashcard</button></form>{flashcards.length>0&&<button className="text-button clear-cards" onClick={()=>{if(confirm("Clear your flashcards on this device?"))setFlashcards([]);}}>Clear this stack <Icon name="trash" size={13}/></button>}</section></div><AotThemeStickers themeId={theme} placement="flashcards-sasha"/><div className="tool-footnote">Flashcards are saved on this device and use a simple expanding review interval. AI-generated cards are not included in this first release.</div></div>}

        {view === "Scholarship Finder" && <ScholarshipFinder/>}

        {view === "Document Library" && <DocumentLibrary
          items={items}
          onReadSavedNote={(item) => { setAiAnswer(item.content); setStatus(""); }}
          onDeleteSavedNote={(id) => setItems((current) => current.filter((item) => item.id !== id))}
          onUseForAI={(file) => {
            setAiFile(file);
            setAiFeature("notes");
            setAiPrompt("");
            setAiAnswer("");
            setAiError("");
            setView("Ask My Notes");
          }}
          savedNoteContent={aiAnswer}
          onCloseSavedNote={() => setAiAnswer("")}
        />}

        {view === "Performance Analytics" && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow"><span className="live-dot"/> YOUR ACTUAL PROGRESS</div><h1>A clearer picture</h1><p>These numbers come from the work you’ve logged in Student OS.</p></div></div><div className="stats-grid analytics-stats"><div className="stat-card"><div className="stat-label">TASKS FINISHED <span className="stat-icon violet"><Icon name="check"/></span></div><div className="stat-number">{completeCount}<small>/{tasks.length}</small></div><div className="stat-foot"><span>{tasks.length?`${progress}% completion so far`:"No tasks logged yet"}</span></div></div><div className="stat-card"><div className="stat-label">FOCUS TIME <span className="stat-icon blue"><Icon name="timer"/></span></div><div className="stat-number">{Math.floor(focusTotal/60)}<small>h</small> {focusTotal%60}<small>m</small></div><div className="stat-foot"><span>Saved on this device</span></div></div><div className="stat-card"><div className="stat-label">SAVED NOTES <span className="stat-icon teal"><Icon name="folder"/></span></div><div className="stat-number">{items.length}</div><div className="stat-foot"><span>In your private library</span></div></div></div><section className="surface analytics-note"><span className="quick-icon qi-purple"><Icon name="chart"/></span><h3>Your story is still unfolding.</h3><p>As you check off tasks and focus, your real progress will take shape here. We don’t fill in scores or study hours you haven’t logged.</p><button className="subtle-button" onClick={()=>setView("Focus Mode")}>Start a focus session <Icon name="arrow" size={14}/></button></section></div>}

        {view === "Profile and Settings" && (
          <div className="page-content tool-page">
            <div className="page-heading tool-heading">
              <div>
                <div className="eyebrow"><span className="live-dot"/> PRIVATE ON THIS DEVICE</div>
                <h1>Settings &amp; privacy</h1>
                <p>Your study data stays in this browser unless you choose to save a backup.</p>
              </div>
            </div>
            <div className="settings-layout">
              <section className="surface settings-card">
                <div className="section-head">
                  <div><div className="section-kicker">DEVICE STORAGE</div><h3>Your private workspace</h3></div>
                </div>
                <div className="settings-profile">
                  <span className="avatar large-avatar">S</span>
                  <div><b>This device</b><small>No account or sign-in required</small></div>
                </div>
                <AotThemeStickers themeId={theme} placement="profile-eren"/>
                <div className="settings-row">
                  <span><b>Monthly AI allowance</b><small>Everyone shares the server’s monthly AI allowance. Provider keys stay on the server.</small></span>
                  <span className="pill-tag">{aiMonthlyRemaining} of {aiMonthlyLimit} remaining this month</span>
                </div>
                <div className="settings-row">
                  <span><b>Saved notes</b><small>Private to this browser and included in your device backup.</small></span>
                  <span className="pill-tag">{items.length} items</span>
                </div>
                <BackupManager onStatus={setStatus}/>
                <ThemeStudio
                  themes={themes}
                  selectedId={selectedThemeId}
                  category={themeCategory}
                  onCategoryChange={setThemeCategory}
                  onSelect={selectTheme}
                />
                <AotThemeStickers themeId={theme} placement="theme-eren"/>
                <div className="settings-row danger-row">
                  <span><b>Clear this device</b><small>Permanently remove local study data from this browser.</small></span>
                  <div className="demon-slayer-alert-actions">
                    <DemonSlayerThemeStickers themeId={theme} placement="nezuko"/>
                    <button className="danger-button" onClick={clearLocalData}>Clear data</button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
        {!["Dashboard","To-do List","Study Planner","Focus Mode","Smart Flashcards","Document Library","Performance Analytics","Profile and Settings",...Object.keys(featureFor),"Exam Mode","Revision Centre"].includes(view) && <div className="page-content tool-page"><div className="page-heading tool-heading"><div><div className="eyebrow"><span className="live-dot"/> YOUR STUDENT SPACE</div><h1>{view}</h1><p>A thoughtful place to keep your academic life moving.</p></div></div><section className="surface module-placeholder"><span className="quick-icon qi-purple"><Icon name={view==="Notifications"?"bell":view==="Syllabus Tracker"?"list":"users"} size={20}/></span><div className="section-kicker">IN YOUR STUDENT OS</div><h2>{view==="Syllabus Tracker"?"Keep the bigger picture in view":view==="Notifications"?"A little quiet helps you focus":"Better learning happens together"}</h2><p>{view==="Syllabus Tracker"?"Your study tasks and saved materials are ready to organise. Dedicated chapter-by-chapter progress tracking is not enabled in this first release.":view==="Notifications"?"You’ll see account and AI status messages here. Scheduled reminders and push notifications are not enabled yet.":"Student OS is designed to work well solo. Shared study groups and community features are not enabled in this release."}</p><div className="placeholder-actions"><button className="primary-btn" onClick={()=>setView("Study Planner")}>Open your planner <Icon name="arrow" size={15}/></button><button className="subtle-button" onClick={()=>setView("Dashboard")}>Back to dashboard</button></div></section></div>}
        <div className="mobile-bottom-nav">{[["Dashboard","grid"],["To-do List","check"],["Focus Mode","timer"],["AI Study Companion","spark"]].map(([v,icon])=><button className={view===v?"on":""} key={v} onClick={()=>{setView(v as View);if(v==="AI Study Companion")openAI("tutor","AI Study Companion");}}><Icon name={icon} size={19}/><span>{v==="AI Study Companion"?"Tutor":v==="To-do List"?"Tasks":v}</span></button>)}<button onClick={()=>setMenuOpen(true)}><Icon name="menu" size={19}/><span>More</span></button></div>
      </div>
    </main>
    {view === "Dashboard" && <DemonSlayerThemeStickers themeId={theme} placement="peeking"/>}
    {view !== "Dashboard" && <AotThemeStickers themeId={theme} placement="footer"/>}
    {menuOpen && <button aria-label="Close menu overlay" className="menu-scrim" onClick={()=>setMenuOpen(false)}/>}
    {themeTransition && (
      <ThemeTransitionOverlay
        key={themeTransition.token}
        transition={themeTransition}
        onComplete={completeThemeTransition}
      />
    )}
  </div>;
}
