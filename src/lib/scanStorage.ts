/**
 * @file scanStorage.ts
 * @description Offline-first IndexedDB persistence for the /scan phone paper-resume scanner.
 * Requires zero user accounts or network connectivity at career fair booths.
 */

import type { ParsedResumeAts } from "@/lib/resumeTextParser";

export interface ScannedResumeRecord {
  id: string;
  imageDataUrl: string;
  imageFileName: string;
  rawText: string;
  parsed: ParsedResumeAts;
  recruiterNote: string;
  scannedAt: string;
}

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

export async function loadScans(): Promise<ScannedResumeRecord[]> {
  try {
    const db = await openScanDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as ScannedResumeRecord[];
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
