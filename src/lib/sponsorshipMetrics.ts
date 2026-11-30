/**
 * @file sponsorshipMetrics.ts — Live Multi-Year Sponsorship Impact & Continuity Engine
 * @description Computes verifiable chapter metrics and academic-year-over-year track records
 * directly from recorded events, attendance rosters, build projects, and member records.
 * Preserves institutional memory across annual RSO leadership transitions.
 */

import { IEEEEvent } from "@/data/events";
import { IEEEProject } from "@/data/projects";
import { Student } from "@/data/students";
import { ChapterSponsor } from "@/data/sponsors";

export interface AcademicYearSummary {
  academicYear: string; // e.g. "2024–2025"
  eventCount: number;
  totalAttendance: number;
  avgAttendance: number;
  highlightedEvents: string[];
}

export interface LiveSponsorshipMetrics {
  activeBuilders: number;
  totalEventsRecorded: number;
  totalVerifiedCheckins: number;
  activeAndCompletedProjects: number;
  totalProjectFundingCommitted: number;
  totalProjectFundingGoal: number;
  activeSponsorsCount: number;
  earliestYear: string;
  latestYear: string;
  yearlyTrackRecord: AcademicYearSummary[];
}

/**
 * Maps a date string to a university academic year (Fall Aug–Dec starts the year,
 * Spring/Summer Jan–Jul belongs to the previous Fall's academic year).
 */
export function getAcademicYearLabel(dateInput: string | Date | undefined): string {
  if (!dateInput) return "Unknown";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "Unknown";

  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan, 7 = Aug
  const startYear = month >= 7 ? year : year - 1;
  return `${startYear}–${startYear + 1}`;
}

export function computeLiveSponsorshipMetrics(params: {
  events: IEEEEvent[];
  projects: IEEEProject[];
  students: Student[];
  sponsors: ChapterSponsor[];
}): LiveSponsorshipMetrics {
  const { events, projects, students, sponsors } = params;

  const yearMap = new Map<
    string,
    { eventCount: number; totalAttendance: number; highlightedEvents: string[] }
  >();

  let totalVerifiedCheckins = 0;

  events.forEach((ev) => {
    const attendeeCount = Array.isArray(ev.attendees) ? ev.attendees.length : 0;
    totalVerifiedCheckins += attendeeCount;

    const ay = getAcademicYearLabel(ev.startTime);
    if (ay === "Unknown") return;

    const current = yearMap.get(ay) || {
      eventCount: 0,
      totalAttendance: 0,
      highlightedEvents: [],
    };
    current.eventCount += 1;
    current.totalAttendance += attendeeCount;
    if (current.highlightedEvents.length < 3 && ev.title) {
      current.highlightedEvents.push(ev.title);
    }
    yearMap.set(ay, current);
  });

  const yearlyTrackRecord: AcademicYearSummary[] = Array.from(yearMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0])) // Most recent academic year first
    .map(([academicYear, data]) => ({
      academicYear,
      eventCount: data.eventCount,
      totalAttendance: data.totalAttendance,
      avgAttendance:
        data.eventCount > 0 ? Math.round(data.totalAttendance / data.eventCount) : 0,
      highlightedEvents: data.highlightedEvents,
    }));

  let totalProjectFundingCommitted = 0;
  let totalProjectFundingGoal = 0;

  projects.forEach((proj) => {
    if (proj.sponsorshipInfo) {
      totalProjectFundingCommitted += proj.sponsorshipInfo.currentFunding || 0;
      totalProjectFundingGoal += proj.sponsorshipInfo.fundingGoal || 0;
    }
  });

  const sortedYearsAsc = yearlyTrackRecord.map((y) => y.academicYear).sort();

  return {
    activeBuilders: students.length,
    totalEventsRecorded: events.length,
    totalVerifiedCheckins,
    activeAndCompletedProjects: projects.length,
    totalProjectFundingCommitted,
    totalProjectFundingGoal,
    activeSponsorsCount: sponsors.length,
    earliestYear: sortedYearsAsc[0] || "Current",
    latestYear: sortedYearsAsc[sortedYearsAsc.length - 1] || "Current",
    yearlyTrackRecord,
  };
}
