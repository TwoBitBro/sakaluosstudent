export type FlashcardImportFormat = "csv" | "tsv" | "json";

export const MAX_FLASHCARD_IMPORT_SIZE = 1024 * 1024;
export const MAX_FLASHCARD_IMPORT_COUNT = 1000;

export type ParsedFlashcardSource = {
  format: FlashcardImportFormat;
  columns: string[];
  rows: string[][];
  rowNumbers: number[];
  suggestedFrontColumn: number;
  suggestedBackColumn: number;
};

type DelimitedRow = { cells: string[]; line: number };

const FRONT_HEADERS = new Set(["front", "question", "term", "prompt"]);
const BACK_HEADERS = new Set(["back", "answer", "definition", "response"]);

export function detectFlashcardFormat(source: string, fileName = ""): FlashcardImportFormat {
  const extension = fileName.toLowerCase().split(".").pop();
  if (extension === "json") return "json";
  if (extension === "tsv") return "tsv";

  const trimmed = source.replace(/^\uFEFF/, "").trimStart();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) return "json";
  const firstLine = trimmed.split(/\r?\n/, 1)[0] || "";
  return firstLine.includes("\t") ? "tsv" : "csv";
}

function parseDelimited(source: string, delimiter: "," | "\t"): DelimitedRow[] {
  const rows: DelimitedRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let rowLine = 1;

  const finishRow = () => {
    cells.push(cell);
    rows.push({ cells, line: rowLine });
    cells = [];
    cell = "";
    rowLine = line + 1;
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else if (character === "\r" || character === "\n") {
        if (character === "\r" && source[index + 1] === "\n") index += 1;
        cell += "\n";
        line += 1;
      } else {
        cell += character;
      }
      continue;
    }

    if (character === delimiter) {
      cells.push(cell);
      cell = "";
    } else if (character === "\r" || character === "\n") {
      finishRow();
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      line += 1;
      rowLine = line;
    } else if (character === '"') {
      if (cell.length !== 0) {
        throw new Error(`Unexpected quote on line ${line}.`);
      }
      inQuotes = true;
    } else {
      cell += character;
    }
  }

  if (inQuotes) throw new Error(`Unclosed quoted field starting on line ${rowLine}.`);
  if (cell.length > 0 || cells.length > 0) {
    cells.push(cell);
    rows.push({ cells, line: rowLine });
  }

  return rows;
}

function columnNames(firstRow: string[]): string[] {
  return firstRow.map((value, index) => value.trim() || `Column ${index + 1}`);
}

function headerColumns(headers: string[]): [number | undefined, number | undefined] {
  const normalized = headers.map((header) => header.trim().toLowerCase());
  return [
    normalized.findIndex((header) => FRONT_HEADERS.has(header)) >= 0
      ? normalized.findIndex((header) => FRONT_HEADERS.has(header))
      : undefined,
    normalized.findIndex((header) => BACK_HEADERS.has(header)) >= 0
      ? normalized.findIndex((header) => BACK_HEADERS.has(header))
      : undefined,
  ];
}

function buildDelimitedResult(
  source: string,
  format: "csv" | "tsv",
): ParsedFlashcardSource {
  let parsedRows = parseDelimited(source.replace(/^\uFEFF/, ""), format === "csv" ? "," : "\t");
  let columnsDirective: DelimitedRow | undefined;
  const dataRows: DelimitedRow[] = [];

  for (const row of parsedRows) {
    if (row.cells[0]?.startsWith("#columns:")) {
      row.cells[0] = row.cells[0].slice("#columns:".length);
      columnsDirective = row;
    } else if (/^#(?:separator|html):/i.test(row.cells[0] || "") || /^#tags(?:\s|:)/i.test(row.cells[0] || "")) {
      continue;
    } else {
      dataRows.push(row);
    }
  }
  parsedRows = columnsDirective ? [columnsDirective, ...dataRows] : dataRows;
  if (!parsedRows.length) throw new Error("No flashcard rows were found.");

  const [headerFront, headerBack] = headerColumns(parsedRows[0].cells);
  const hasHeader = headerFront !== undefined && headerBack !== undefined;
  const header = hasHeader ? parsedRows[0] : undefined;
  const records = hasHeader ? parsedRows.slice(1) : parsedRows;
  if (records.length > MAX_FLASHCARD_IMPORT_COUNT) {
    throw new Error(`Imports are limited to ${MAX_FLASHCARD_IMPORT_COUNT.toLocaleString()} cards at a time.`);
  }

  const width = Math.max(
    header?.cells.length || 0,
    ...records.map((row) => row.cells.length),
  );
  const columns = columnNames(header?.cells || Array.from({ length: width }, (_, index) => `Column ${index + 1}`));
  const rows = records.map((row) => Array.from({ length: width }, (_, index) => row.cells[index] || ""));
  return {
    format,
    columns,
    rows,
    rowNumbers: records.map((row) => row.line),
    suggestedFrontColumn: headerFront ?? 0,
    suggestedBackColumn: headerBack ?? (width > 1 ? 1 : 0),
  };
}

function jsonCell(value: unknown): string {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value)
    : "";
}

function buildJsonResult(source: string): ParsedFlashcardSource {
  let value: unknown;
  try {
    value = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("This JSON file is invalid. Check its brackets, commas, and quotation marks.");
  }

  const records = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { cards?: unknown }).cards)
      ? (value as { cards: unknown[] }).cards
      : null;
  if (!records) throw new Error("JSON must contain an array of card objects or a { \"cards\": [...] } list.");
  if (records.length > MAX_FLASHCARD_IMPORT_COUNT) {
    throw new Error(`Imports are limited to ${MAX_FLASHCARD_IMPORT_COUNT.toLocaleString()} cards at a time.`);
  }
  if (records.some((record) => !Array.isArray(record) && (!record || typeof record !== "object"))) {
    throw new Error("Each JSON card must be an object or a two-item front/back array.");
  }

  const objectKeys = [...new Set(records.flatMap((record) =>
    Array.isArray(record) ? [] : Object.keys(record as Record<string, unknown>),
  ))];
  const usesPairs = records.some(Array.isArray);
  const columns = objectKeys.length
    ? objectKeys
    : usesPairs
      ? ["Column 1", "Column 2"]
      : [];
  const rows = records.map((record) => {
    if (Array.isArray(record)) return [jsonCell(record[0]), jsonCell(record[1])];
    const item = record as Record<string, unknown>;
    return columns.map((key) => jsonCell(item[key]));
  });
  const [headerFront, headerBack] = headerColumns(columns);
  return {
    format: "json",
    columns,
    rows,
    rowNumbers: records.map((_, index) => index + 1),
    suggestedFrontColumn: headerFront ?? 0,
    suggestedBackColumn: headerBack ?? (columns.length > 1 ? 1 : 0),
  };
}

export function parseFlashcardSource(
  source: string,
  format: FlashcardImportFormat,
): ParsedFlashcardSource {
  if (!source.trim()) throw new Error("Choose a file or paste flashcards to preview.");
  if (source.length > MAX_FLASHCARD_IMPORT_SIZE) {
    throw new Error("The pasted content is too large. Keep it under 1 MB.");
  }
  return format === "json" ? buildJsonResult(source) : buildDelimitedResult(source, format);
}

export function flashcardDuplicateKey(front: string, back: string): string {
  const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  return `${normalize(front)}\u0000${normalize(back)}`;
}
