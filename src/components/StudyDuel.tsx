"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { AuthUserSummary } from "@/components/StudentProfileModal";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { makeSafeId } from "@/lib/safe-id";

type DuelRow = {
  code: string;
  host_id: string;
  host_name: string;
  host_focus: number;
  host_tasks: number;
  host_cards: number;
  host_quiz_score: number;
  guest_id: string | null;
  guest_name: string | null;
  guest_focus: number;
  guest_tasks: number;
  guest_cards: number;
  guest_quiz_score: number;
  created_at: string;
  updated_at: string;
};

type PairedQuestion = {
  id: string;
  senderId: string;
  senderName: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  sentAt: string;
};

type LiveChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
};

type Props = {
  authUser: AuthUserSummary | null;
  myName: string;
  focusMinutes: number;
  tasksDone: number;
  cardsReviewed: number;
  onStatus?: (message: string) => void;
};

const QUICK_QUESTIONS: Omit<PairedQuestion, "id" | "senderId" | "senderName" | "sentAt">[] = [
  {
    prompt: "Which organelle is known as the powerhouse of the cell?",
    options: ["Nucleus", "Mitochondria", "Ribosome", "Golgi apparatus"],
    correctIndex: 1,
  },
  {
    prompt: "What is the time complexity of binary search on a sorted array?",
    options: ["O(n)", "O(n log n)", "O(log n)", "O(1)"],
    correctIndex: 2,
  },
  {
    prompt: "What is the derivative of sin(x) with respect to x?",
    options: ["-sin(x)", "cos(x)", "-cos(x)", "tan(x)"],
    correctIndex: 1,
  },
  {
    prompt: "Which gas makes up roughly 78% of Earth's atmosphere?",
    options: ["Oxygen", "Carbon dioxide", "Argon", "Nitrogen"],
    correctIndex: 3,
  },
  {
    prompt: "In HTTP, which status code means 'Unauthorized'?",
    options: ["400", "401", "403", "404"],
    correctIndex: 1,
  },
  {
    prompt: "What is the SI unit of electrical resistance?",
    options: ["Volt", "Ampere", "Ohm", "Watt"],
    correctIndex: 2,
  },
];

function computeXp(focus: number, tasks: number, cards: number, quizScore: number): number {
  return focus * 2 + tasks * 15 + cards * 5 + quizScore;
}

function makeShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i += 1) out += chars[bytes[i] % chars.length];
  } else {
    for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "").slice(0, 6);
}

