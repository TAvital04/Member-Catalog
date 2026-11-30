/**
 * @file scanStorage.ts
 * @description Offline-first IndexedDB persistence for the /scan unified workspace.
 * Supports both camera-scanned paper resumes and 1-click imported RSO packs with deduplication.
 */

import {
  dedupeAndUpsertRecord,
  rsoCandidateToScanRecord,
  type ScannedResumeRecord,
} from "@/lib/scanDedupe";
import type { ResumeBookCandidate } from "@/types/resumeBook";

export type { ScannedResumeRecord };

const DB_NAME = "career-fair-paper-scanner";
const DB_VERSION = 1;
const STORE_NAME = "scans";

function openScanDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function normalizeLegacyRecord(row: Partial<ScannedResumeRecord>): ScannedResumeRecord {
  return {
    ...(row as ScannedResumeRecord),
    sources: Array.isArray(row.sources) && row.sources.length > 0 ? row.sources : ["Booth Scan"],
    metAtBooth: typeof row.metAtBooth === "boolean" ? row.metAtBooth : Boolean(row.imageDataUrl),
  };
}

export async function loadScans(): Promise<ScannedResumeRecord[]> {
  try {
    const db = await openScanDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).map(normalizeLegacyRecord);
        rows.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveScan(record: ScannedResumeRecord): Promise<void> {
  const db = await openScanDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteScan(id: string): Promise<void> {
  const db = await openScanDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllScans(): Promise<void> {
  const db = await openScanDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Upserts a single record into IndexedDB, merging with any existing duplicate
 * (and deleting the superseded ID if an edited booth scan merged into an existing RSO record).
 */
export async function upsertScanWithDedupe(
  currentList: ScannedResumeRecord[],
  incoming: ScannedResumeRecord
): Promise<{
  records: ScannedResumeRecord[];
  merged: boolean;
  mergedRecord: ScannedResumeRecord;
}> {
  const { records, merged, mergedRecord } = dedupeAndUpsertRecord(currentList, incoming);
  await saveScan(mergedRecord);
  if (merged && incoming.id !== mergedRecord.id) {
    await deleteScan(incoming.id).catch(() => {});
  }
  return { records, merged, mergedRecord };
}

/**
 * Imports a batch of RSO candidates into IndexedDB with automatic deduplication.
 */
export async function importRsoPackToStorage(
  currentList: ScannedResumeRecord[],
  candidates: ResumeBookCandidate[],
  sourceLabel: string
): Promise<{
  records: ScannedResumeRecord[];
  addedCount: number;
  mergedCount: number;
}> {
  let working = [...currentList];
  let addedCount = 0;
  let mergedCount = 0;

  for (const c of candidates) {
    const incoming = rsoCandidateToScanRecord(c, sourceLabel);
    const res = dedupeAndUpsertRecord(working, incoming);
    working = res.records;
    await saveScan(res.mergedRecord);
    if (res.merged) {
      mergedCount++;
    } else {
      addedCount++;
    }
  }

  return { records: working, addedCount, mergedCount };
}
