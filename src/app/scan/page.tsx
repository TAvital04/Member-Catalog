"use client";

import React, { useEffect, useState } from "react";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import { parseResumeText } from "@/lib/resumeTextParser";
import {
  clearAllScans,
  deleteScan,
  loadScans,
  saveScan,
  ScannedResumeRecord,
} from "@/lib/scanStorage";
import { exportScansCsv, exportScansJson, exportScansZip } from "@/lib/scanExport";
import {
  Camera,
  Download,
  FileSpreadsheet,
  FolderArchive,
  Sparkles,
  Trash2,
  WifiOff,
  CheckCircle2,
} from "lucide-react";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function PaperResumeScannerPage() {
  const [scans, setScans] = useState<ScannedResumeRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAiBusyId, setIsAiBusyId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    loadScans().then((rows) => {
      setScans(rows);
      setIsLoaded(true);
    });
  }, []);

  const flash = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3000);
  };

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
    await handleUpdateScan({
      ...scan,
      rawText,
      parsed,
    });
    flash("Parsed text locally (offline).");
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
        await handleUpdateScan({
          ...scan,
          parsed: payload.data,
        });
        flash(
          payload.parserMode === "llm"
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

  const handleDelete = async (id: string) => {
    await deleteScan(id);
    setScans((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearAll = async () => {
    await clearAllScans();
    setScans([]);
    flash("Cleared local scanner storage.");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-16">
      <DirectoryNavbar onExportCsv={() => exportScansCsv(scans)} />

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Header Card */}
        <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-300 mb-2">
                <WifiOff size={11} />
                <span>Zero-Account • Offline IndexedDB</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-black tracking-tight">
                Booth Paper Resume Scanner
              </h1>
              <p className="text-xs text-neutral-600 mt-1">
                Snap photos of paper resumes on your phone during the fair. Everything stays in local browser storage until you export CSV, ATS JSON, or a ZIP of images.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer shrink-0 shadow-2xs">
              <Camera size={15} />
              <span>Scan / Add Photos</span>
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

          {/* Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-200">
            <span className="text-xs font-bold text-neutral-700">
              {scans.length} {scans.length === 1 ? "resume" : "resumes"} stored on this device
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportScansCsv(scans)}
                disabled={scans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                <FileSpreadsheet size={13} />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => exportScansJson(scans)}
                disabled={scans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <Download size={13} />
                <span>ATS JSON</span>
              </button>

              <button
                type="button"
                onClick={() => exportScansZip(scans)}
                disabled={scans.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <FolderArchive size={13} />
                <span>Images ZIP</span>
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

        {/* Scanned Resumes List */}
        {!isLoaded ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 text-xs text-neutral-500">
            Loading local scans...
          </div>
        ) : scans.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-2">
            <Camera size={28} className="mx-auto text-neutral-400" />
            <p className="text-sm font-bold text-black">No paper resumes scanned yet</p>
            <p className="text-xs text-neutral-500">
              Tap &ldquo;Scan / Add Photos&rdquo; above to capture resumes with your phone camera.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {scans.map((scan) => (
              <div
                key={scan.id}
                className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row gap-4"
              >
                {/* Thumbnail Preview */}
                <div className="w-full md:w-44 shrink-0">
                  <img
                    src={scan.imageDataUrl}
                    alt={scan.parsed.fullName || scan.imageFileName}
                    className="w-full h-48 md:h-56 object-cover rounded-xl border border-neutral-200 bg-neutral-100"
                  />
                  <div className="flex items-center justify-between mt-2 text-[10px] text-neutral-500">
                    <span className="truncate">{scan.imageFileName}</span>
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
                      placeholder="Optional: Paste OCR / Live Text from photo to auto-fill fields..."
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
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
