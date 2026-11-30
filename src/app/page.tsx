"use client";

/**
 * @file page.tsx — Main Student Directory Page (ATS-First Career Fair Edition)
 * @description Lean candidate directory focused on fast search/filtering, job-description
 * matching, direct Resume PDF inspection, and one-click ATS-friendly JSON/CSV exports.
 */

import React, { useState, useRef, Suspense, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Student } from "@/data/students";
import { useDirectoryFilters } from "@/hooks/useDirectoryFilters";
import { useThemeManager } from "@/hooks/useThemeManager";
import { useStudentData } from "@/hooks/useStudentData";
import { useFilteredStudents } from "@/hooks/useFilteredStudents";

import FilterSidebar from "@/components/directory/FilterSidebar";
import FilterSidebarSkeleton from "@/components/directory/FilterSidebarSkeleton";
import StudentCardSkeleton from "@/components/directory/StudentCardSkeleton";
import StudentDirectoryResults from "@/components/directory/StudentDirectoryResults";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import DirectoryStatsHeader from "@/components/directory/DirectoryStatsHeader";
import DirectoryControlBar from "@/components/directory/DirectoryControlBar";
import ActiveFiltersBar from "@/components/directory/ActiveFiltersBar";
import ToastNotification from "@/components/dialogs/ToastNotification";
import { Download, FileSpreadsheet, FolderArchive, MapPin, Sparkles, X } from "lucide-react";
import { UserRole } from "@/hooks/useRoleManager";
import {
  compileResumeBookCandidates,
  exportResumeBookCsv,
  exportResumeBookJson,
  formatResumeUrl,
} from "@/lib/resumeBook";
import { downloadResumesZip } from "@/lib/resumeZip";
import { matchStudentsToJob } from "@/lib/jobMatcher";
import { getSafeUrl } from "@/shared";
import { CHAPTER_CONFIG } from "@/config/chapter";

export type { UserRole };

const SAMPLE_JOB_DESCRIPTION =
  "Embedded Systems Summer 2026 Intern — Seeking Computer Engineering or Electrical Engineering students (May 2026 or Dec 2026) with experience in C++, Python, Embedded Systems, STM32, Linux, or ROS2. Minimum 3.2 GPA.";

