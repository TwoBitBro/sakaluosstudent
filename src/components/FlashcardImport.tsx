"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  detectFlashcardFormat,
  flashcardDuplicateKey,
  MAX_FLASHCARD_IMPORT_COUNT,
  MAX_FLASHCARD_IMPORT_SIZE,
  parseFlashcardSource,
  type FlashcardImportFormat,
} from "@/lib/flashcard-import";

const DEFAULT_DECK_ID = "default";
const NEW_DECK_ID = "__new_deck__";

export type FlashcardImportCard = { q: string; a: string; deckId?: string };
export type FlashcardImportDeck = { id: string; name: string; [key: string]: unknown };

type Props = {
  existingCards: FlashcardImportCard[];
  decks: FlashcardImportDeck[];
  onClose: () => void;
  onImport: (
    cards: { q: string; a: string }[],
    deckId: string,
    newDeck?: FlashcardImportDeck,
  ) => Promise<void>;
};

function isDuplicateInDeck(card: FlashcardImportCard, deckId: string) {
  return (card.deckId || DEFAULT_DECK_ID) === deckId;
}

export default function FlashcardImport({
  existingCards,
  decks,
  onClose,
  onImport,
}: Props) {
  const [source, setSource] = useState("");
  const [fileName, setFileName] = useState("");
  const [sourceMode, setSourceMode] = useState<"file" | "paste">("file");
  const [formatOverride, setFormatOverride] = useState<"auto" | FlashcardImportFormat>("auto");
  const [columnMapping, setColumnMapping] = useState<{
    source: string;
    front: number;
    back: number;
  } | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState(DEFAULT_DECK_ID);
  const [newDeckName, setNewDeckName] = useState("");
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const detectedFormat = useMemo(
    () => detectFlashcardFormat(source, fileName),
    [fileName, source],
  );
  const activeFormat = formatOverride === "auto" ? detectedFormat : formatOverride;
  const parseResult = useMemo(() => {
    if (!source.trim()) return { parsed: null, error: "" };
    try {
      return { parsed: parseFlashcardSource(source, activeFormat), error: "" };
    } catch (parseError) {
      return {
        parsed: null,
        error: parseError instanceof Error ? parseError.message : "Could not read these flashcards.",
      };
    }
  }, [activeFormat, source]);
  const parsed = parseResult.parsed;
  const frontColumn = columnMapping?.source === source
    ? columnMapping.front
    : parsed?.suggestedFrontColumn ?? 0;
  const backColumn = columnMapping?.source === source
    ? columnMapping.back
    : parsed?.suggestedBackColumn ?? 1;

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  const rows = useMemo(() => {
    if (!parsed) return [];
    return parsed.rows.map((values, index) => {
      const q = (values[frontColumn] || "").trim();
      const a = (values[backColumn] || "").trim();
      return {
        q,
        a,
        line: parsed.rowNumbers[index],
        issue: !q ? "Front is missing" : !a ? "Back is missing" : "",
      };
    });
  }, [backColumn, frontColumn, parsed]);
  const validRows = rows.filter((row) => !row.issue);
  const existingKeys = useMemo(() => {
    if (selectedDeckId === NEW_DECK_ID) return new Set<string>();
    return new Set(existingCards
      .filter((card) => isDuplicateInDeck(card, selectedDeckId))
      .map((card) => flashcardDuplicateKey(card.q, card.a)));
  }, [existingCards, selectedDeckId]);
  const duplicateRows = useMemo(() => {
    const seen = new Set<string>();
    return validRows.filter((row) => {
      const key = flashcardDuplicateKey(row.q, row.a);
      const duplicate = existingKeys.has(key) || seen.has(key);
      seen.add(key);
      return duplicate;
    });
  }, [existingKeys, validRows]);
  const cardsToImport = useMemo(() => {
    if (includeDuplicates) return validRows;
    const seen = new Set<string>();
    return validRows.filter((row) => {
      const key = flashcardDuplicateKey(row.q, row.a);
      if (existingKeys.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [existingKeys, includeDuplicates, validRows]);
  const invalidRows = rows.filter((row) => row.issue);
  const selectedDeckName = newDeckName.trim();
  const deckNameTaken = selectedDeckName.toLowerCase() === "my cards"
    || decks.some((deck) => deck.name.trim().toLowerCase() === selectedDeckName.toLowerCase());
  const newDeckValid = selectedDeckId !== NEW_DECK_ID || (!!selectedDeckName && !deckNameTaken);
  const columnMappingValid = !!parsed && parsed.columns.length > 1 && frontColumn !== backColumn;
  const canImport = !!parsed && columnMappingValid && cardsToImport.length > 0 && invalidRows.length === 0 && newDeckValid && !busy;

  async function loadFile(file?: File) {
    if (!file) return;
    setError("");
    if (!/\.(csv|tsv|txt|json)$/i.test(file.name)) {
      setError("Choose a CSV, TSV, JSON, or Anki text export.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_FLASHCARD_IMPORT_SIZE) {
      setError("Choose a file smaller than 1 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      setSource(await file.text());
      setFileName(file.name);
      setFormatOverride("auto");
    } catch (fileError) {
      setError(fileError instanceof Error ? `Could not read this file: ${fileError.message}` : "Could not read this file.");
    }
  }

  async function confirmImport() {
    if (!canImport || !parsed) return;
    setBusy(true);
    setError("");
    try {
      const isNewDeck = selectedDeckId === NEW_DECK_ID;
      const deckId = isNewDeck ? crypto.randomUUID() : selectedDeckId;
      const newDeck = isNewDeck ? { id: deckId, name: selectedDeckName } : undefined;
      await onImport(cardsToImport.map(({ q, a }) => ({ q, a })), deckId, newDeck);
      onClose();
    } catch (importError) {
      setError(importError instanceof Error ? `Import failed: ${importError.message}` : "Import failed. Your existing cards were not changed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flash-import-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section
        className="flash-import-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="flash-import-title"
        aria-describedby="flash-import-help"
      >
        <header className="flash-import-header">
          <div>
            <div className="section-kicker">SMART FLASHCARDS</div>
            <h2 id="flash-import-title">Import flashcards</h2>
            <p id="flash-import-help">Preview and check every card before it is added to this device.</p>
          </div>
          <button ref={closeButtonRef} className="icon-btn" type="button" onClick={onClose} aria-label="Close import" disabled={busy}>×</button>
        </header>

        <div className="flash-import-body">
          <div className="flash-import-source-tabs" role="tablist" aria-label="Import source">
            <button type="button" role="tab" aria-selected={sourceMode === "file"} className={sourceMode === "file" ? "selected" : ""} onClick={() => setSourceMode("file")}>Choose a file</button>
            <button type="button" role="tab" aria-selected={sourceMode === "paste"} className={sourceMode === "paste" ? "selected" : ""} onClick={() => setSourceMode("paste")}>Paste content</button>
          </div>

          {sourceMode === "file" ? (
            <div className="flash-import-file">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,application/json,text/plain"
                onChange={(event) => void loadFile(event.currentTarget.files?.[0])}
                aria-label="Select a flashcard import file"
              />
              <p>{fileName || "CSV, TSV, JSON, or Anki text export · up to 1 MB"}</p>
              <button type="button" className="subtle-button" onClick={() => fileInputRef.current?.click()}>Browse files</button>
            </div>
          ) : (
            <label className="flash-import-paste">
              Paste flashcards
              <textarea
                rows={5}
                maxLength={MAX_FLASHCARD_IMPORT_SIZE}
                value={source}
                onChange={(event) => { setSource(event.target.value); setFileName(""); setFormatOverride("auto"); }}
                placeholder={'Front,Back\n"What is osmosis?","Movement of water through a selectively permeable membrane."'}
              />
            </label>
          )}

          <div className="flash-import-settings">
            <label>
              Format
              <select value={formatOverride} onChange={(event) => setFormatOverride(event.target.value as "auto" | FlashcardImportFormat)}>
                <option value="auto">Auto-detect ({activeFormat.toUpperCase()})</option>
                <option value="csv">CSV</option>
                <option value="tsv">TSV / Anki text</option>
                <option value="json">JSON</option>
              </select>
            </label>
            {parsed && parsed.columns.length > 1 && (
              <>
                <label>
                  Front column
                  <select value={frontColumn} onChange={(event) => setColumnMapping({
                    source,
                    front: Number(event.target.value),
                    back: backColumn,
                  })}>
                    {parsed.columns.map((column, index) => <option key={`${column}-${index}`} value={index}>{column}</option>)}
                  </select>
                </label>
                <label>
                  Back column
                  <select value={backColumn} onChange={(event) => setColumnMapping({
                    source,
                    front: frontColumn,
                    back: Number(event.target.value),
                  })}>
                    {parsed.columns.map((column, index) => <option key={`${column}-${index}`} value={index}>{column}</option>)}
                  </select>
                </label>
              </>
            )}
          </div>

          {parsed && (
            <div className="flash-import-preview">
              <div className="flash-import-summary">
                <strong>{rows.length} {rows.length === 1 ? "row" : "rows"} detected</strong>
                <span>{validRows.length} ready · {invalidRows.length} need attention · {duplicateRows.length} exact duplicates</span>
              </div>
              {invalidRows.length > 0 && <p className="flash-import-warning" role="status">
                Missing front or back on row{invalidRows.length === 1 ? "" : "s"} {invalidRows.slice(0, 8).map((row) => row.line).join(", ")}{invalidRows.length > 8 ? ` and ${invalidRows.length - 8} more` : ""}. Fix these rows before importing.
              </p>}
              <div className="flash-import-table-wrap">
                <table className="flash-import-table">
                  <thead><tr><th>Front preview</th><th>Back preview</th><th>Check</th></tr></thead>
                  <tbody>
                    {rows.slice(0, 5).map((row, index) => {
                      const duplicate = !row.issue && (existingKeys.has(flashcardDuplicateKey(row.q, row.a)) ||
                        rows.slice(0, index).some((previous) => !previous.issue && flashcardDuplicateKey(previous.q, previous.a) === flashcardDuplicateKey(row.q, row.a)));
                      return <tr key={`${row.line}-${index}`}>
                        <td>{row.q || "—"}</td><td>{row.a || "—"}</td>
                        <td>{row.issue || (duplicate ? "Duplicate" : "Ready")}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
              {rows.length > 5 && <small className="flash-import-more">Showing 5 of {rows.length} rows. All rows are included in validation.</small>}
            </div>
          )}
          {parsed && parsed.columns.length > 1 && !columnMappingValid && (
            <p className="flash-import-warning" role="status">Choose different columns for the front and back.</p>
          )}
          {parsed && parsed.columns.length < 2 && (
            <p className="flash-import-warning" role="status">Each card needs separate front and back fields. Choose a file with at least two columns.</p>
          )}

          <div className="flash-import-settings">
            <label>
              Add cards to
              <select value={selectedDeckId} onChange={(event) => setSelectedDeckId(event.target.value)}>
                <option value={DEFAULT_DECK_ID}>My cards</option>
                {decks.filter((deck) => deck.id !== DEFAULT_DECK_ID).map((deck) => <option key={deck.id} value={deck.id}>{deck.name}</option>)}
                <option value={NEW_DECK_ID}>Create a new deck…</option>
              </select>
            </label>
            {selectedDeckId === NEW_DECK_ID && (
              <label>
                New deck name
                <input value={newDeckName} maxLength={60} onChange={(event) => setNewDeckName(event.target.value)} placeholder="e.g. Biology chapter 3" />
                {deckNameTaken && <small className="flash-import-warning">A deck with that name already exists.</small>}
              </label>
            )}
          </div>

          {duplicateRows.length > 0 && (
            <label className="flash-import-duplicate-option">
              <input type="checkbox" checked={includeDuplicates} onChange={(event) => setIncludeDuplicates(event.target.checked)} />
              Import exact duplicates too ({duplicateRows.length} detected)
            </label>
          )}

          <details className="flash-import-guide">
            <summary>Supported formats and examples</summary>
            <p>CSV/TSV uses two columns. The first row may have Front/Back, Question/Answer, or Term/Definition headings. Anki tab-separated exports are supported. JSON accepts an array of objects or two-item arrays.</p>
            <code>{'[{"front":"Question","back":"Answer"}]'}</code>
          </details>

          {(parseResult.error || error) && <p className="flash-import-error" role="alert">{error || parseResult.error}</p>}
          {parsed && parsed.rows.length > MAX_FLASHCARD_IMPORT_COUNT && <p className="flash-import-error" role="alert">This file exceeds the {MAX_FLASHCARD_IMPORT_COUNT.toLocaleString()}-card import limit.</p>}
        </div>

        <footer className="flash-import-footer">
          <span>{cardsToImport.length} {cardsToImport.length === 1 ? "card" : "cards"} will be added{!includeDuplicates && duplicateRows.length ? ` · ${duplicateRows.length} duplicates skipped` : ""}</span>
          <div>
            <button type="button" className="subtle-button" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="button" className="primary-btn" onClick={() => void confirmImport()} disabled={!canImport}>
              {busy ? "Importing…" : "Import cards"}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
