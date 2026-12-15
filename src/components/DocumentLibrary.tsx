"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import {
  deleteDocument,
  getDocumentBlob,
  importDocument,
  listDocuments,
  markDocumentOpened,
  updateDocument,
  type DocumentRecord,
} from "@/lib/storage/fileService";
import { createRecord, listRecords, type StoredRecord } from "@/lib/storage/storageService";

export type LibraryItem = {
  id: string;
  title: string;
  kind: string;
  content: string;
  createdAt?: string;
  [key: string]: unknown;
};

type Folder = StoredRecord & { name: string };

type Props = {
  items: LibraryItem[];
  onReadSavedNote: (item: LibraryItem) => void;
  onDeleteSavedNote: (id: string) => void;
  onUseForAI: (file: File) => void;
  savedNoteContent: string;
  onCloseSavedNote: () => void;
};

export default function DocumentLibrary({
  items,
  onReadSavedNote,
  onDeleteSavedNote,
  onUseForAI,
  savedNoteContent,
  onCloseSavedNote,
}: Props) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [query, setQuery] = useState("");
  const [folderId, setFolderId] = useState("");
  const [folderName, setFolderName] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<{ title: string; url: string; text?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void Promise.all([listDocuments(), listRecords<Folder>("noteFolders")])
      .then(([docs, savedFolders]) => { setDocuments(docs); setFolders(savedFolders); })
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load documents."));
  }, []);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const visibleDocuments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return documents
      .filter((document) => !folderId || document.folderId === folderId)
      .filter((document) => !normalized || [document.title, document.name, ...document.tags]
        .some((value) => value.toLowerCase().includes(normalized)))
      .sort((a, b) =>
        (b.lastOpenedAt || b.updatedAt || b.createdAt || "").localeCompare(
          a.lastOpenedAt || a.updatedAt || a.createdAt || "",
        ),
      );
  }, [documents, folderId, query]);

  async function importFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setBusy(true);
    setMessage("");
    try {
      const imported = await Promise.all(files.map((file) => importDocument(file, {
        folderId: folderId || null,
      })));
      setDocuments((current) => [...imported, ...current]);
      setMessage(`${imported.length} document${imported.length === 1 ? "" : "s"} saved on this device.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not import the selected files.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function addFolder(event: FormEvent) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;
    const folder = await createRecord<Folder>("noteFolders", {
      id: crypto.randomUUID(),
      name,
    });
    setFolders((current) => [...current, folder]);
    setFolderName("");
    setFolderId(folder.id);
  }

  async function changeDocument(id: string, changes: Partial<DocumentRecord>) {
    const updated = await updateDocument(id, changes);
    setDocuments((current) => current.map((document) => document.id === id ? updated : document));
  }

  async function removeDocument(id: string) {
    if (!window.confirm("Delete this imported document from Student OS? This cannot be undone.")) return;
    await deleteDocument(id);
    setDocuments((current) => current.filter((document) => document.id !== id));
  }

  async function openDocument(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) {
      setMessage("The original file is missing from local storage.");
      return;
    }
    await markDocumentOpened(document.id);
    setDocuments((current) => current.map((item) => item.id === document.id
      ? { ...item, lastOpenedAt: new Date().toISOString() }
      : item));
    const url = URL.createObjectURL(blob);
    let text: string | undefined;
    if (blob.type === "text/plain") text = await blob.text();
    setPreview((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return { title: document.title, url, text };
    });
  }

  async function downloadDocument(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = document.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function sendDocumentToAI(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) {
      setMessage("The original file is missing from local storage.");
      return;
    }
    onUseForAI(new File([blob], document.name, { type: document.mimeType }));
  }

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div><div className="eyebrow"><span className="live-dot"/> YOUR PRIVATE SPACE</div><h1>Document library</h1><p>Keep imported files, folders and useful AI notes on this device.</p></div>
        <span className="count-pill large-count">{documents.length} files</span>
      </div>
      <section className="surface document-library-panel">
        <div className="document-toolbar">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files and tags" aria-label="Search documents"/>
          <select value={folderId} onChange={(event) => setFolderId(event.target.value)} aria-label="Filter folder">
            <option value="">All folders</option>
            {folders.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}
          </select>
          <button className="subtle-button" type="button" onClick={() => fileRef.current?.click()} disabled={busy}>Import files</button>
          <input ref={fileRef} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.txt,application/pdf,image/*,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={importFiles}/>
        </div>
        <form className="folder-form" onSubmit={addFolder}>
          <input value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="New subject folder" aria-label="New subject folder"/>
          <button className="subtle-button" type="submit">Add folder</button>
        </form>
        {message && <div className="inline-error">{message}</div>}
        {visibleDocuments.length ? <div className="document-grid">
          {visibleDocuments.map((document) => (
            <article className="document-card" key={document.id}>
              <div className="document-card-head">
                <b>{document.title}</b>
                <button className="icon-btn" onClick={() => changeDocument(document.id, { favourite: !document.favourite })} aria-label="Toggle favourite">{document.favourite ? "★" : "☆"}</button>
              </div>
              <small>{document.name} · {(document.size / 1024 / 1024).toFixed(2)} MB</small>
              <small>Imported {document.createdAt ? new Date(document.createdAt).toLocaleDateString() : "unknown date"}</small>
              <div className="document-actions">
                <button className="subtle-button" onClick={() => openDocument(document)}>Preview</button>
                <button className="subtle-button" onClick={() => sendDocumentToAI(document)}>Use in Ask My Notes</button>
                <button className="subtle-button" onClick={() => downloadDocument(document)}>Download</button>
              </div>
              <label>File name<input defaultValue={document.title} onBlur={(event) => changeDocument(document.id, { title: event.target.value.trim() || document.title })}/></label>
              <label>Folder<select value={document.folderId || ""} onChange={(event) => changeDocument(document.id, { folderId: event.target.value || null })}><option value="">Unfiled</option>{folders.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select></label>
              <label>Tags<input defaultValue={document.tags.join(", ")} onBlur={(event) => changeDocument(document.id, { tags: event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean) })}/></label>
              <label>Summary<textarea rows={3} defaultValue={document.summary || ""} onBlur={(event) => changeDocument(document.id, { summary: event.target.value })}/></label>
              <button className="text-button" onClick={() => removeDocument(document.id)}>Delete file</button>
            </article>
          ))}
        </div> : <div className="empty-state"><b>No imported documents here</b><span>Import a PDF, image, DOC/DOCX or text file. It stays on this device.</span></div>}
      </section>
      {preview && <section className="surface document-preview">
        <div className="section-head"><h3>{preview.title}</h3><button className="icon-btn" onClick={() => setPreview(null)}>×</button></div>
        {preview.text ? <pre>{preview.text}</pre> : <iframe src={preview.url} title={`Preview of ${preview.title}`}/>}
      </section>}
      {items.length > 0 && <section className="surface saved-notes-panel">
        <div className="section-head"><div><div className="section-kicker">SAVED AI NOTES</div><h3>Your study notes</h3></div></div>
        <div className="library-list">{items.map((item) => <article className="library-item" key={item.id}><div className="library-copy"><b>{item.title}</b><small>{item.kind} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Saved just now"}</small><p>{item.content.slice(0,170)}{item.content.length > 170 ? "…" : ""}</p></div><div className="library-actions"><button className="subtle-button" onClick={() => onReadSavedNote(item)}>Read notes</button><button className="icon-btn" onClick={() => onDeleteSavedNote(item.id)} aria-label="Delete saved note">×</button></div></article>)}</div>
      </section>}
      {savedNoteContent && <section className="surface answer-panel library-reader">
        <div className="section-head"><h3>Saved study notes</h3><button className="icon-btn" onClick={onCloseSavedNote}>×</button></div>
        <div className="answer-content"><AIAnswer content={savedNoteContent}/></div>
      </section>}
    </div>
  );
}
