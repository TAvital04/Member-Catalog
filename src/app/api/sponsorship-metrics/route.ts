import { NextResponse } from "next/server";
import { db, events, eventAttendees, ieeeProjects, chapterSponsors, memberResumes } from "@/db";
import { SAMPLE_IEEE_EVENTS } from "@/data/events";
import { SAMPLE_IEEE_PROJECTS } from "@/data/projects";
import { CURRENT_CHAPTER_SPONSORS } from "@/data/sponsors";
import { getEnrichedMemberList } from "@/lib/candidates";
import { computeLiveSponsorshipMetrics } from "@/lib/sponsorshipMetrics";

/**
 * GET /api/sponsorship-metrics
 * Returns live, automatically aggregated multi-year sponsorship impact metrics
 * computed from recorded events, verified check-ins, build projects, and sponsors.
 */
export async function GET() {
  try {
    const students = await getEnrichedMemberList("sponsor");

    let liveEvents = SAMPLE_IEEE_EVENTS;
    let liveProjects = SAMPLE_IEEE_PROJECTS;
    let liveSponsors = CURRENT_CHAPTER_SPONSORS;

    try {
      const [dbEvents, dbAttendees, dbProjects, dbSponsors] = await Promise.all([
        db.select().from(events),
        db.select().from(eventAttendees),
        db.select().from(ieeeProjects),
        db.select().from(chapterSponsors),
      ]);

      if (dbEvents.length > 0) {
        const attendeesByEvent = new Map<string, string[]>();
        dbAttendees.forEach((a) => {
          const list = attendeesByEvent.get(a.eventId) || [];
          list.push(a.memberId);
          attendeesByEvent.set(a.eventId, list);
        });

        liveEvents = dbEvents.map((e) => ({
          id: e.id,
          title: e.title,
          location: e.location,
          description: e.description,
          slug: e.slug || e.id,
          startTime: e.startTime.toISOString(),
          endTime: e.endTime ? e.endTime.toISOString() : undefined,
          attendees: (attendeesByEvent.get(e.id) || []).map((memberId) => ({
            id: memberId,
            name: memberId,
            email: "",
          })),
        })) as any;
      }

      if (dbProjects.length > 0) {
        liveProjects = dbProjects.map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          description: p.description,
          status: p.status as any,
          sponsorshipInfo: p.sponsorshipInfo || undefined,
        })) as any;
      }

      if (dbSponsors.length > 0) {
        liveSponsors = dbSponsors as any;
      }
    } catch {
      // Fallback gracefully to seed datasets when DB is unavailable
    }

    const metrics = computeLiveSponsorshipMetrics({
      events: liveEvents,
      projects: liveProjects,
      students,
      sponsors: liveSponsors,
    });

    return NextResponse.json({
      success: true,
      generatedAt: new Date().toISOString(),
      data: metrics,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to compute sponsorship metrics" },
      { status: 500 }
    );
  }
}
