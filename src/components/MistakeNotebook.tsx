"use client";

import { FormEvent, useEffect, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type MistakeRecord = StoredRecord & {
  kind: "mistake";
  subject: string;
  question: string;
  reason: string;
  correction: string;
  reviewed: boolean;
};

export default function MistakeNotebook() {
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [subject, setSubject] = useState("");
  const [question, setQuestion] = useState("");
  const [reason, setReason] = useState("");
  const [correction, setCorrection] = useState("");

  useEffect(() => {
    void listRecords<MistakeRecord>("revisionRecords")
      .then((rows) => setMistakes(rows.filter((r) => r.kind === "mistake")))
      .catch(() => undefined);
  }, []);

  async function addMistake(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || !correction.trim()) return;
    const saved = await putRecord<MistakeRecord>("revisionRecords", {
      id: crypto.randomUUID(),
      kind: "mistake",
      subject: subject.trim() || "General",
      question: question.trim(),
      reason: reason.trim(),
      correction: correction.trim(),
      reviewed: false,
      createdAt: new Date().toISOString(),
    });
    setMistakes((current) => [saved, ...current]);
    setQuestion("");
    setReason("");
    setCorrection("");
  }

  async function toggleReviewed(item: MistakeRecord) {
    const saved = await putRecord("revisionRecords", { ...item, reviewed: !item.reviewed });
    setMistakes((current) => current.map((m) => (m.id === saved.id ? saved : m)));
  }

  async function removeMistake(id: string) {
    if (!window.confirm("Remove this entry from your Mistake Notebook?")) return;
    await deleteRecord("revisionRecords", id);
    setMistakes((current) => current.filter((m) => m.id !== id));
  }

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> TURN ERRORS INTO STRENGTHS</div>
          <h1 className="editorial-heading">Mistake Notebook</h1>
          <p>Log tricky problems, why you missed them, and the exact fix to review before exams.</p>
        </div>
        <span className="count-pill large-count">{mistakes.filter((m) => !m.reviewed).length} to review</span>
      </div>

      <div className="planner-layout">
        <section className="surface task-manager">
          <div className="section-head"><div><div className="section-kicker">LOG A MISTAKE</div><h3>Add mistake entry</h3></div></div>
          <form className="task-form" onSubmit={(e) => void addMistake(e)}>
            <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Calculus" /></label>
            <label>Question / Problem<input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What question tripped you up?" required /></label>
            <label>Why did it go wrong?<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Forgot chain rule / sign error" /></label>
            <label>Correct takeaway<textarea className="mod-textarea" rows={3} value={correction} onChange={(e) => setCorrection(e.target.value)} placeholder="Write the right method or key insight…" required /></label>
            <button type="submit" className="primary-btn">Save mistake</button>
          </form>
        </section>

        <section className="surface all-tasks">
          <div className="section-head"><div><div className="section-kicker">REVIEW QUEUE</div><h3>Saved mistakes</h3></div></div>
          {mistakes.length ? (
            <div className="mistake-list">
              {mistakes.map((m) => (
                <article key={m.id} className={`mistake-card${m.reviewed ? " is-reviewed" : ""}`}>
                  <div className="mistake-top">
                    <span className="pill-tag">{m.subject}</span>
                    <button type="button" className="subtle-button" onClick={() => void toggleReviewed(m)}>{m.reviewed ? "Reviewed ✓" : "Mark reviewed"}</button>
                    <button type="button" className="icon-btn" onClick={() => void removeMistake(m.id)} aria-label="Delete">×</button>
                  </div>
                  <b>{m.question}</b>
                  {m.reason && <small className="mistake-reason">Cause: {m.reason}</small>}
                  <p>{m.correction}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <b>No mistakes logged yet</b>
              <span>Recording exam and practice mistakes helps you avoid repeating them.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
