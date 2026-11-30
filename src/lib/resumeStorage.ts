/**
 * @file resumeStorage.ts
 * @description Stores and retrieves uploaded student Resume PDFs in PostgreSQL
 * (with a development-only in-memory fallback) so recruiters never hit broken Drive links.
 */

import { db, resumeFiles } from "@/db";
import { eq } from "drizzle-orm";
import { isProductionDbRequired } from "@/lib/dbGuard";

export interface StoredResumeFile {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
}

const globalForResumes = globalThis as unknown as {
  __resumeFilesStore?: Map<string, StoredResumeFile>;
};

if (!globalForResumes.__resumeFilesStore) {
  globalForResumes.__resumeFilesStore = new Map();
}

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export async function saveResumeFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): Promise<StoredResumeFile> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 200) || "resume.pdf";
  const contentBase64 = buffer.toString("base64");

  try {
    const [inserted] = await db
      .insert(resumeFiles)
      .values({
        fileName: safeName,
        mimeType: mimeType || "application/pdf",
        sizeBytes: buffer.length,
        contentBase64,
      })
      .returning();

    return inserted;
  } catch (err) {
    if (isProductionDbRequired()) {
      throw err;
    }
    const id = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const record: StoredResumeFile = {
      id,
      fileName: safeName,
      mimeType: mimeType || "application/pdf",
      sizeBytes: buffer.length,
      contentBase64,
    };
    globalForResumes.__resumeFilesStore!.set(id, record);
    return record;
  }
}

export async function getResumeFile(id: string): Promise<StoredResumeFile | null> {
  try {
    const rows = await db
      .select({
        id: resumeFiles.id,
        fileName: resumeFiles.fileName,
        mimeType: resumeFiles.mimeType,
        sizeBytes: resumeFiles.sizeBytes,
        contentBase64: resumeFiles.contentBase64,
      })
      .from(resumeFiles)
      .where(eq(resumeFiles.id, id))
      .limit(1);

    if (rows[0]) return rows[0];
  } catch {
    // Fall through to dev store if DB is unavailable in development
  }

  if (!isProductionDbRequired()) {
    return globalForResumes.__resumeFilesStore!.get(id) || null;
  }

  return null;
}
