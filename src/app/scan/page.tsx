"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import { parseResumeText } from "@/lib/resumeTextParser";
import {
  clearAllScans,
  deleteScan,
  importRsoPackToStorage,
  loadScans,
  saveScan,
  ScannedResumeRecord,
  upsertScanWithDedupe,
} from "@/lib/scanStorage";
import { exportScansCsv, exportScansJson, exportScansZip } from "@/lib/scanExport";
import { CHAPTER_CONFIG } from "@/config/chapter";
import { getSafeUrl } from "@/shared";
import {
  Camera,
  Download,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Sparkles,
  Trash2,
  WifiOff,
  CheckCircle2,
  PackagePlus,
  UserCheck,
} from "lucide-react";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function PaperResumeScannerContent() {
  const searchParams = useSearchParams();
  const importParam = searchParams.get("import");

  const [scans, setScans] = useState<ScannedResumeRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAiBusyId, setIsAiBusyId] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "booth" | "rso">("all");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const autoImportedRef = useRef(false);

  const flash = useCallback((msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 4000);
  }, []);

  const handleImportRsoPack = useCallback(
    async (tokenOrLabel: string, currentRows?: ScannedResumeRecord[]) => {
      setIsImporting(true);
      try {
        const res = await fetch(
          `/api/resume-book?sponsor=${encodeURIComponent(tokenOrLabel)}`
        );
        const payload = await res.json();
        if (!res.ok || !payload.success || !Array.isArray(payload.candidates)) {
          flash("Could not import RSO pack.");
          return;
        }

        if (tokenOrLabel && tokenOrLabel !== "chapter") {
          fetch("/api/sponsor-links", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "track", token: tokenOrLabel }),
          }).catch(() => {});
        }

        const base = currentRows ?? scans;
        const sourceLabel = CHAPTER_CONFIG.chapterName;
        const { records, addedCount, mergedCount } = await importRsoPackToStorage(
          base,
          payload.candidates,
          sourceLabel
        );
        setScans(records);
        flash(
          `Imported ${addedCount} RSO candidates${
            mergedCount > 0 ? ` (${mergedCount} merged with existing scans)` : ""
          }.`
        );
      } catch {
        flash("Offline — connect to Wi-Fi to import the RSO pack.");
      } finally {
        setIsImporting(false);
      }
    },
    [scans, flash]
  );

  useEffect(() => {
    loadScans().then(async (rows) => {
      setScans(rows);
      setIsLoaded(true);

      if (importParam && !autoImportedRef.current) {
        autoImportedRef.current = true;
        await handleImportRsoPack(importParam, rows);
      }
    });
  }, [importParam, handleImportRsoPack]);

  const displayedScans = useMemo(() => {
    if (filterMode === "booth") return scans.filter((s) => s.metAtBooth);
    if (filterMode === "rso") {
      return scans.filter((s) =>
        (s.sources || []).some((src) => src !== "Booth Scan")
      );
    }
    return scans;
  }, [scans, filterMode]);

  const handleCapturePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const newRecords: ScannedResumeRecord[] = [];
    for (const file of files) {
      const dataUrl = await readFileAsDataUrl(file);
      const id = `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const record: ScannedResumeRecord = {
        id,
        imageDataUrl: dataUrl,
        imageFileName: file.name || `resume_${id}.jpg`,
        rawText: "",
        parsed: parseResumeText(""),
        recruiterNote: "",
        scannedAt: new Date().toISOString(),
        sources: ["Booth Scan"],
        metAtBooth: true,
      };
      await saveScan(record);
      newRecords.push(record);
    }

    setScans((prev) => [...newRecords, ...prev]);
    flash(`Saved ${newRecords.length} scanned resume${newRecords.length > 1 ? "s" : ""} locally.`);
    e.target.value = "";
  };

  const handleUpdateScan = async (updated: ScannedResumeRecord) => {
    setScans((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    await saveScan(updated);
  };

  const handleOfflineParse = async (scan: ScannedResumeRecord, rawText: string) => {
    const parsed = parseResumeText(rawText);
    const candidate: ScannedResumeRecord = {
      ...scan,
      rawText,
      parsed,
    };
    const { records, merged } = await upsertScanWithDedupe(scans, candidate);
    setScans(records);
    flash(
      merged
        ? "Matched & merged with existing RSO profile (no duplicate created)."
        : "Parsed text locally (offline)."
    );
  };

  const handleAiPolish = async (scan: ScannedResumeRecord) => {
    if (!scan.rawText.trim()) return;
    setIsAiBusyId(scan.id);
    try {
      const res = await fetch("/api/parse-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: scan.rawText }),
      });
      const payload = await res.json();
      if (res.ok && payload.success && payload.data) {
        const candidate: ScannedResumeRecord = {
          ...scan,
          parsed: payload.data,
        };
        const { records, merged } = await upsertScanWithDedupe(scans, candidate);
        setScans(records);
        flash(
          merged
            ? "AI parsed & merged with existing RSO profile (no duplicate)."
            : payload.parserMode === "llm"
            ? "Enhanced fields with AI."
            : "Parsed fields via server."
        );
      }
    } catch {
      flash("Offline — using local parser instead.");
    } finally {
      setIsAiBusyId(null);
    }
  };

  const handleCheckDuplicate = async (scan: ScannedResumeRecord) => {
    const { records, merged } = await upsertScanWithDedupe(scans, scan);
    setScans(records);
    flash(
      merged
        ? "Merged with matching candidate profile (duplicate removed)."
        : "No duplicate found for this candidate."
    );
  };

  const handleDelete = async (id: string) => {
    await deleteScan(id);
    setScans((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearAll = async () => {
    await clearAllScans();
    setScans([]);
    flash("Cleared local workspace.");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-16">
      <DirectoryNavbar onExportCsv={() => exportScansCsv(displayedScans)} />

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Header Card */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-300 mb-2">
                <WifiOff size={11} />
                <span>Zero-Account • Unified Offline Workspace</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-black tracking-tight">
                Career Fair Booth Scanner &amp; Local Roster
              </h1>
              <p className="text-xs text-neutral-600 mt-1">
                Snap photos of paper resumes or 1-click import an RSO pack into local storage. Duplicates merge automatically by email or name+grad.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleImportRsoPack(importParam || "chapter")}
                disabled={isImporting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:border-black transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
              >
                <PackagePlus size={14} />
                <span>{isImporting ? "Importing..." : "Import RSO Pack"}</span>
              </button>

              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer shadow-2xs">
                <Camera size={15} />
                <span>Scan Paper</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={handleCapturePhotos}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Filter Pills & Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200">
            <div className="inline-flex p-0.5 rounded-xl bg-neutral-100 border border-neutral-200 text-xs font-bold">
              {(
                [
                  { id: "all", label: `All (${scans.length})` },
                  {
                    id: "booth",
                    label: `Met at Booth (${scans.filter((s) => s.metAtBooth).length})`,
                  },
                  {
                    id: "rso",
                    label: `RSO Pack (${
                      scans.filter((s) =>
                        (s.sources || []).some((src) => src !== "Booth Scan")
                      ).length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    filterMode === tab.id
                      ? "bg-black text-white shadow-2xs"
                      : "text-neutral-600 hover:text-black"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportScansCsv(displayedScans)}
                disabled={displayedScans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                <FileSpreadsheet size={13} />
                <span>Export CSV ({displayedScans.length})</span>
              </button>

              <button
                type="button"
                onClick={() => exportScansJson(displayedScans)}
                disabled={displayedScans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <Download size={13} />
                <span>ATS JSON</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const count = await exportScansZip(displayedScans);
                  if (count === 0) {
                    flash("No local images or hosted PDFs to bundle in this view.");
                  } else {
                    flash(`Bundled ${count} files into ZIP.`);
                  }
                }}
                disabled={displayedScans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <FolderArchive size={13} />
                <span>Bundle ZIP</span>
              </button>

              {scans.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-neutral-200 text-neutral-500 hover:text-red-600 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {statusBanner && (
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold shadow-sm">
            <CheckCircle2 size={14} />
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Unified Candidate List */}
        {!isLoaded ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 text-xs text-neutral-500">
            Loading local workspace...
          </div>
        ) : displayedScans.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-2">
            <Camera size={28} className="mx-auto text-neutral-400" />
            <p className="text-sm font-bold text-black">No candidates in this view</p>
            <p className="text-xs text-neutral-500">
              Tap &ldquo;Scan Paper&rdquo; to photograph a resume or &ldquo;Import RSO Pack&rdquo; to pre-load chapter candidates.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayedScans.map((scan) => {
              const safePdfUrl = scan.resumePdfUrl ? getSafeUrl(scan.resumePdfUrl) : null;
              return (
                <div
                  key={scan.id}
                  className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row gap-4"
                >
                  {/* Thumbnail or Digital PDF Card */}
                  <div className="w-full md:w-44 shrink-0 flex flex-col justify-between gap-2">
                    {scan.imageDataUrl ? (
                      <img
                        src={scan.imageDataUrl}
                        alt={scan.parsed.fullName || scan.imageFileName}
                        className="w-full h-44 md:h-48 object-cover rounded-xl border border-neutral-200 bg-neutral-100"
                      />
                    ) : (
                      <div className="w-full h-36 md:h-44 rounded-xl border border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center p-3 text-center gap-2">
                        <FileText size={24} className="text-neutral-500" />
                        <span className="text-[11px] font-bold text-black">
                          Digital RSO Resume
                        </span>
                        {safePdfUrl && (
                          <a
                            href={safePdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-black text-white text-[10px] font-bold hover:bg-neutral-800"
                          >
                            View PDF
                          </a>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1">
                      {(scan.sources || []).map((src) => (
                        <span
                          key={src}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 text-neutral-800"
                        >
                          {src}
                        </span>
                      ))}
                      {scan.metAtBooth && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black text-white">
                          <UserCheck size={10} />
                          Met at Booth
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-neutral-500">
                      <span className="truncate">{scan.imageFileName || "Digital"}</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(scan.id)}
                        className="text-neutral-500 hover:text-red-600 font-bold cursor-pointer ml-2"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Editable Fields & OCR Paste */}
                  <div className="flex-1 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={scan.parsed.fullName}
                        onChange={(e) =>
                          handleUpdateScan({
                            ...scan,
                            parsed: { ...scan.parsed, fullName: e.target.value },
                          })
                        }
                        placeholder="Candidate Name"
                        className="px-3 py-1.5 text-xs font-bold rounded-lg border border-neutral-300 focus:border-black focus:outline-none"
                      />
                      <input
                        type="email"
                        value={scan.parsed.email}
                        onChange={(e) =>
                          handleUpdateScan({
                            ...scan,
                            parsed: { ...scan.parsed, email: e.target.value },
                          })
                        }
                        placeholder="Email"
                        className="px-3 py-1.5 text-xs rounded-lg border border-neutral-300 focus:border-black focus:outline-none"
                      />
                      <input
                        type="text"
                        value={scan.parsed.major}
                        onChange={(e) =>
                          handleUpdateScan({
                            ...scan,
                            parsed: { ...scan.parsed, major: e.target.value },
                          })
                        }
                        placeholder="Major"
                        className="px-3 py-1.5 text-xs rounded-lg border border-neutral-300 focus:border-black focus:outline-none"
                      />
                      <input
                        type="text"
                        value={scan.parsed.graduationYear}
                        onChange={(e) =>
                          handleUpdateScan({
                            ...scan,
                            parsed: { ...scan.parsed, graduationYear: e.target.value },
                          })
                        }
                        placeholder="Graduation Term (e.g. May 2026)"
                        className="px-3 py-1.5 text-xs rounded-lg border border-neutral-300 focus:border-black focus:outline-none"
                      />
                    </div>

                    <input
                      type="text"
                      value={scan.parsed.skills.join(", ")}
                      onChange={(e) =>
                        handleUpdateScan({
                          ...scan,
                          parsed: {
                            ...scan.parsed,
                            skills: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          },
                        })
                      }
                      placeholder="Skills (comma-separated)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-neutral-300 focus:border-black focus:outline-none"
                    />

                    <input
                      type="text"
                      value={scan.recruiterNote}
                      onChange={(e) =>
                        handleUpdateScan({ ...scan, recruiterNote: e.target.value })
                      }
                      placeholder="Quick booth note (e.g. Strong embedded, follow up for Summer 2026)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-neutral-300 bg-neutral-50 focus:bg-white focus:border-black focus:outline-none"
                    />

                    <div className="space-y-1.5 pt-1">
                      <textarea
                        rows={2}
                        value={scan.rawText}
                        onChange={(e) =>
                          handleUpdateScan({ ...scan, rawText: e.target.value })
                        }
                        placeholder="Optional: Paste OCR / Live Text from photo to auto-fill & merge duplicates..."
                        className="w-full px-3 py-1.5 text-[11px] rounded-lg border border-neutral-200 bg-neutral-50 focus:bg-white focus:border-black focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOfflineParse(scan, scan.rawText)}
                          disabled={!scan.rawText.trim()}
                          className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 text-[11px] font-bold text-black hover:border-black disabled:opacity-40 cursor-pointer"
                        >
                          Parse Offline
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAiPolish(scan)}
                          disabled={!scan.rawText.trim() || isAiBusyId === scan.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-white text-[11px] font-bold hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Sparkles size={11} />
                          <span>{isAiBusyId === scan.id ? "Polishing..." : "AI Clean-Up (Online)"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCheckDuplicate(scan)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-neutral-300 text-[11px] font-semibold text-neutral-700 hover:text-black cursor-pointer"
                        >
                          Check &amp; Merge Duplicate
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function PaperResumeScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-400">
          Loading Booth Scanner...
        </div>
      }
    >
      <PaperResumeScannerContent />
    </Suspense>
  );
}
