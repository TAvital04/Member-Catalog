import { NextResponse } from "next/server";
import { ShortlistedCandidate } from "@/types/shortlist";
import { db, recruiterShortlists } from "@/db";
import { and, desc, eq } from "drizzle-orm";

// In-memory fallback store when PostgreSQL is unavailable
let fallbackShortlists: ShortlistedCandidate[] = [];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const recruiterId = searchParams.get("recruiterId")?.trim().toLowerCase();

    try {
      const rows = recruiterId
        ? await db
            .select()
            .from(recruiterShortlists)
            .where(eq(recruiterShortlists.recruiterId, recruiterId))
            .orderBy(desc(recruiterShortlists.savedAt))
        : await db
            .select()
            .from(recruiterShortlists)
            .orderBy(desc(recruiterShortlists.savedAt));

      const data: ShortlistedCandidate[] = rows.map((r) => ({
        candidateId: r.candidateId,
        candidateName: r.candidateName,
        candidateEmail: r.candidateEmail,
        candidateMajor: r.candidateMajor,
        gradDate: r.gradDate,
        listName: r.listName,
        notes: r.notes,
        tags: r.tags || [],
        recruiterId: r.recruiterId,
        savedAt: r.savedAt.toISOString(),
      }));

      return NextResponse.json({ success: true, source: "database", data });
    } catch {
      let filtered = [...fallbackShortlists];
      if (recruiterId) {
        filtered = filtered.filter((r) => r.recruiterId?.toLowerCase() === recruiterId);
      }
      return NextResponse.json({ success: true, source: "store", data: filtered });
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load shortlists" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      candidateId,
      candidateName,
      candidateEmail,
      candidateMajor,
      gradDate,
      listName = "General",
      notes = "",
      tags = [],
      recruiterId = "default",
    } = body;

    if (!candidateId) {
      return NextResponse.json(
        { success: false, error: "candidateId is required" },
        { status: 400 }
      );
    }

    const normalizedRecruiterId = String(recruiterId || "default").toLowerCase();
    const newCandidate: ShortlistedCandidate = {
      candidateId,
      candidateName: candidateName || "Candidate",
      candidateEmail: candidateEmail || "",
      candidateMajor: candidateMajor || "",
      gradDate: gradDate || "",
      savedAt: new Date().toISOString(),
      listName,
      notes,
      tags,
      recruiterId: normalizedRecruiterId,
    };

    try {
      await db
        .insert(recruiterShortlists)
        .values({
          recruiterId: normalizedRecruiterId,
          candidateId: String(candidateId),
          candidateName: newCandidate.candidateName,
          candidateEmail: newCandidate.candidateEmail,
          candidateMajor: newCandidate.candidateMajor,
          gradDate: newCandidate.gradDate,
          listName: newCandidate.listName,
          notes: newCandidate.notes,
          tags: Array.isArray(tags) ? tags : [],
        })
        .onConflictDoUpdate({
          target: [recruiterShortlists.recruiterId, recruiterShortlists.candidateId],
          set: {
            candidateName: newCandidate.candidateName,
            candidateEmail: newCandidate.candidateEmail,
            candidateMajor: newCandidate.candidateMajor,
            gradDate: newCandidate.gradDate,
            listName: newCandidate.listName,
            notes: newCandidate.notes,
            tags: Array.isArray(tags) ? tags : [],
            savedAt: new Date(),
          },
        });
    } catch {
      // Fallback to in-memory store when DB is unavailable
    }

    const existingIdx = fallbackShortlists.findIndex(
      (c) =>
        c.candidateId.toLowerCase() === candidateId.toLowerCase() &&
        c.recruiterId?.toLowerCase() === normalizedRecruiterId
    );

    if (existingIdx >= 0) {
      fallbackShortlists[existingIdx] = newCandidate;
    } else {
      fallbackShortlists.unshift(newCandidate);
    }

    return NextResponse.json({
      success: true,
      message: "Candidate saved to shortlist",
      data: newCandidate,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to save candidate to shortlist" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const candidateId = searchParams.get("candidateId");
    const recruiterId = searchParams.get("recruiterId") || "default";

    if (!candidateId) {
      return NextResponse.json(
        { success: false, error: "candidateId is required" },
        { status: 400 }
      );
    }

    const normalizedRecruiterId = recruiterId.toLowerCase();

    try {
      await db
        .delete(recruiterShortlists)
        .where(
          and(
            eq(recruiterShortlists.recruiterId, normalizedRecruiterId),
            eq(recruiterShortlists.candidateId, candidateId)
          )
        );
    } catch {
      // Fallback to in-memory store when DB is unavailable
    }

    fallbackShortlists = fallbackShortlists.filter(
      (c) =>
        !(
          c.candidateId.toLowerCase() === candidateId.toLowerCase() &&
          c.recruiterId?.toLowerCase() === normalizedRecruiterId
        )
    );

    return NextResponse.json({
      success: true,
      message: "Candidate removed from shortlist",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete candidate from shortlist" },
      { status: 500 }
    );
  }
}
