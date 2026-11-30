/**
 * @file scanExport.ts
 * @description Offline export helpers (CSV, ATS JSON, and ZIP of scanned images)
 * for paper resumes captured on /scan.
 */

import type { ScannedResumeRecord } from "@/lib/scanStorage";
import { buildZipBlob } from "@/lib/resumeZip";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportScansCsv(
  scans: ScannedResumeRecord[],
  filename = "career_fair_scanned_resumes.csv"
): void {
  if (typeof window === "undefined" || scans.length === 0) return;

  const esc = (val: string | number | undefined | null) => {
    if (val === undefined || val === null) return '""';
    return `"${String(val).replace(/"/g, '""')}"`;
  };

  const headers = [
    "Candidate Name",
    "Email",
    "Phone",
    "Major",
    "Degree",
    "Graduation Term",
    "GPA",
    "Seeking Status",
    "Technical Skills",
    "Recruiter Note",
    "Scanned Image File",
    "Scanned At",
  ];

  const rows = scans.map((s) =>
    [
      esc(s.parsed.fullName || "Unparsed Candidate"),
      esc(s.parsed.email),
      esc(s.parsed.phone),
      esc(s.parsed.major),
      esc(s.parsed.degreeType),
      esc(s.parsed.graduationYear),
      esc(s.parsed.gpa),
      esc(s.parsed.status),
      esc(s.parsed.skills.join("; ")),
      esc(s.recruiterNote),
      esc(s.imageFileName),
      esc(s.scannedAt),
    ].join(",")
  );

  const csv = [headers.map((h) => esc(h)).join(","), ...rows].join("\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), filename);
}

export function exportScansJson(
  scans: ScannedResumeRecord[],
  filename = "career_fair_scanned_resumes_ats.json"
): void {
  if (typeof window === "undefined" || scans.length === 0) return;

  const payload = {
    schema: "ats-scanned-resumes-v1",
    exportedAt: new Date().toISOString(),
    total: scans.length,
    candidates: scans.map((s) => ({
      id: s.id,
      fullName: s.parsed.fullName,
      email: s.parsed.email,
      phone: s.parsed.phone,
      major: s.parsed.major,
      degreeType: s.parsed.degreeType,
      graduationYear: s.parsed.graduationYear,
      gpa: s.parsed.gpa,
      status: s.parsed.status,
      skills: s.parsed.skills,
      bio: s.parsed.bio,
      workExperiences: s.parsed.workExperiences,
      projects: s.parsed.projects,
      recruiterNote: s.recruiterNote,
      imageFileName: s.imageFileName,
      scannedAt: s.scannedAt,
    })),
  };

  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    filename
  );
}

export function exportScansZip(
  scans: ScannedResumeRecord[],
  filename = "career_fair_scanned_images.zip"
): void {
  if (typeof window === "undefined" || scans.length === 0) return;

  const files: Array<{ name: string; data: Uint8Array }> = [];
  for (let i = 0; i < scans.length; i++) {
    const scan = scans[i];
    const commaIdx = scan.imageDataUrl.indexOf(",");
    if (commaIdx === -1) continue;
    const base64 = scan.imageDataUrl.slice(commaIdx + 1);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let j = 0; j < binary.length; j++) {
      bytes[j] = binary.charCodeAt(j);
    }
    const safeCandidate =
      (scan.parsed.fullName || `scan_${i + 1}`).replace(/[^a-zA-Z0-9_-]+/g, "_");
    const ext = scan.imageFileName.split(".").pop() || "jpg";
    files.push({
      name: `${safeCandidate}_${i + 1}.${ext}`,
      data: bytes,
    });
  }

  if (files.length === 0) return;
  triggerDownload(buildZipBlob(files), filename);
}
