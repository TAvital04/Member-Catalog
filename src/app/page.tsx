"use client";

/**
 * @file page.tsx — Main Student Directory Page (Career Fair Edition)
 * @description Primary entry point for the Member Catalog candidate directory.
 * Orchestrates multi-parametric filtering, layout toggling, real-time student profile modals,
 * recruiter talent shortlists, and batch Resume Book exports.
 */

import React, { useState, useRef, Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Student } from "@/data/students";
import { getStudentSlug, findStudentBySlugOrId } from "@/lib/studentSlug";
import { useDirectoryFilters } from "@/hooks/useDirectoryFilters";
import { useThemeManager } from "@/hooks/useThemeManager";
import { useStudentData } from "@/hooks/useStudentData";
import { useFilteredStudents } from "@/hooks/useFilteredStudents";

import FilterSidebar from "@/components/directory/FilterSidebar";
import FilterSidebarSkeleton from "@/components/directory/FilterSidebarSkeleton";
import StudentCardSkeleton from "@/components/directory/StudentCardSkeleton";
import StudentDirectoryResults from "@/components/directory/StudentDirectoryResults";
import PortfolioModal from "@/components/modal/PortfolioModal";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import DirectoryStatsHeader from "@/components/directory/DirectoryStatsHeader";
import DirectoryControlBar from "@/components/directory/DirectoryControlBar";
import ActiveFiltersBar from "@/components/directory/ActiveFiltersBar";
import ShortlistToolbar from "@/components/directory/ShortlistToolbar";
import ResumeBookModal from "@/components/modal/ResumeBookModal";
import ResumeBookViewer from "@/components/resumebook/ResumeBookViewer";
import ConfirmDialog from "@/components/dialogs/ConfirmDialog";
import ToastNotification from "@/components/dialogs/ToastNotification";
import { BookOpen, MapPin, Bookmark } from "lucide-react";
import { useRoleManager, UserRole } from "@/hooks/useRoleManager";
import { useRecruiterShortlist } from "@/hooks/useRecruiterShortlist";
import { ResumeBookOptions } from "@/types/resumeBook";
import { compileResumeBookCandidates } from "@/lib/resumeBook";

export type { UserRole };