function StudentDirectoryContent() {
  const { theme, toggleTheme } = useThemeManager();
  const { students, isLoading } = useStudentData("sponsor");

  // Synced directory filter state from URL search params
  const {
    searchQuery,
    setSearchQuery,
    selectedMajors,
    setSelectedMajors,
    selectedSkills,
    setSelectedSkills,
    selectedGradDates,
    setSelectedGradDates,
    selectedEvents,
    setSelectedEvents,
    selectedProjects,
    setSelectedProjects,
    selectedCompanies,
    setSelectedCompanies,
    skillFilterMode,
    setSkillFilterMode,
    sortBy,
    setSortBy,
    resetAllFilters,
  } = useDirectoryFilters();

  const searchParams = useSearchParams();
  const localParam = searchParams.get("local");
  const sponsorToken = searchParams.get("sponsor");

  // Record sponsor link view when accessed via /?sponsor=<token>
  useEffect(() => {
    if (!sponsorToken) return;
    fetch("/api/sponsor-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "track", token: sponsorToken }),
    }).catch(() => {});
  }, [sponsorToken]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [onlyLocalCoOp, setOnlyLocalCoOp] = useState(() => localParam === "true");
  const [isJobMatcherOpen, setIsJobMatcherOpen] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [isZipping, setIsZipping] = useState(false);

  const { filteredStudents } = useFilteredStudents({
    students,
    searchQuery,
    selectedMajors,
    selectedSkills,
    selectedGradDates,
    selectedEvents,
    selectedProjects,
    selectedCompanies,
    onlyLeaders: false,
    onlyLocalCoOp,
    skillFilterMode,
    sortBy,
    hasFilterPermission: true,
    role: "sponsor",
  });

  // Job Description matching & ranking
  const { criteria: jobCriteria, matches: jobMatches } = useMemo(() => {
    return matchStudentsToJob(filteredStudents, jobDescription);
  }, [filteredStudents, jobDescription]);

  const isJobMatchActive = jobDescription.trim().length > 0;

  const displayedStudents = useMemo(() => {
    if (!isJobMatchActive) return filteredStudents;
    return jobMatches.map((m) => m.student);
  }, [isJobMatchActive, filteredStudents, jobMatches]);

  const matchMetadata = useMemo(() => {
    if (!isJobMatchActive) return undefined;
    const map: Record<string, { score: number; matchReason: string }> = {};
    for (const m of jobMatches) {
      map[m.student.id] = { score: m.score, matchReason: m.matchReason };
    }
    return map;
  }, [isJobMatchActive, jobMatches]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleOpenResume = (student: Student | null) => {
    if (!student) return;
    const safe = getSafeUrl(formatResumeUrl(student));
    if (safe) {
      window.open(safe, "_blank", "noopener,noreferrer");
    }
  };

  const handleExportAtsJson = () => {
    if (displayedStudents.length === 0) return;
    const options = {
      title: CHAPTER_CONFIG.resumeBookTitle,
      sponsorName: sponsorToken || "ATS Import",
      includeGpa: true,
      includeProjects: true,
      includeEvents: true,
      includeDirectResumeLinks: true,
    };
    const compiled = compileResumeBookCandidates(displayedStudents, options);
    exportResumeBookJson(compiled, options);
    notify(`Exported ${compiled.length} candidates to ATS JSON.`);
  };

  const handleExportCsv = () => {
    if (displayedStudents.length === 0) return;
    const options = {
      title: CHAPTER_CONFIG.resumeBookTitle,
      sponsorName: sponsorToken || "ATS Import",
      includeGpa: true,
      includeProjects: true,
      includeEvents: true,
      includeDirectResumeLinks: true,
    };
    const compiled = compileResumeBookCandidates(displayedStudents, options);
    exportResumeBookCsv(compiled, options);
    notify(`Exported ${compiled.length} candidates to CSV.`);
  };

  const handleDownloadZip = async () => {
    if (displayedStudents.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      const { bundledCount, skippedCount } = await downloadResumesZip(displayedStudents);
      if (bundledCount === 0) {
        notify("No locally hosted PDFs in this view (external Drive links open directly).");
      } else {
        notify(
          skippedCount > 0
            ? `Downloaded ${bundledCount} hosted PDFs (${skippedCount} external links skipped).`
            : `Downloaded ${bundledCount} hosted PDFs as ZIP.`
        );
      }
    } finally {
      setIsZipping(false);
    }
  };

  // Metadata metrics for header
  const totalResumes = students.length;
  const majorCount = React.useMemo(() => new Set(students.map((s) => s.major)).size, [students]);
  const totalSkillsCount = React.useMemo(() => {
    const s = new Set<string>();
    students.forEach((st) => st.skills?.forEach((sk) => s.add(sk)));
    return s.size;
  }, [students]);

  // Unique filter facets
  const availableMajors = React.useMemo(() => Array.from(new Set(students.map((s) => s.major))).filter(Boolean).sort(), [students]);
  const availableSkills = React.useMemo(() => {
    const s = new Set<string>();
    students.forEach((st) => st.skills?.forEach((sk) => s.add(sk)));
    return Array.from(s).sort();
  }, [students]);
  const availableGradDates = React.useMemo(() => Array.from(new Set(students.map((s) => s.gradDate))).filter(Boolean).sort(), [students]);
  const availableEvents = React.useMemo(() => {
    const evts = new Set<string>();
    students.forEach((st) => st.events?.forEach((e) => evts.add(e.title)));
    return Array.from(evts).sort();
  }, [students]);
  const availableProjects = React.useMemo(() => {
    const projs = new Set<string>();
    students.forEach((st) => st.projects?.forEach((p) => projs.add(p.name)));
    return Array.from(projs).sort();
  }, [students]);
  const availableCompanies = React.useMemo(() => {
    const comps = new Set<string>();
    students.forEach((st) => st.workExperiences?.forEach((w) => comps.add(w.name)));
    return Array.from(comps).sort();
  }, [students]);

  const removeMajorFilter = (major: string) => setSelectedMajors(selectedMajors.filter((m) => m !== major));
  const removeSkillFilter = (skill: string) => setSelectedSkills(selectedSkills.filter((s) => s !== skill));
  const removeGradFilter = (date: string) => setSelectedGradDates(selectedGradDates.filter((d) => d !== date));
  const removeEventFilter = (evtTitle: string) => setSelectedEvents(selectedEvents.filter((e) => e !== evtTitle));
  const removeProjectFilter = (projName: string) => setSelectedProjects(selectedProjects.filter((p) => p !== projName));
  const removeCompanyFilter = (company: string) => setSelectedCompanies(selectedCompanies.filter((c) => c !== company));

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-900 relative pb-16">
      {/* Primary Career Fair Navbar */}
      <DirectoryNavbar
        theme={theme}
        toggleTheme={toggleTheme}
        onExportCsv={handleExportCsv}
      />

      {/* Directory Stats Dashboard Banner */}
      <DirectoryStatsHeader
        title="Candidate Directory"
        description="Search parsed resumes, paste a job description to rank matches, and export ATS-ready JSON or CSV."
        totalResumes={totalResumes}
        majorCount={majorCount}
        totalSkillsCount={totalSkillsCount}
      >
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {/* Match Job Description Toggle */}
          <button
            type="button"
            onClick={() => setIsJobMatcherOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
              isJobMatcherOpen || isJobMatchActive
                ? "bg-black text-white border-black font-black"
                : "bg-white text-black border-neutral-300 hover:bg-neutral-50 font-semibold"
            }`}
            title="Paste a job description to rank and filter matching candidates"
          >
            <Sparkles size={13} className={isJobMatcherOpen || isJobMatchActive ? "text-white" : "text-black"} />
            <span>Match Job Description</span>
          </button>

          {/* Local Co-Op Quick Filter */}
          <button
            type="button"
            onClick={() => {
              const nextVal = !onlyLocalCoOp;
              setOnlyLocalCoOp(nextVal);
              const url = new URL(window.location.href);
              if (nextVal) {
                url.searchParams.set("local", "true");
              } else {
                url.searchParams.delete("local");
              }
              window.history.pushState(null, "", url.pathname + (url.search ? url.search : ""));
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
              onlyLocalCoOp
                ? "bg-black text-white border-black font-black"
                : "bg-white text-black border-neutral-300 hover:bg-neutral-50 font-semibold"
            }`}
            title="Filter for candidates seeking local part-time co-ops"
          >
            <MapPin size={13} className={onlyLocalCoOp ? "text-white" : "text-black"} />
            <span className="hidden sm:inline">Local / Co-Op</span>
            <span className="sm:hidden">Co-Op</span>
          </button>

          {/* Export ATS JSON Button */}
          <button
            type="button"
            onClick={handleExportAtsJson}
            disabled={displayedStudents.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 transition-colors cursor-pointer shadow-2xs disabled:opacity-40 shrink-0"
          >
            <Download size={13} />
            <span>ATS JSON</span>
          </button>

          {/* Download Hosted Resumes ZIP */}
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={displayedStudents.length === 0 || isZipping}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-black text-xs font-bold hover:bg-neutral-50 transition-colors cursor-pointer shadow-2xs disabled:opacity-40 shrink-0"
            title="Bundle hosted Resume PDFs into a ZIP archive"
          >
            <FolderArchive size={13} />
            <span>{isZipping ? "Zipping..." : "PDF ZIP"}</span>
          </button>

          {/* Primary Export CSV Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={displayedStudents.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer shadow-2xs disabled:opacity-40 shrink-0"
          >
            <FileSpreadsheet size={13} className="text-white" />
            <span>Export CSV ({displayedStudents.length})</span>
          </button>
        </div>
      </DirectoryStatsHeader>

      {/* Paste Job Description Matcher Panel */}
      {(isJobMatcherOpen || isJobMatchActive) && (
        <section className="max-w-7xl w-full mx-auto px-4 mb-5">
          <div className="bg-white border border-neutral-300 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-black" />
                <h2 className="text-xs font-black uppercase tracking-wider text-black">
                  Paste Job Description to Filter &amp; Rank Candidates
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJobDescription(SAMPLE_JOB_DESCRIPTION)}
                  className="text-xs font-bold text-neutral-600 hover:text-black cursor-pointer"
                >
                  Try Sample JD
                </button>
                {jobDescription && (
                  <button
                    type="button"
                    onClick={() => setJobDescription("")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-neutral-500 hover:text-black cursor-pointer"
                  >
                    <X size={13} />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste your job description or role requirements (skills, major, graduation term, min GPA) to rank matching candidates and export them to your ATS..."
              className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-neutral-50 border border-neutral-300 focus:bg-white focus:border-black focus:outline-none text-black"
            />

            {isJobMatchActive && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                <span className="font-bold text-black">
                  {displayedStudents.length} {displayedStudents.length === 1 ? "match" : "matches"} found
                </span>
                {jobCriteria.skills.map((s) => (
                  <span key={s} className="px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 font-semibold text-black">
                    {s}
                  </span>
                ))}
                {jobCriteria.majors.map((m) => (
                  <span key={m} className="px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 font-semibold text-black">
                    {m}
                  </span>
                ))}
                {jobCriteria.gradYears.map((y) => (
                  <span key={y} className="px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 font-semibold text-black">
                    Class of {y}
                  </span>
                ))}
                {jobCriteria.roleType && (
                  <span className="px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 font-semibold text-black">
                    {jobCriteria.roleType}
                  </span>
                )}
                {jobCriteria.minGpa !== undefined && (
                  <span className="px-2 py-0.5 rounded-full bg-neutral-100 border border-neutral-300 font-semibold text-black">
                    GPA ≥ {jobCriteria.minGpa}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Secondary Search & Sort Utility Header */}
      <DirectoryControlBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortBy={sortBy}
        setSortBy={setSortBy}
        viewMode="grid"
        setViewMode={() => {}}
        role="sponsor"
        searchInputRef={searchInputRef}
      />

      {/* Primary Layout Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 w-full flex flex-col min-[1056px]:flex-row gap-6 mt-6 items-start">
        {/* Dynamic Faceted Filters */}
        {isLoading ? (
          <div className="w-full min-[1056px]:w-64 shrink-0 min-[1056px]:sticky min-[1056px]:top-20">
            <FilterSidebarSkeleton />
          </div>
        ) : (
          <FilterSidebar
            selectedMajors={selectedMajors}
            setSelectedMajors={setSelectedMajors}
            selectedSkills={selectedSkills}
            setSelectedSkills={setSelectedSkills}
            selectedGradDates={selectedGradDates}
            setSelectedGradDates={setSelectedGradDates}
            selectedEvents={selectedEvents}
            setSelectedEvents={setSelectedEvents}
            selectedProjects={selectedProjects}
            setSelectedProjects={setSelectedProjects}
            selectedCompanies={selectedCompanies}
            setSelectedCompanies={setSelectedCompanies}
            skillFilterMode={skillFilterMode}
            setSkillFilterMode={setSkillFilterMode}
            adminMode={false}
            availableMajors={availableMajors}
            availableSkills={availableSkills}
            availableGradDates={availableGradDates}
            availableEvents={availableEvents}
            availableProjects={availableProjects}
            availableCompanies={availableCompanies}
            role="sponsor"
            onResetAll={resetAllFilters}
          />
        )}

        {/* Results directory area */}
        <div className="grow flex flex-col gap-4">
          <ActiveFiltersBar
            selectedMajors={selectedMajors}
            removeMajorFilter={removeMajorFilter}
            selectedGradDates={selectedGradDates}
            removeGradFilter={removeGradFilter}
            selectedSkills={selectedSkills}
            removeSkillFilter={removeSkillFilter}
            selectedEvents={selectedEvents}
            removeEventFilter={removeEventFilter}
            selectedProjects={selectedProjects}
            removeProjectFilter={removeProjectFilter}
            selectedCompanies={selectedCompanies}
            removeCompanyFilter={removeCompanyFilter}
            onClearAll={resetAllFilters}
          />

          <StudentDirectoryResults
            isLoading={isLoading}
            filteredStudents={displayedStudents}
            viewMode="grid"
            adminMode={false}
            canFilter={true}
            isRecruiter={false}
            onSelectStudent={handleOpenResume}
            onResetAllFilters={() => {
              resetAllFilters();
              setJobDescription("");
            }}
            matchMetadata={matchMetadata}
          />
        </div>
      </main>

      {/* Action feedback toast */}
      <ToastNotification toastMessage={toastMessage} />
    </div>
  );
}

export default function StudentDirectoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col min-h-screen bg-slate-50 p-8 animate-pulse text-slate-400">
          <div className="h-12 w-full bg-slate-200 rounded-2xl mb-6" />
          <div className="max-w-7xl w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            <FilterSidebarSkeleton />
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              <StudentCardSkeleton />
              <StudentCardSkeleton />
            </div>
          </div>
        </div>
      }
    >
      <StudentDirectoryContent />
    </Suspense>
  );
}
