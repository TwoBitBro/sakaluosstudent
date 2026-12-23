"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type ChapterStatus = "Not Started" | "In Progress" | "Revised" | "Mastered";
type SyllabusChapter = StoredRecord & {
  subject: string;
  title: string;
  status: ChapterStatus;
  notes?: string;
};

const STATUSES: ChapterStatus[] = ["Not Started", "In Progress", "Revised", "Mastered"];

export default function SyllabusTracker() {
  const [chapters, setChapters] = useState<SyllabusChapter[]>([]);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [filterSubject, setFilterSubject] = useState("all");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    void listRecords<SyllabusChapter>("syllabus").then((rows) => setChapters(rows)).catch(() => undefined);
  }, []);

  const subjects = useMemo(() => [...new Set(chapters.map((c) => c.subject))].sort(), [chapters]);
  const visible = filterSubject === "all" ? chapters : chapters.filter((c) => c.subject === filterSubject);
  const completedCount = chapters.filter((c) => c.status === "Revised" || c.status === "Mastered").length;
  const overallPct = chapters.length ? Math.round((completedCount / chapters.length) * 100) : 0;

  async function addChapter(event: FormEvent) {
    event.preventDefault();
    const s = subject.trim();
    const t = title.trim();
    if (!s || !t) return;
    const record: SyllabusChapter = {
      id: crypto.randomUUID(),
      subject: s,
      title: t,
      status: "Not Started",
      createdAt: new Date().toISOString(),
    };
    const saved = await putRecord("syllabus", record);
    setChapters((current) => [saved, ...current]);
    setTitle("");
    setSavedMsg("Chapter saved on this device.");
    window.setTimeout(() => setSavedMsg(""), 2200);
  }

  async function cycleStatus(chapter: SyllabusChapter) {
    const next = STATUSES[(STATUSES.indexOf(chapter.status) + 1) % STATUSES.length];
    const saved = await putRecord("syllabus", { ...chapter, status: next });
    setChapters((current) => current.map((c) => (c.id === saved.id ? saved : c)));
  }

  async function removeChapter(id: string) {
    if (!window.confirm("Remove this chapter from your syllabus?")) return;
    await deleteRecord("syllabus", id);
    setChapters((current) => current.filter((c) => c.id !== id));
  }

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> SYLLABUS &amp; EXAM PREP</div>
          <h1 className="editorial-heading">Syllabus Tracker</h1>
          <p>Track chapters across every subject privately on this device.</p>
        </div>
        <span className="count-pill large-count">{overallPct}% covered</span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">TOTAL CHAPTERS</div>
          <div className="stat-number">{chapters.length}</div>
          <div className="stat-foot"><span>Across {subjects.length} subject{subjects.length === 1 ? "" : "s"}</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">IN PROGRESS</div>
          <div className="stat-number">{chapters.filter((c) => c.status === "In Progress").length}</div>
          <div className="stat-foot"><span>Currently studying</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">REVISED / MASTERED</div>
          <div className="stat-number">{completedCount}</div>
          <div className="stat-foot"><div className="mini-track"><i style={{ width: `${overallPct}%` }} /></div><span>{overallPct}%</span></div>
        </div>
      </div>

      <div className="planner-layout">
        <section className="surface task-manager">
          <div className="section-head"><div><div className="section-kicker">ADD CHAPTER</div><h3>New syllabus topic</h3></div></div>
          <form className="task-form" onSubmit={(e) => void addChapter(e)}>
            <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Physics" required /></label>
            <label>Chapter / topic<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Laws of Motion" required /></label>
            <button type="submit" className="primary-btn">+ Add chapter</button>
            {savedMsg && <small className="mod-saved">{savedMsg}</small>}
          </form>
        </section>

        <section className="surface all-tasks">
          <div className="section-head">
            <div><div className="section-kicker">PROGRESS</div><h3>Your chapters</h3></div>
            {subjects.length > 0 && (
              <select className="flash-deck-select mod-select" value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} aria-label="Filter by subject">
                <option value="all">All subjects</option>
                {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
          {visible.length ? (
            <div className="full-task-list">
              {visible.map((chapter) => (
                <div key={chapter.id} className="full-task">
                  <div className="full-task-copy">
                    <b>{chapter.title}</b>
                    <small>{chapter.subject}</small>
                  </div>
                  <button
                    type="button"
                    className={`status-cycle status-${chapter.status.toLowerCase().replace(/\s+/g, "-")}`}
                    onClick={() => void cycleStatus(chapter)}
                    title="Click to update status"
                  >
                    {chapter.status}
                  </button>
                  <button type="button" className="icon-btn task-delete" onClick={() => void removeChapter(chapter.id)} aria-label="Delete chapter">×</button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <b>No syllabus chapters yet</b>
              <span>Add a subject and chapter to track your revision progress.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
