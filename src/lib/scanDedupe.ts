/**
 * @file scanDedupe.ts
 * @description Pure-TypeScript deduplication and smart-merge logic for unifying
 * pre-loaded RSO digital resumes with booth paper-resume scans.
 */

import type { ParsedResumeAts } from "@/lib/resumeTextParser";
import type { ResumeBookCandidate } from "@/types/resumeBook";

export interface ScannedResumeRecord {
  id: string;
  imageDataUrl: string;
  imageFileName: string;
  rawText: string;
  parsed: ParsedResumeAts;
  recruiterNote: string;
  scannedAt: string;
  sources: string[];
  metAtBooth: boolean;
  resumePdfUrl?: string;
}

function norm(val: string | undefined | null): string {
  return (val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Finds an existing candidate index by canonical email first,
 * falling back to normalized Full Name + Graduation Term.
 */
export function findMatchingRecordIndex(
  records: ScannedResumeRecord[],
  candidate: ScannedResumeRecord
): number {
  const targetEmail = norm(candidate.parsed.email);
  if (targetEmail) {
    const emailIdx = records.findIndex((r) => norm(r.parsed.email) === targetEmail);
    if (emailIdx >= 0) return emailIdx;
  }

  const targetName = norm(candidate.parsed.fullName);
  const targetGrad = norm(candidate.parsed.graduationYear);
  if (targetName && targetGrad) {
    const nameGradIdx = records.findIndex(
      (r) =>
        norm(r.parsed.fullName) === targetName &&
        norm(r.parsed.graduationYear) === targetGrad
    );
    if (nameGradIdx >= 0) return nameGradIdx;
  }

  return -1;
}

/**
 * Smart-merges two records for the same student:
 * - Preserves clean digital fields (hosted PDF URL, verified email, projects/work)
 * - Keeps booth scan photo & handwritten/typed booth notes
 * - Combines sources without duplicates
 */
export function mergeScanRecords(
  existing: ScannedResumeRecord,
  incoming: ScannedResumeRecord
): ScannedResumeRecord {
  const mergedSources = Array.from(
    new Set([...(existing.sources || []), ...(incoming.sources || [])])
  );

  const mergedSkills = Array.from(
    new Set([...(existing.parsed.skills || []), ...(incoming.parsed.skills || [])])
  );

  const noteA = existing.recruiterNote.trim();
  const noteB = incoming.recruiterNote.trim();
  let mergedNote = noteA;
  if (noteB && !noteA.includes(noteB)) {
    mergedNote = noteA ? `${noteA} | ${noteB}` : noteB;
  }

  // Prefer whichever record has a clean digital PDF URL as the primary metadata source
  const preferIncomingMeta = !existing.resumePdfUrl && Boolean(incoming.resumePdfUrl);
  const primaryMeta = preferIncomingMeta ? incoming.parsed : existing.parsed;
  const secondaryMeta = preferIncomingMeta ? existing.parsed : incoming.parsed;

  return {
    id: existing.id,
    imageDataUrl: incoming.imageDataUrl || existing.imageDataUrl,
    imageFileName: incoming.imageFileName || existing.imageFileName,
    rawText: existing.rawText || incoming.rawText,
    parsed: {
      fullName: primaryMeta.fullName || secondaryMeta.fullName,
      email: primaryMeta.email || secondaryMeta.email,
      phone: primaryMeta.phone || secondaryMeta.phone,
      major: primaryMeta.major || secondaryMeta.major,
      degreeType: primaryMeta.degreeType || secondaryMeta.degreeType,
      graduationYear: primaryMeta.graduationYear || secondaryMeta.graduationYear,
      gpa: primaryMeta.gpa ?? secondaryMeta.gpa,
      status: primaryMeta.status || secondaryMeta.status,
      skills: mergedSkills,
      bio: primaryMeta.bio || secondaryMeta.bio,
      linkedinUrl: primaryMeta.linkedinUrl || secondaryMeta.linkedinUrl,
      githubUrl: primaryMeta.githubUrl || secondaryMeta.githubUrl,
      portfolioUrl: primaryMeta.portfolioUrl || secondaryMeta.portfolioUrl,
      workExperiences:
        primaryMeta.workExperiences.length > 0
          ? primaryMeta.workExperiences
          : secondaryMeta.workExperiences,
      projects:
        primaryMeta.projects.length > 0
          ? primaryMeta.projects
          : secondaryMeta.projects,
      rawTextPreview: primaryMeta.rawTextPreview || secondaryMeta.rawTextPreview,
    },
    recruiterNote: mergedNote,
    scannedAt: existing.scannedAt || incoming.scannedAt,
    sources: mergedSources,
    metAtBooth: existing.metAtBooth || incoming.metAtBooth,
    resumePdfUrl: existing.resumePdfUrl || incoming.resumePdfUrl,
  };
}

/**
 * Upserts a record into an array with automatic deduplication.
 */
export function dedupeAndUpsertRecord(
  records: ScannedResumeRecord[],
  incoming: ScannedResumeRecord
): { records: ScannedResumeRecord[]; merged: boolean; mergedRecord: ScannedResumeRecord } {
  const matchIdx = findMatchingRecordIndex(records, incoming);
  if (matchIdx === -1) {
    return {
      records: [incoming, ...records],
      merged: false,
      mergedRecord: incoming,
    };
  }

  const mergedRecord = mergeScanRecords(records[matchIdx], incoming);
  const next = [...records];
  next[matchIdx] = mergedRecord;
  return {
    records: next,
    merged: true,
    mergedRecord,
  };
}

/**
 * Converts an RSO ResumeBookCandidate (from /api/resume-book) into a ScannedResumeRecord.
 */
export function rsoCandidateToScanRecord(
  c: ResumeBookCandidate,
  sourceLabel = "RSO Pack"
): ScannedResumeRecord {
  return {
    id: `rso-${c.id}`,
    imageDataUrl: "",
    imageFileName: "",
    rawText: "",
    parsed: {
      fullName: c.name,
      email: c.email,
      major: c.major,
      degreeType: c.degree,
      graduationYear: c.gradDate,
      gpa: c.gpa,
      status: "Seeking Internship",
      skills: c.skills || [],
      bio: c.bio || "",
      workExperiences: (c.workExperiences || []).map((w) => ({
        name: w.name,
        title: w.title,
        description: "",
        startDate: w.startDate,
        endDate: w.endDate,
        currentJob: false,
      })),
      projects: (c.projects || []).map((p) => ({
        name: p.name,
        description: p.description,
        startDate: "",
        current: false,
        projectLinks: [],
      })),
      rawTextPreview: "",
    },
    recruiterNote: c.recruiterNotes || "",
    scannedAt: new Date().toISOString(),
    sources: [sourceLabel],
    metAtBooth: false,
    resumePdfUrl: c.resumePdfUrl,
  };
}
