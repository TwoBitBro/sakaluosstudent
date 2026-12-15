"use client";

import { transaction } from "./database";
import { getRecord, listRecords, putRecord, type StoredRecord } from "./storageService";

export type DocumentRecord = StoredRecord & {
  recordType: "document";
  title: string;
  name: string;
  mimeType: string;
  size: number;
  folderId: string | null;
  tags: string[];
  favourite: boolean;
  lastOpenedAt?: string;
  summary?: string;
};

export type DocumentBlob = StoredRecord & {
  fileId: string;
  blob: Blob;
};

const SUPPORTED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);
const MAX_FILE_SIZE = 30 * 1024 * 1024;

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function validateDocument(file: File): string | null {
  if (!SUPPORTED_TYPES.has(file.type)) return "Choose a PDF, image, DOC/DOCX or plain-text study document.";
  if (file.size <= 0) return "The selected file is empty.";
  if (file.size > MAX_FILE_SIZE) return "Choose a file smaller than 30 MB.";
  return null;
}

export async function importDocument(
  file: File,
  options: { folderId?: string | null; tags?: string[] } = {},
): Promise<DocumentRecord> {
  const error = validateDocument(file);
  if (error) throw new Error(error);
  const id = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  const metadata: DocumentRecord = {
    id,
    recordType: "document",
    title: file.name.replace(/\.[^.]+$/, "") || file.name,
    name: file.name,
    mimeType: file.type,
    size: file.size,
    folderId: options.folderId || null,
    tags: options.tags || [],
    favourite: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await transaction(["fileBlobs", "metadata"], "readwrite", (tx) => Promise.all([
    requestValue(tx.objectStore("fileBlobs").add({
      id: crypto.randomUUID(),
      fileId: id,
      blob: file,
      createdAt: timestamp,
      updatedAt: timestamp,
    } satisfies DocumentBlob)),
    requestValue(tx.objectStore("metadata").add(metadata)),
  ]));
  return metadata;
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  const records = await listRecords<DocumentRecord>("metadata");
  return records.filter((record) => record.recordType === "document");
}

export async function searchDocuments(query: string): Promise<DocumentRecord[]> {
  const normalized = query.trim().toLowerCase();
  const documents = await listDocuments();
  if (!normalized) return documents;
  return documents.filter((document) =>
    [document.title, document.name, document.mimeType, ...document.tags]
      .some((value) => value.toLowerCase().includes(normalized)),
  );
}

export async function getDocumentBlob(id: string): Promise<Blob | undefined> {
  const records = await listRecords<DocumentBlob>("fileBlobs");
  return records.find((record) => record.fileId === id)?.blob;
}

export async function updateDocument(id: string, changes: Partial<DocumentRecord>): Promise<DocumentRecord> {
  const current = await getRecord<DocumentRecord>("metadata", id);
  if (!current) throw new Error("The selected document no longer exists.");
  return putRecord("metadata", { ...current, ...changes, id, recordType: "document" });
}

export async function deleteDocument(id: string): Promise<void> {
  await transaction(["fileBlobs", "metadata"], "readwrite", async (tx) => {
    const blobs = await requestValue(tx.objectStore("fileBlobs").index("fileId").getAll(id));
    for (const blob of blobs as DocumentBlob[]) {
      tx.objectStore("fileBlobs").delete(blob.id);
    }
    tx.objectStore("metadata").delete(id);
  });
}

export async function markDocumentOpened(id: string): Promise<void> {
  await updateDocument(id, { lastOpenedAt: new Date().toISOString() });
}
