"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { makeSafeId } from "@/lib/safe-id";

type NoteRecord = StoredRecord & {
  title: string;
  content: string;
  tags: string[];
  pinned?: boolean;
};

export default function NotesEditor() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    void listRecords<NoteRecord>("notes").then((rows) => {
      const sorted = rows.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      setNotes(sorted);
      if (sorted.length) setActiveId(sorted[0].id);
    }).catch(() => undefined);
  }, []);

  const active = useMemo(() => notes.find((n) => n.id === activeId) || null, [notes, activeId]);
  const visible = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...notes]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.updatedAt || "").localeCompare(a.updatedAt || ""))
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q) || (n.tags || []).some((t) => t.toLowerCase().includes(q)));
  }, [notes, debouncedSearch]);

  async function createNote() {
    const record: NoteRecord = {
      id: makeSafeId("note"),
      title: "Untitled note",
      content: "",
      tags: [],
      pinned: false,
      createdAt: new Date().toISOString(),
    };
    const saved = await putRecord("notes", record);
    setNotes((current) => [saved, ...current]);
    setActiveId(saved.id);
    setPreview(false);
  }

  function updateActive(patch: Partial<NoteRecord>) {
    if (!active) return;
    const updated = { ...active, ...patch, updatedAt: new Date().toISOString() };
    setNotes((current) => current.map((n) => (n.id === updated.id ? updated : n)));
    setSaveState("saving");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void putRecord("notes", updated).then(() => setSaveState("saved")).catch(() => setSaveState("idle"));
    }, 350);
  }

  async function removeActive() {
    if (!active) return;
    if (!window.confirm(`Delete note "${active.title}"? This cannot be undone.`)) return;
    await deleteRecord("notes", active.id);
    const next = notes.filter((n) => n.id !== active.id);
    setNotes(next);
    setActiveId(next[0]?.id || "");
  }

  function insertSnippet(snippet: string) {
    if (!active) return;
    const next = active.content ? `${active.content}\n${snippet}` : snippet;
    updateActive({ content: next });
    setPreview(false);
  }

  function exportMarkdown() {
    if (!active) return;
    const safeName = (active.title || "note").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "note";
    const body = `# ${active.title || "Untitled note"}\n\n${active.tags?.length ? `Tags: ${active.tags.join(", ")}\n\n` : ""}${active.content}`;
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const wordCount = active?.content.trim() ? active.content.trim().split(/\s+/).length : 0;
  const readMins = wordCount ? Math.max(1, Math.ceil(wordCount / 200)) : 0;

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> PRIVATE LOCAL EDITOR</div>
          <h1 className="editorial-heading">Notes</h1>
          <p>Write clean Markdown study notes with formulas. Autosaved only on this device.</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => void createNote()}>+ New note</button>
      </div>

      <div className="notes-shell">
        <aside className="surface notes-sidebar">
          <input className="sujo-search" placeholder="Search notes…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search notes" />
          <div className="notes-list">
            {visible.length ? visible.map((note) => (
              <button
                key={note.id}
                type="button"
                className={`notes-list-item${note.id === activeId ? " active" : ""}`}
                onClick={() => setActiveId(note.id)}
              >
                <b>{note.pinned ? "📌 " : ""}{note.title || "Untitled note"}</b>
                <small>{note.content ? note.content.slice(0, 64) : "Empty note"}</small>
              </button>
            )) : <div className="sujo-history-empty">No notes yet. Click &ldquo;+ New note&rdquo; to start writing.</div>}
          </div>
        </aside>

        <section className="surface notes-editor-pane">
          {active ? (
            <>
              <div className="notes-toolbar">
                <input
                  className="notes-title-input"
                  value={active.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  placeholder="Note title"
                  aria-label="Note title"
                />
                <span className="mod-save-pill">{saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved locally" : "Local"}</span>
                <button type="button" className="subtle-button" onClick={exportMarkdown} title="Download note file">Download</button>
                <button type="button" className="subtle-button" onClick={() => updateActive({ pinned: !active.pinned })}>{active.pinned ? "Unpin" : "Pin"}</button>
                <button type="button" className="subtle-button" onClick={() => setPreview(!preview)}>{preview ? "Edit" : "Preview"}</button>
                <button type="button" className="danger-button" onClick={() => void removeActive()}>Delete</button>
              </div>
              <div className="notes-md-bar-wrap">
                <div className="notes-md-bar" role="toolbar" aria-label="Note formatting">
                  <button type="button" onClick={() => insertSnippet("## Heading")}>H2</button>
                  <button type="button" onClick={() => insertSnippet("**bold text**")}>Bold</button>
                  <button type="button" onClick={() => insertSnippet("- Bullet point")}>• List</button>
                  <button type="button" onClick={() => insertSnippet("- [ ] Task item")}>☐ Check</button>
                  <button type="button" onClick={() => insertSnippet("$E = mc^2$")}>∑ Formula</button>
                  <button type="button" onClick={() => insertSnippet("```\ncode\n```")}>&lt;/&gt; Code</button>
                </div>
                <span className="notes-word-meta">{wordCount} {wordCount === 1 ? "word" : "words"}{readMins ? ` · ${readMins}m read` : ""}</span>
              </div>
              <input
                className="notes-tags-input"
                value={(active.tags || []).join(", ")}
                onChange={(e) => updateActive({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}
                placeholder="Tags (e.g. Physics, Ch. 4)"
                aria-label="Note tags"
              />
              {preview ? (
                <div className="notes-preview-body">
                  {active.content ? <AIAnswer content={active.content} /> : <p className="muted">Nothing to preview yet.</p>}
                </div>
              ) : (
                <textarea
                  className="notes-textarea"
                  value={active.content}
                  onChange={(e) => updateActive({ content: e.target.value })}
                  placeholder="Write your notes here… Type formulas like $E = mc^2$ and tap Preview to format them."
                />
              )}
            </>
          ) : (
            <div className="empty-state">
              <b>No note selected</b>
              <span>Click &ldquo;+ New note&rdquo; above to start writing.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