function StudentDirectoryContent() {
  const { theme, toggleTheme } = useThemeManager();
  const { role } = useRoleManager();
  const { students, setStudents, isLoading } = useStudentData("sponsor");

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
  const memberParam = searchParams.get("member") || searchParams.get("student") || searchParams.get("candidate");
  const shortlistParam = searchParams.get("shortlist");
  const resumeBookParam = searchParams.get("resumeBook");
  const localParam = searchParams.get("local");
  const sponsorToken = searchParams.get("sponsor");

  // Recruiter shortlist management (scoped per sponsor link token when provided)
  const isRecruiter = true;
  const hasFilterPermission = true;
  const shortlist = useRecruiterShortlist(
    sponsorToken ? `sponsor_${sponsorToken.toLowerCase()}` : "career_fair_recruiter"
  );

  // Record sponsor link view when accessed via /?sponsor=<token>
  useEffect(() => {
    if (!sponsorToken) return;
    fetch("/api/sponsor-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "track", token: sponsorToken }),
    }).catch(() => {});
  }, [sponsorToken]);

  // Visual layout & view states
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [onlyLocalCoOp, setOnlyLocalCoOp] = useState(() => localParam === "true");
  const [onlyShortlisted, setOnlyShortlisted] = useState(() => shortlistParam === "true");
  const [selectedShortlistCategory, setSelectedShortlistCategory] = useState<string>("all");
  const [isResumeBookModalOpen, setIsResumeBookModalOpen] = useState(false);
  const [resumeBookScope, setResumeBookScope] = useState<"filtered" | "shortlist" | "all">("filtered");
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [activeResumeBookOptions, setActiveResumeBookOptions] = useState<ResumeBookOptions | null>(null);

  // Auto-open student portfolio when member/student is in URL
  useEffect(() => {
    if (students.length === 0) return;
    if (memberParam) {
      const match = findStudentBySlugOrId(students, memberParam);
      if (match) {
        setSelectedStudent(match);
      }
    } else {
      setSelectedStudent(null);
    }
  }, [students, memberParam]);

  // Sync shortlist flags from URL params
  useEffect(() => {
    setOnlyShortlisted(shortlistParam === "true");
    if (resumeBookParam === "true") {
      setIsResumeBookModalOpen(true);
    }
  }, [shortlistParam, resumeBookParam]);

  const handleSelectStudent = (student: Student | null) => {
    setSelectedStudent(student);
    const url = new URL(window.location.href);
    if (student) {
      const slug = getStudentSlug(student);
      url.searchParams.set("member", slug);
    } else {
      url.searchParams.delete("member");
      url.searchParams.delete("student");
      url.searchParams.delete("candidate");
    }
    window.history.pushState(null, "", url.pathname + (url.search ? url.search : ""));
  };

  const handleSetShortlistFilter = (val: boolean) => {
    setOnlyShortlisted(val);
    const url = new URL(window.location.href);
    if (val) {
      url.searchParams.set("shortlist", "true");
    } else {
      url.searchParams.delete("shortlist");
    }
    window.history.pushState(null, "", url.pathname + (url.search ? url.search : ""));
  };

  // Custom confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        setConfirmDialog(null);
        onConfirm();
      },
    });
  };

  const handleDeleteStudent = async (studentId: string) => {
    showConfirm(
      "Remove Student Record",
      "Are you sure you want to delete this candidate record?",
      async () => {
        try {
          const res = await fetch(`/api/members?id=${studentId}`, {
            method: "DELETE",
            headers: { "x-user-role": "admin" },
          });
          const data = await res.json();
          if (data.success) {
            setStudents((prev) => prev.filter((s) => s.id !== studentId));
            if (selectedStudent?.id === studentId) {
              handleSelectStudent(null);
            }
            setToastMessage("Candidate record removed.");
            setTimeout(() => setToastMessage(null), 3000);
          }
        } catch (err) {
          console.error("Failed to delete candidate:", err);
        }
      }
    );
  };

  const filteredStudents = useFilteredStudents({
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

  // Shortlist filtering calculation
  const displayedStudents = React.useMemo(() => {
    if (!onlyShortlisted) {
      return filteredStudents;
    }
    const shortlistedSet = new Set(
      shortlist.shortlistedCandidates
        .filter((c) => selectedShortlistCategory === "all" || c.listName === selectedShortlistCategory)
        .map((c) => c.candidateId.toLowerCase())
    );
    return filteredStudents.filter((s) => shortlistedSet.has(s.id.toLowerCase()));
  }, [filteredStudents, onlyShortlisted, shortlist.shortlistedCandidates, selectedShortlistCategory]);

  const searchInputRef = useRef<HTMLInputElement>(null);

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
        onOpenResumeBook={() => {
          setResumeBookScope(onlyShortlisted ? "shortlist" : "filtered");
          setIsResumeBookModalOpen(true);
        }}
        shortlistCount={shortlist.shortlistCount}
        onToggleShortlist={() => handleSetShortlistFilter(!onlyShortlisted)}
        isShortlistActive={onlyShortlisted}
      />

      {/* Directory Stats Dashboard Banner */}
      <DirectoryStatsHeader
        title="Candidate Directory"
        description="Search, filter, and review engineering student resumes, technical skills, and project portfolios."
        totalResumes={totalResumes}
        majorCount={majorCount}
        totalSkillsCount={totalSkillsCount}
      >
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {/* All Candidates vs Shortlist Toggle */}
          <div className="inline-flex p-0.5 rounded-xl bg-neutral-100 border border-neutral-200 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => handleSetShortlistFilter(false)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                !onlyShortlisted
                  ? "bg-white text-black shadow-2xs font-black"
                  : "text-neutral-500 hover:text-black font-semibold"
              }`}
            >
              All Candidates
            </button>
            <button
              type="button"
              onClick={() => handleSetShortlistFilter(true)}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                onlyShortlisted
                  ? "bg-black text-white shadow-2xs font-black"
                  : "text-neutral-500 hover:text-black font-semibold"
              }`}
            >
              <Bookmark size={12} className={onlyShortlisted ? "fill-white text-white" : "text-neutral-500"} />
              <span>Shortlist</span>
              {shortlist.shortlistCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    onlyShortlisted ? "bg-white text-black" : "bg-neutral-200 text-neutral-700"
                  }`}
                >
                  {shortlist.shortlistCount}
                </span>
              )}
            </button>
          </div>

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
            title="Filter for candidates seeking Tampa Bay part-time co-ops or local placement"
          >
            <MapPin size={13} className={onlyLocalCoOp ? "text-white" : "text-black"} />
            <span className="hidden sm:inline">Local / Co-Op</span>
            <span className="sm:hidden">Co-Op</span>
          </button>

          {/* Export Resume Book Button */}
          <button
            type="button"
            onClick={() => {
              setResumeBookScope(onlyShortlisted ? "shortlist" : "filtered");
              setIsResumeBookModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer shadow-2xs shrink-0"
          >
            <BookOpen size={13} className="text-white" />
            <span>Export Book</span>
          </button>
        </div>
      </DirectoryStatsHeader>

      {/* Secondary Search & Views Utility Header */}
      <DirectoryControlBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortBy={sortBy}
        setSortBy={setSortBy}
        viewMode={viewMode}
        setViewMode={setViewMode}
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
            onClearAll={() => {
              resetAllFilters();
            }}
          />

          {/* Dedicated Recruiter Shortlist Toolbar */}
          {onlyShortlisted && (
            <ShortlistToolbar
              totalCount={displayedStudents.length}
              availableLists={shortlist.availableListNames}
              selectedList={selectedShortlistCategory}
              onSelectList={setSelectedShortlistCategory}
              onExportCsv={() => shortlist.exportCsv(students)}
              onCopyEmails={shortlist.copyEmails}
              onClearShortlist={() => {
                showConfirm(
                  "Clear Saved Shortlist",
                  "Are you sure you want to remove all saved candidates from your shortlist?",
                  () => {
                    shortlist.clearShortlist();
                    setToastMessage("Cleared your candidate shortlist.");
                    setTimeout(() => setToastMessage(null), 3000);
                  }
                );
              }}
              onBrowseAll={() => handleSetShortlistFilter(false)}
              onOpenResumeBook={() => {
                setResumeBookScope("shortlist");
                setIsResumeBookModalOpen(true);
              }}
            />
          )}

          <StudentDirectoryResults
            isLoading={isLoading}
            filteredStudents={displayedStudents}
            viewMode={viewMode}
            adminMode={false}
            canFilter={true}
            isRecruiter={true}
            isShortlisted={shortlist.isShortlisted}
            onToggleShortlist={(student) => {
              const saved = shortlist.toggleCandidate(student);
              setToastMessage(saved ? `Added ${student.name} to shortlist` : `Removed ${student.name} from shortlist`);
              setTimeout(() => setToastMessage(null), 3000);
            }}
            isShortlistView={onlyShortlisted}
            onSelectStudent={handleSelectStudent}
            onDeleteStudent={handleDeleteStudent}
            onResetAllFilters={() => {
              resetAllFilters();
              handleSetShortlistFilter(false);
            }}
          />
        </div>
      </main>

      {/* Interactive candidate portfolio modal */}
      {selectedStudent && (
        <PortfolioModal
          student={selectedStudent}
          onClose={() => handleSelectStudent(null)}
          adminMode={false}
          role="sponsor"
          allStudents={students}
        />
      )}

      {/* Action feedback toast */}
      <ToastNotification toastMessage={toastMessage} />

      {/* Confirmation Modal */}
      <ConfirmDialog
        confirmDialog={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />

      {/* Career Fair Resume Book Modal */}
      <ResumeBookModal
        isOpen={isResumeBookModalOpen}
        onClose={() => setIsResumeBookModalOpen(false)}
        filteredStudents={displayedStudents}
        allStudents={students}
        shortlistedCandidates={shortlist.shortlistedCandidates}
        initialScope={resumeBookScope}
        sponsorName="Engineering Career Fair Partner"
        onOpenViewer={(opts) => {
          setActiveResumeBookOptions(opts);
          setIsViewerOpen(true);
        }}
      />

      {/* Print-Ready Resume Book Full-Screen Viewer */}
      {isViewerOpen && activeResumeBookOptions && (
        <ResumeBookViewer
          candidates={compileResumeBookCandidates(
            activeResumeBookOptions.sourceScope === "shortlist"
              ? students.filter((s) =>
                  shortlist.shortlistedCandidates.some((c) => c.candidateId.toLowerCase() === s.id.toLowerCase())
                )
              : activeResumeBookOptions.sourceScope === "all"
              ? students
              : displayedStudents,
            activeResumeBookOptions,
            Object.fromEntries(
              shortlist.shortlistedCandidates.map((c) => [
                c.candidateId.toLowerCase(),
                { notes: c.notes, tags: c.tags },
              ])
            )
          )}
          options={activeResumeBookOptions}
          onClose={() => setIsViewerOpen(false)}
        />
      )}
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
