"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import P2PStudyChat from "@/components/P2PStudyChat";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { makeSafeId } from "@/lib/safe-id";

type DuelSnapshot = {
  code: string;
  name: string;
  focusMinutes: number;
  tasksDone: number;
  cardsReviewed: number;
  updatedAt: string;
};

type SavedDuel = StoredRecord & {
  kind: "study-duel";
  roomCode: string;
  role: "host" | "guest";
  opponent: DuelSnapshot;
};

type Props = {
  myName: string;
  focusMinutes: number;
  tasksDone: number;
  cardsReviewed: number;
  onStatus?: (message: string) => void;
};

function computeXp(s: { focusMinutes: number; tasksDone: number; cardsReviewed: number }): number {
  return s.focusMinutes * 2 + s.tasksDone * 15 + s.cardsReviewed * 5;
}

function makeRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${out.slice(0, 3)}-${out.slice(3)}`;
}

function encodeInvite(snapshot: DuelSnapshot): string {
  const payload = JSON.stringify(snapshot);
  const b64 = btoa(unescape(encodeURIComponent(payload)));
  return `SOS-${snapshot.code}:${b64}`;
}

function decodeInvite(raw: string): DuelSnapshot | null {
  try {
    const cleaned = raw.trim();
    const colonIdx = cleaned.indexOf(":");
    const b64 = colonIdx >= 0 ? cleaned.slice(colonIdx + 1) : cleaned;
    const json = decodeURIComponent(escape(atob(b64)));
    const parsed = JSON.parse(json) as Partial<DuelSnapshot>;
    if (!parsed.code || !parsed.name) return null;
    return {
      code: String(parsed.code).slice(0, 12),
      name: String(parsed.name).slice(0, 40),
      focusMinutes: Math.max(0, Number(parsed.focusMinutes) || 0),
      tasksDone: Math.max(0, Number(parsed.tasksDone) || 0),
      cardsReviewed: Math.max(0, Number(parsed.cardsReviewed) || 0),
      updatedAt: String(parsed.updatedAt || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export default function StudyDuel({ myName, focusMinutes, tasksDone, cardsReviewed, onStatus }: Props) {
  const [tab, setTab] = useState<"host" | "join">("host");
  const [roomCode, setRoomCode] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [joinError, setJoinError] = useState("");
  const [duels, setDuels] = useState<SavedDuel[]>([]);
  const [activeDuelId, setActiveDuelId] = useState("");

  useEffect(() => {
    void listRecords<SavedDuel>("metadata")
      .then((rows) => {
        const list = rows
          .filter((r) => r.kind === "study-duel" && r.opponent)
          .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        setDuels(list);
        if (list.length) setActiveDuelId(list[0].id);
      })
      .catch(() => undefined);
  }, []);

  const myStats = useMemo(
    () => ({ focusMinutes, tasksDone, cardsReviewed }),
    [focusMinutes, tasksDone, cardsReviewed],
  );
  const myXp = computeXp(myStats);

  const generatedToken = useMemo(() => {
    const code = roomCode || "NEW-001";
    return encodeInvite({
      code,
      name: myName || "Student",
      focusMinutes,
      tasksDone,
      cardsReviewed,
      updatedAt: new Date().toISOString(),
    });
  }, [roomCode, myName, focusMinutes, tasksDone, cardsReviewed]);

  const activeDuel = duels.find((d) => d.id === activeDuelId) || null;
  const oppXp = activeDuel ? computeXp(activeDuel.opponent) : 0;
  const totalXp = Math.max(1, myXp + oppXp);
  const mySharePct = Math.round((myXp / totalXp) * 100);

  async function handleGenerateCode() {
    const code = makeRoomCode();
    setRoomCode(code);
    onStatus?.(`Room code ${code} generated. Share it with your friend!`);
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onStatus?.(`${label} copied to clipboard.`);
    } catch {
      onStatus?.("Copy failed — select and copy the code manually.");
    }
  }

  async function handleJoin(event: FormEvent) {
    event.preventDefault();
    setJoinError("");
    const decoded = decodeInvite(joinInput);
    if (!decoded) {
      setJoinError("Paste a valid Student OS invite code (starts with SOS-).");
      return;
    }
    const existing = duels.find((d) => d.roomCode === decoded.code);
    const record: SavedDuel = {
      id: existing?.id || makeSafeId("duel"),
      kind: "study-duel",
      roomCode: decoded.code,
      role: existing?.role || "guest",
      opponent: decoded,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const saved = await putRecord("metadata", record);
    setDuels((curr) => [saved, ...curr.filter((d) => d.id !== saved.id)]);
    setActiveDuelId(saved.id);
    setJoinInput("");
    onStatus?.(`Connected with ${decoded.name} (room ${decoded.code})!`);
  }

  async function removeDuel(id: string) {
    if (!window.confirm("Remove this head-to-head match?")) return;
    await deleteRecord("metadata", id);
    setDuels((curr) => curr.filter((d) => d.id !== id));
    if (activeDuelId === id) setActiveDuelId("");
  }

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">PRIVATE HEAD-TO-HEAD</div>
          <h1>Study Duel</h1>
          <p>Connect directly with one friend using a private invite code and compete on real study XP.</p>
        </div>
        <span className="pill-tag">Your XP: {myXp}</span>
      </div>

      <div className="duel-grid">
        <section className="surface duel-card">
          <div className="duel-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "host"} className={tab === "host" ? "active" : ""} onClick={() => setTab("host")}>Give code (Host)</button>
            <button type="button" role="tab" aria-selected={tab === "join"} className={tab === "join" ? "active" : ""} onClick={() => setTab("join")}>Enter code (Join)</button>
          </div>

          {tab === "host" ? (
            <div className="duel-body">
              <p className="duel-copy">Generate a private room code carrying your current study stats. Send it to your friend so they can join and compare scores.</p>
              <button type="button" className="primary-btn" onClick={() => void handleGenerateCode()}>
                {roomCode ? "Generate new code" : "Create invite code"}
              </button>
              {roomCode && (
                <div className="duel-code-box">
                  <div className="duel-room-id">{roomCode}</div>
                  <div className="duel-token-preview">{generatedToken}</div>
                  <div className="duel-code-actions">
                    <button type="button" className="primary-btn" onClick={() => void copyText(generatedToken, "Invite code")}>Copy full invite code</button>
                    <button type="button" className="subtle-button" onClick={() => void copyText(roomCode, "Room ID")}>Copy short ID</button>
                  </div>
                </div>
              )}
              <small className="duel-honest-note">
                Peer-code mode works offline with zero server setup. To refresh a match later, send your updated invite code and let your friend paste it under Join.
              </small>
            </div>
          ) : (
            <form className="duel-body" onSubmit={(e) => void handleJoin(e)}>
              <p className="duel-copy">Paste your friend&apos;s full Student OS invite code (`SOS-...`) to connect and start competing.</p>
              <textarea
                rows={4}
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Paste SOS-XXX-XXX:... code here"
                required
              />
              {joinError && <div className="inline-error">{joinError}</div>}
              <button type="submit" className="primary-btn">Join &amp; compare</button>
            </form>
          )}
        </section>

        <section className="surface duel-card">
          <div className="section-head">
            <div>
              <div className="section-kicker">HEAD TO HEAD</div>
              <h3>{activeDuel ? `Match ${activeDuel.roomCode}` : "No active duel"}</h3>
            </div>
            {activeDuel && (
              <button type="button" className="subtle-button" onClick={() => void copyText(encodeInvite({
                code: activeDuel.roomCode,
                name: myName || "Student",
                focusMinutes,
                tasksDone,
                cardsReviewed,
                updatedAt: new Date().toISOString(),
              }), "Updated score code")}>
                Send my score
              </button>
            )}
          </div>

          {activeDuel ? (
            <div className="duel-scoreboard">
              <div className="duel-versus">
                <div className="duel-player">
                  <span>{myName || "You"}</span>
                  <strong>{myXp} XP</strong>
                </div>
                <span className="duel-vs-badge">VS</span>
                <div className="duel-player align-end">
                  <span>{activeDuel.opponent.name}</span>
                  <strong>{oppXp} XP</strong>
                </div>
              </div>

              <div className="duel-lead-bar" role="img" aria-label={`You have ${mySharePct}% of combined XP`}>
                <i style={{ width: `${mySharePct}%` }} />
              </div>

              <div className="duel-status-line">
                {myXp > oppXp
                  ? `You are leading by ${myXp - oppXp} XP.`
                  : oppXp > myXp
                    ? `${activeDuel.opponent.name} is leading by ${oppXp - myXp} XP.`
                    : "Dead tie! Complete a focus session or task to pull ahead."}
              </div>

              <div className="duel-stat-rows">
                <div><small>Focus</small><b>{focusMinutes}m vs {activeDuel.opponent.focusMinutes}m</b></div>
                <div><small>Tasks</small><b>{tasksDone} vs {activeDuel.opponent.tasksDone}</b></div>
                <div><small>Cards</small><b>{cardsReviewed} vs {activeDuel.opponent.cardsReviewed}</b></div>
              </div>

              {duels.length > 1 && (
                <div className="duel-history-chips">
                  {duels.map((d) => (
                    <button key={d.id} type="button" className={d.id === activeDuelId ? "active" : ""} onClick={() => setActiveDuelId(d.id)}>
                      {d.opponent.name} ({d.roomCode})
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="text-button" onClick={() => void removeDuel(activeDuel.id)}>Remove match</button>
              <P2PStudyChat roomCode={activeDuel.roomCode} myName={myName || "Student"} onStatus={onStatus} />
            </div>
          ) : (
            <div className="empty-state">
              <b>Ready to compete?</b>
              <span>Generate a code to host or paste a friend&apos;s code to start your private duel.</span>
              <small>XP = Focus min × 2 + Tasks × 15 + Cards × 5</small>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
