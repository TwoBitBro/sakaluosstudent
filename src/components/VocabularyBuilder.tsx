"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type VocabEntry = StoredRecord & {
  kind: "vocab-entry";
  word: string;
  pronunciation: string;
  pos: string;
  meaningEn: string;
  meaningLocal: string;
  example: string;
};

export default function VocabularyBuilder() {
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [word, setWord] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [pos, setPos] = useState("Noun");
  const [meaningEn, setMeaningEn] = useState("");
  const [meaningLocal, setMeaningLocal] = useState("");
  const [example, setExample] = useState("");
  const [search, setSearch] = useState("");
  const [quizIndex, setQuizIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    void listRecords<VocabEntry>("aiStudyMaterials")
      .then((rows) => setEntries(rows.filter((r) => r.kind === "vocab-entry")))
      .catch(() => undefined);
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => !q || e.word.toLowerCase().includes(q) || e.meaningEn.toLowerCase().includes(q) || e.meaningLocal.toLowerCase().includes(q));
  }, [entries, search]);

  async function addWord(event: FormEvent) {
    event.preventDefault();
    if (!word.trim() || !meaningEn.trim()) return;
    const saved = await putRecord<VocabEntry>("aiStudyMaterials", {
      id: crypto.randomUUID(),
      kind: "vocab-entry",
      word: word.trim(),
      pronunciation: pronunciation.trim(),
      pos,
      meaningEn: meaningEn.trim(),
      meaningLocal: meaningLocal.trim(),
      example: example.trim(),
      createdAt: new Date().toISOString(),
    });
    setEntries((current) => [saved, ...current]);
    setWord("");
    setPronunciation("");
    setMeaningEn("");
    setMeaningLocal("");
    setExample("");
  }

  async function removeWord(id: string) {
    if (!window.confirm("Remove this word from Vocabulary Builder?")) return;
    await deleteRecord("aiStudyMaterials", id);
    setEntries((current) => current.filter((e) => e.id !== id));
  }

  const activeQuiz = quizIndex !== null && entries.length ? entries[quizIndex % entries.length] : null;

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> ACADEMIC VOCABULARY</div>
          <h1 className="editorial-heading">Vocabulary Builder</h1>
          <p>Save subject-specific &amp; academic terms with English and Bengali/Hindi/Banglish/Hinglish meanings.</p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            className="primary-btn"
            onClick={() => { setQuizIndex(quizIndex === null ? 0 : null); setRevealed(false); }}
          >
            {quizIndex === null ? "Start quick quiz" : "Exit quiz"}
          </button>
        )}
      </div>

      {activeQuiz && (
        <section className="surface vocab-quiz">
          <div className="section-kicker">QUIZ MODE · {(quizIndex ?? 0) % entries.length + 1} OF {entries.length}</div>
          <button type="button" className={`flash-card${revealed ? " revealed" : ""}`} onClick={() => setRevealed(!revealed)}>
            <strong>{activeQuiz.word}</strong>
            <small>{activeQuiz.pos}{activeQuiz.pronunciation ? ` · ${activeQuiz.pronunciation}` : ""}</small>
            {revealed && (
              <div className="vocab-answer">
                <p>{activeQuiz.meaningEn}</p>
                {activeQuiz.meaningLocal && <p className="vocab-local">{activeQuiz.meaningLocal}</p>}
              </div>
            )}
            <small>{revealed ? "Tap Next to continue" : "Tap to reveal meaning"}</small>
          </button>
          <button type="button" className="subtle-button" onClick={() => { setQuizIndex(((quizIndex ?? 0) + 1) % entries.length); setRevealed(false); }}>Next word →</button>
        </section>
      )}

      <div className="planner-layout">
        <section className="surface task-manager">
          <div className="section-head"><div><div className="section-kicker">ADD TERM</div><h3>New vocabulary word</h3></div></div>
          <form className="task-form" onSubmit={(e) => void addWord(e)}>
            <label>Word / term<input value={word} onChange={(e) => setWord(e.target.value)} placeholder="e.g. Homeostasis" required /></label>
            <div className="task-form-row">
              <label>Pronunciation<input value={pronunciation} onChange={(e) => setPronunciation(e.target.value)} placeholder="ho-me-o-sta-sis" /></label>
              <label>Part of speech<select value={pos} onChange={(e) => setPos(e.target.value)}><option>Noun</option><option>Verb</option><option>Adjective</option><option>Adverb</option><option>Term</option></select></label>
            </div>
            <label>Simple English meaning<input value={meaningEn} onChange={(e) => setMeaningEn(e.target.value)} placeholder="Maintaining a stable internal state" required /></label>
            <label>Bengali / Hindi / Banglish / Hinglish<input value={meaningLocal} onChange={(e) => setMeaningLocal(e.target.value)} placeholder="Optional meaning in your language" /></label>
            <label>Example sentence<input value={example} onChange={(e) => setExample(e.target.value)} placeholder="Sweating helps maintain homeostasis." /></label>
            <button type="submit" className="primary-btn">+ Save word</button>
          </form>
        </section>

        <section className="surface all-tasks">
          <div className="section-head">
            <div><div className="section-kicker">WORD BANK</div><h3>Saved terms ({visible.length})</h3></div>
            <input className="sujo-search mod-search" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search vocabulary" />
          </div>
          {visible.length ? (
            <div className="mistake-list">
              {visible.map((entry) => (
                <article key={entry.id} className="mistake-card">
                  <div className="mistake-top">
                    <b>{entry.word}</b>
                    <span className="pill-tag">{entry.pos}</span>
                    <button type="button" className="icon-btn" onClick={() => void removeWord(entry.id)} aria-label="Delete word">×</button>
                  </div>
                  {entry.pronunciation && <small className="mistake-reason">/{entry.pronunciation}/</small>}
                  <p>{entry.meaningEn}</p>
                  {entry.meaningLocal && <p className="vocab-local">{entry.meaningLocal}</p>}
                  {entry.example && <small className="vocab-example">&ldquo;{entry.example}&rdquo;</small>}
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <b>No vocabulary words saved yet</b>
              <span>Add challenging terms from textbooks and lectures to revise them here.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