export default function StudyDuel({
  authUser,
  myName,
  focusMinutes,
  tasksDone,
  cardsReviewed,
  onStatus,
}: Props) {
  const [tab, setTab] = useState<"host" | "join">("host");
  const [joinInput, setJoinInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [duels, setDuels] = useState<DuelRow[]>([]);
  const [activeCode, setActiveCode] = useState("");
  const [realtimeReady, setRealtimeReady] = useState(false);

  // Live chat state
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Question pairing state
  const [activeQuestion, setActiveQuestion] = useState<PairedQuestion | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answeredQuestionIds, setAnsweredQuestionIds] = useState<string[]>([]);
  const [showCustomQn, setShowCustomQn] = useState(false);
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [qCorrect, setQCorrect] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);

  const loadMyDuels = useCallback(async () => {
    if (!authUser || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const { data, error: loadErr } = await supabase
      .from("study_duels")
      .select("*")
      .or(`host_id.eq.${authUser.id},guest_id.eq.${authUser.id}`)
      .order("updated_at", { ascending: false })
      .limit(12);
    if (!loadErr && data) {
      const rows = data as DuelRow[];
      setDuels(rows);
      setActiveCode((curr) => (curr && rows.some((r) => r.code === curr) ? curr : rows[0]?.code || ""));
    }
  }, [authUser]);

  useEffect(() => {
    void loadMyDuels();
  }, [loadMyDuels]);

  const activeDuel = useMemo(
    () => duels.find((d) => d.code === activeCode) || null,
    [duels, activeCode],
  );

  // Subscribe to Supabase Realtime broadcast channel for the active 6-char room.
  useEffect(() => {
    if (!authUser || !activeCode || !isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(`study-duel-${activeCode}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;
    setRealtimeReady(false);

    channel
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const msg = payload as LiveChatMessage;
        if (!msg?.id || !msg?.text) return;
        setMessages((curr) => (curr.some((m) => m.id === msg.id) ? curr : [...curr, msg]));
      })
      .on("broadcast", { event: "question" }, ({ payload }) => {
        const q = payload as PairedQuestion;
        if (!q?.id || !q?.prompt || !Array.isArray(q.options)) return;
        setActiveQuestion(q);
        setSelectedOption(null);
        onStatus?.(`${q.senderName} sent you a paired question!`);
      })
      .on("broadcast", { event: "sync" }, () => {
        void loadMyDuels();
      })
      .subscribe((status) => {
        setRealtimeReady(status === "SUBSCRIBED");
      });

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
      setRealtimeReady(false);
    };
  }, [authUser, activeCode, loadMyDuels, onStatus]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function broadcast(event: string, payload: Record<string, unknown>) {
    try {
      await channelRef.current?.send({ type: "broadcast", event, payload });
    } catch {
      // Non-fatal: DB sync remains available.
    }
  }

  async function handleCreateRoom() {
    if (!authUser || !isSupabaseConfigured()) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const code = makeShortCode();
      const { data, error: insErr } = await supabase
        .from("study_duels")
        .insert({
          code,
          host_id: authUser.id,
          host_name: (myName || authUser.displayName || "Student").slice(0, 40),
          host_focus: Math.max(0, Math.round(focusMinutes)),
          host_tasks: Math.max(0, Math.round(tasksDone)),
          host_cards: Math.max(0, Math.round(cardsReviewed)),
        })
        .select("*")
        .single();
      if (insErr) throw insErr;
      const row = data as DuelRow;
      setDuels((curr) => [row, ...curr.filter((d) => d.code !== row.code)]);
      setActiveCode(row.code);
      setMessages([]);
      setActiveQuestion(null);
      onStatus?.(`Room ${formatCode(row.code)} created! Share this 6-character code with your friend.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create room. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    if (!authUser || !isSupabaseConfigured()) return;
    setError("");
    const code = normalizeCode(joinInput);
    if (code.length !== 6) {
      setError("Enter the 6-character code (like K7M-4P2).");
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: existing, error: fetchErr } = await supabase
        .from("study_duels")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) {
        setError(`Room ${formatCode(code)} was not found. Double-check the code with your friend.`);
        return;
      }
      const row = existing as DuelRow;
      if (row.host_id === authUser.id) {
        setActiveCode(row.code);
        setJoinInput("");
        onStatus?.(`Opened your room ${formatCode(row.code)}.`);
        return;
      }
      if (row.guest_id && row.guest_id !== authUser.id) {
        setError("That room already has two players connected.");
        return;
      }
      const { data: updated, error: updErr } = await supabase
        .from("study_duels")
        .update({
          guest_id: authUser.id,
          guest_name: (myName || authUser.displayName || "Student").slice(0, 40),
          guest_focus: Math.max(0, Math.round(focusMinutes)),
          guest_tasks: Math.max(0, Math.round(tasksDone)),
          guest_cards: Math.max(0, Math.round(cardsReviewed)),
          updated_at: new Date().toISOString(),
        })
        .eq("code", code)
        .select("*")
        .single();
      if (updErr) throw updErr;
      const joined = updated as DuelRow;
      setDuels((curr) => [joined, ...curr.filter((d) => d.code !== joined.code)]);
      setActiveCode(joined.code);
      setJoinInput("");
      setMessages([]);
      setActiveQuestion(null);
      onStatus?.(`Connected with ${joined.host_name} in room ${formatCode(joined.code)}!`);
      window.setTimeout(() => void broadcast("sync", { code }), 350);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not join room.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSyncStats(bonusQuizXp = 0) {
    if (!authUser || !activeDuel || !isSupabaseConfigured()) return;
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const isHost = activeDuel.host_id === authUser.id;
      const patch = isHost
        ? {
            host_name: (myName || authUser.displayName || "Student").slice(0, 40),
            host_focus: Math.max(0, Math.round(focusMinutes)),
            host_tasks: Math.max(0, Math.round(tasksDone)),
            host_cards: Math.max(0, Math.round(cardsReviewed)),
            host_quiz_score: activeDuel.host_quiz_score + bonusQuizXp,
            updated_at: new Date().toISOString(),
          }
        : {
            guest_name: (myName || authUser.displayName || "Student").slice(0, 40),
            guest_focus: Math.max(0, Math.round(focusMinutes)),
            guest_tasks: Math.max(0, Math.round(tasksDone)),
            guest_cards: Math.max(0, Math.round(cardsReviewed)),
            guest_quiz_score: activeDuel.guest_quiz_score + bonusQuizXp,
            updated_at: new Date().toISOString(),
          };
      const { data, error: updErr } = await supabase
        .from("study_duels")
        .update(patch)
        .eq("code", activeDuel.code)
        .select("*")
        .single();
      if (updErr) throw updErr;
      const updated = data as DuelRow;
      setDuels((curr) => [updated, ...curr.filter((d) => d.code !== updated.code)]);
      await broadcast("sync", { code: activeDuel.code });
      if (bonusQuizXp === 0) onStatus?.("Live scores synced with your friend.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sync scores.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendChat(event: FormEvent) {
    event.preventDefault();
    if (!authUser || !activeDuel) return;
    const text = draft.trim();
    if (!text) return;
    const msg: LiveChatMessage = {
      id: makeSafeId("msg"),
      senderId: authUser.id,
      senderName: myName || authUser.displayName || "Student",
      text: text.slice(0, 400),
      sentAt: new Date().toISOString(),
    };
    setMessages((curr) => [...curr, msg]);
    setDraft("");
    await broadcast("chat", msg);
  }

  async function sendPairedQuestion(q: Omit<PairedQuestion, "id" | "senderId" | "senderName" | "sentAt">) {
    if (!authUser || !activeDuel) return;
    const full: PairedQuestion = {
      ...q,
      id: makeSafeId("qn"),
      senderId: authUser.id,
      senderName: myName || authUser.displayName || "Student",
      sentAt: new Date().toISOString(),
    };
    setActiveQuestion(full);
    setSelectedOption(null);
    await broadcast("question", full);
    onStatus?.("Paired question sent live to your friend!");
  }

  async function handleSendCustomQuestion(event: FormEvent) {
    event.preventDefault();
    const cleanedOptions = qOptions.map((o) => o.trim()) as [string, string, string, string];
    if (!qPrompt.trim() || cleanedOptions.some((o) => !o)) {
      setError("Fill in the question and all 4 answer choices.");
      return;
    }
    setError("");
    await sendPairedQuestion({
      prompt: qPrompt.trim().slice(0, 200),
      options: cleanedOptions,
      correctIndex: qCorrect,
    });
    setQPrompt("");
    setQOptions(["", "", "", ""]);
    setQCorrect(0);
    setShowCustomQn(false);
  }

  async function handleAnswerQuestion(idx: number) {
    if (!activeQuestion || !authUser || answeredQuestionIds.includes(activeQuestion.id)) return;
    setSelectedOption(idx);
    setAnsweredQuestionIds((curr) => [...curr, activeQuestion.id]);
    const isCorrect = idx === activeQuestion.correctIndex;
    if (isCorrect) {
      onStatus?.("Correct answer! +25 bonus Duel XP earned!");
      await handleSyncStats(25);
    } else {
      onStatus?.(`Not quite — correct answer was ${String.fromCharCode(65 + activeQuestion.correctIndex)}.`);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(formatCode(code));
      onStatus?.(`Code ${formatCode(code)} copied!`);
    } catch {
      onStatus?.("Copy failed — select the code manually.");
    }
  }

  async function removeRoom(code: string) {
    if (!authUser || !isSupabaseConfigured()) return;
    if (!window.confirm(`Remove room ${formatCode(code)}?`)) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.from("study_duels").delete().eq("code", code).eq("host_id", authUser.id);
    setDuels((curr) => curr.filter((d) => d.code !== code));
    if (activeCode === code) setActiveCode("");
  }

  // Signed-in members only gate
  if (!authUser) {
    const myLocalXp = computeXp(focusMinutes, tasksDone, cardsReviewed, 0);
    return (
      <div className="page-content tool-page">
        <div className="page-heading tool-heading">
          <div>
            <div className="eyebrow">MEMBERS-ONLY COMMUNITY</div>
            <h1>Study Duel &amp; Pairing</h1>
            <p>Connect with a friend using a short 6-character code, chat live, and battle with paired questions.</p>
          </div>
          <span className="pill-tag">Your XP: {myLocalXp}</span>
        </div>
        <section className="surface duel-lock-card">
          <div className="duel-lock-badge">Signed-in members only</div>
          <h2>Sign in to connect with a friend</h2>
          <p>
            To keep rooms private and stop spam, only signed-in Student OS members can create or join live 6-character rooms, chat, and play Question Pairing.
          </p>
          <div className="duel-code-actions">
            <Link href="/login?next=/student-community" className="primary-btn" style={{ textDecoration: "none" }}>
              Sign in / Create account
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const isHost = activeDuel ? activeDuel.host_id === authUser.id : true;
  const myFocus = activeDuel ? (isHost ? activeDuel.host_focus : activeDuel.guest_focus) : focusMinutes;
  const myTasks = activeDuel ? (isHost ? activeDuel.host_tasks : activeDuel.guest_tasks) : tasksDone;
  const myCards = activeDuel ? (isHost ? activeDuel.host_cards : activeDuel.guest_cards) : cardsReviewed;
  const myQuiz = activeDuel ? (isHost ? activeDuel.host_quiz_score : activeDuel.guest_quiz_score) : 0;
  const myXp = computeXp(myFocus, myTasks, myCards, myQuiz);

  const oppName = activeDuel
    ? isHost
      ? activeDuel.guest_name || "Waiting for friend…"
      : activeDuel.host_name
    : "";
  const oppFocus = activeDuel ? (isHost ? activeDuel.guest_focus : activeDuel.host_focus) : 0;
  const oppTasks = activeDuel ? (isHost ? activeDuel.guest_tasks : activeDuel.host_tasks) : 0;
  const oppCards = activeDuel ? (isHost ? activeDuel.guest_cards : activeDuel.host_cards) : 0;
  const oppQuiz = activeDuel ? (isHost ? activeDuel.guest_quiz_score : activeDuel.host_quiz_score) : 0;
  const oppXp = activeDuel ? computeXp(oppFocus, oppTasks, oppCards, oppQuiz) : 0;
  const mySharePct = Math.round((myXp / Math.max(1, myXp + oppXp)) * 100);
  const friendJoined = Boolean(activeDuel?.guest_id);

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">LIVE 1v1 STUDY ROOM</div>
          <h1>Study Duel &amp; Pairing</h1>
          <p>Short 6-character code, instant live chat, real-time XP scoreboard, and head-to-head Question Pairing.</p>
        </div>
        <span className="pill-tag">Your XP: {myXp}</span>
      </div>

      <div className="duel-grid">
        <section className="surface duel-card">
          <div className="duel-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "host"} className={tab === "host" ? "active" : ""} onClick={() => setTab("host")}>
              Create room
            </button>
            <button type="button" role="tab" aria-selected={tab === "join"} className={tab === "join" ? "active" : ""} onClick={() => setTab("join")}>
              Join with code
            </button>
          </div>

          {error && <div className="inline-error">{error}</div>}

          {tab === "host" ? (
            <div className="duel-body">
              <p className="duel-copy">
                Generate a short <strong>6-character code</strong>. Your friend simply types it under <strong>Join with code</strong> to connect instantly.
              </p>
              <button type="button" className="primary-btn" disabled={busy} onClick={() => void handleCreateRoom()}>
                {busy ? "Creating…" : "Create 6-char room code"}
              </button>
              {activeDuel && (
                <div className="duel-code-box">
                  <small className="duel-code-label">Share this code with your friend</small>
                  <div className="duel-room-id duel-short-code">{formatCode(activeDuel.code)}</div>
                  <div className="duel-code-actions">
                    <button type="button" className="primary-btn" onClick={() => void copyCode(activeDuel.code)}>
                      Copy code
                    </button>
                    <button type="button" className="subtle-button" disabled={busy} onClick={() => void handleSyncStats(0)}>
                      Sync my XP
                    </button>
                  </div>
                </div>
              )}
              <small className="duel-honest-note">
                {realtimeReady
                  ? "Live link active — chat & paired questions arrive instantly."
                  : "Members-only Supabase room — no long codes or manual WebRTC steps."}
              </small>
            </div>
          ) : (
            <form className="duel-body" onSubmit={(e) => void handleJoinRoom(e)}>
              <p className="duel-copy">Enter your friend&apos;s 6-character code (example: <code>K7M-4P2</code>) to connect right away.</p>
              <input
                type="text"
                className="duel-short-input"
                value={joinInput}
                onChange={(e) => {
                  setJoinInput(formatCode(e.target.value));
                  setError("");
                }}
                placeholder="K7M-4P2"
                maxLength={7}
                autoCapitalize="characters"
                spellCheck={false}
                required
              />
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? "Connecting…" : "Join room"}
              </button>
            </form>
          )}

          {duels.length > 0 && (
            <div className="duel-history-chips" style={{ marginTop: 12 }}>
              {duels.map((d) => (
                <button
                  key={d.code}
                  type="button"
                  className={d.code === activeCode ? "active" : ""}
                  onClick={() => {
                    setActiveCode(d.code);
                    setMessages([]);
                    setActiveQuestion(null);
                  }}
                >
                  {formatCode(d.code)} · {d.host_id === authUser.id ? d.guest_name || "Open" : d.host_name}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="surface duel-card">
          <div className="section-head">
            <div>
              <div className="section-kicker">
                {activeDuel ? (realtimeReady ? "● LIVE ROOM" : "ROOM READY") : "HEAD TO HEAD"}
              </div>
              <h3>{activeDuel ? `Room ${formatCode(activeDuel.code)}` : "No active room"}</h3>
            </div>
            {activeDuel && (
              <div className="duel-code-actions">
                <button type="button" className="subtle-button" disabled={busy} onClick={() => void handleSyncStats(0)}>
                  Sync
                </button>
                {activeDuel.host_id === authUser.id && (
                  <button type="button" className="text-button" onClick={() => void removeRoom(activeDuel.code)}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>

          {activeDuel ? (
            <div className="duel-scoreboard">
              <div className="duel-versus">
                <div className="duel-player">
                  <span>{myName || authUser.displayName} (You)</span>
                  <strong>{myXp} XP</strong>
                </div>
                <span className="duel-vs-badge">VS</span>
                <div className="duel-player align-end">
                  <span>{oppName}</span>
                  <strong>{friendJoined ? `${oppXp} XP` : "—"}</strong>
                </div>
              </div>

              <div className="duel-lead-bar" role="img" aria-label={`You have ${mySharePct}% of combined XP`}>
                <i style={{ width: `${mySharePct}%` }} />
              </div>

              <div className="duel-stat-rows">
                <div><small>Focus</small><b>{myFocus}m vs {oppFocus}m</b></div>
                <div><small>Tasks</small><b>{myTasks} vs {oppTasks}</b></div>
                <div><small>Cards</small><b>{myCards} vs {oppCards}</b></div>
                <div><small>Quiz XP</small><b>{myQuiz} vs {oppQuiz}</b></div>
              </div>

              {/* QUESTION PAIRING */}
              <div className="qn-pair-panel">
                <div className="p2p-chat-head">
                  <div>
                    <b>Question Pairing</b>
                    <small>Send a live quiz question — +25 XP for a right answer</small>
                  </div>
                  <div className="duel-code-actions">
                    <button
                      type="button"
                      className="subtle-button"
                      onClick={() => {
                        const pick = QUICK_QUESTIONS[Math.floor(Math.random() * QUICK_QUESTIONS.length)];
                        void sendPairedQuestion(pick);
                      }}
                    >
                      Quick Qn
                    </button>
                    <button type="button" className="subtle-button" onClick={() => setShowCustomQn((v) => !v)}>
                      {showCustomQn ? "Close" : "Custom Qn"}
                    </button>
                  </div>
                </div>

                {showCustomQn && (
                  <form className="qn-custom-form" onSubmit={(e) => void handleSendCustomQuestion(e)}>
                    <input
                      type="text"
                      placeholder="Type your question…"
                      value={qPrompt}
                      onChange={(e) => setQPrompt(e.target.value)}
                      required
                    />
                    <div className="qn-custom-opts">
                      {qOptions.map((opt, idx) => (
                        <input
                          key={idx}
                          type="text"
                          placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                          value={opt}
                          onChange={(e) => {
                            const next = [...qOptions] as [string, string, string, string];
                            next[idx] = e.target.value;
                            setQOptions(next);
                          }}
                          required
                        />
                      ))}
                    </div>
                    <div className="duel-code-actions">
                      <label className="qn-correct-pick">
                        Correct:
                        <select value={qCorrect} onChange={(e) => setQCorrect(Number(e.target.value))}>
                          <option value={0}>A</option>
                          <option value={1}>B</option>
                          <option value={2}>C</option>
                          <option value={3}>D</option>
                        </select>
                      </label>
                      <button type="submit" className="primary-btn">Send paired Qn</button>
                    </div>
                  </form>
                )}

                {activeQuestion && (
                  <div className="qn-active-card">
                    <small>From {activeQuestion.senderId === authUser.id ? "You" : activeQuestion.senderName}</small>
                    <p>{activeQuestion.prompt}</p>
                    <div className="qn-options-grid">
                      {activeQuestion.options.map((opt, idx) => {
                        const answered = answeredQuestionIds.includes(activeQuestion.id);
                        const isPicked = selectedOption === idx;
                        const isRight = idx === activeQuestion.correctIndex;
                        const cls = answered
                          ? isRight
                            ? "is-right"
                            : isPicked
                              ? "is-wrong"
                              : ""
                          : "";
                        return (
                          <button
                            key={idx}
                            type="button"
                            className={`qn-opt-btn ${cls}`}
                            disabled={answered}
                            onClick={() => void handleAnswerQuestion(idx)}
                          >
                            <span>{String.fromCharCode(65 + idx)}</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* LIVE CHAT */}
              <div className="p2p-chat-panel">
                <div className="p2p-chat-head">
                  <div>
                    <b>Live Study Chat</b>
                    <small>{realtimeReady ? "Connected live via Supabase Realtime" : "Connecting room…"}</small>
                  </div>
                </div>
                <div className="p2p-messages" aria-live="polite">
                  {messages.length ? messages.map((m) => (
                    <div key={m.id} className={`p2p-msg${m.senderId === authUser.id ? " is-me" : ""}`}>
                      <small>{m.senderId === authUser.id ? "You" : m.senderName} · {new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
                      <p>{m.text}</p>
                    </div>
                  )) : (
                    <div className="p2p-empty">No messages yet. Say hi to your study partner!</div>
                  )}
                  <div ref={chatEndRef} />
                </div>
                <form className="p2p-composer" onSubmit={(e) => void handleSendChat(e)}>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message…"
                    maxLength={400}
                  />
                  <button type="submit" className="primary-btn">Send</button>
                </form>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <b>Ready to compete?</b>
              <span>Create a 6-character code or enter your friend&apos;s code to start chatting and playing Question Pairing.</span>
              <small>XP = Focus × 2 + Tasks × 15 + Cards × 5 + Quiz XP</small>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
