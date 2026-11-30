/**
 * @file route.ts — GET /api/members
 * @description API route handler delivering enriched candidate profile records from PostgreSQL via Drizzle ORM.
 * Joins memberResumes, members, and eventAttendees to aggregate student details, education history,
 * technical skills, project portfolios, work experiences, leadership titles, and verified workshop attendances.
 */

import { db, members, memberResumes } from "@/db";
import { getEnrichedMemberList, getDynamicMembers } from "@/lib/candidates";
import { getStudentSlug } from "@/lib/studentSlug";
import { CHAPTER_CONFIG } from "@/config/chapter";
import { Student } from "@/data/students";
import { eq } from "drizzle-orm";
import { isOfficerAuthenticated } from "@/lib/officerAuth";
import { isProductionDbRequired, productionDbUnavailableResponse } from "@/lib/dbGuard";

export { getDynamicMembers };

export async function GET(request?: Request) {
  try {
    const url = request ? new URL(request.url) : null;
    const role = request?.headers.get("x-user-role") || url?.searchParams.get("role") || "standard";

    const students = await getEnrichedMemberList(role);

    return Response.json({
      success: true,
      source: "database",
      count: students.length,
      data: students,
    });
  } catch (error: any) {
    console.error("[API Error] Failed to query database member records:", error);
    return Response.json(
      {
        success: false,
        error: "Failed to retrieve database member records.",
        message: error?.message || "Internal Server Error",
        data: [],
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/members — Permanently removes candidate profile from database
 * Enforces strict admin authorization.
 */
export async function DELETE(request: Request) {
  try {
    if (!isOfficerAuthenticated(request)) {
      return Response.json(
        { success: false, error: "Unauthorized. Officer passcode session required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || typeof id !== "string") {
      return Response.json({ success: false, error: "Valid member resume ID is required" }, { status: 400 });
    }

    await db.delete(memberResumes).where(eq(memberResumes.id, id));
    return Response.json({ success: true, message: "Member record deleted successfully" });
  } catch (error: any) {
    console.error("[API Error] Failed to delete member record:", error);
    return Response.json({ success: false, error: error?.message || "Failed to delete member record" }, { status: 500 });
  }
}

/**
 * POST /api/members — Self-service student onboarding (<60s Career Fair submission).
 * Upserts into PostgreSQL when available and updates the in-memory dynamic store for instant availability.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const major = String(body.major || "").trim();
    const graduationYear = String(body.graduationYear || "").trim();
    const status = String(body.status || "Seeking Internship").trim() as Student["status"];
    const resumePdfUrl = String(body.resumePdfUrl || "").trim();
    const bio = String(body.bio || "").trim() || `${major} student graduating ${graduationYear}.`;
    const degreeType = String(body.degreeType || "Bachelor of Science").trim();
    const ferpaConsentSigned = Boolean(body.ferpaConsentSigned);
    const shareGpaWithRecruiters = Boolean(body.shareGpaWithRecruiters);
    const parsedGpa = body.gpa !== undefined && body.gpa !== "" ? Number(body.gpa) : undefined;
    const gpa = parsedGpa !== undefined && !Number.isNaN(parsedGpa) && parsedGpa >= 0 && parsedGpa <= 4.0 ? parsedGpa : undefined;

    if (!fullName || !email || !major || !graduationYear || !resumePdfUrl) {
      return Response.json(
        {
          success: false,
          error: "Name, email, major, graduation term, and resume PDF link are required.",
        },
        { status: 400 }
      );
    }

    if (!ferpaConsentSigned) {
      return Response.json(
        {
          success: false,
          error: "Recruiter sharing consent is required to publish your profile.",
        },
        { status: 400 }
      );
    }

    const skills: string[] = Array.isArray(body.skills)
      ? body.skills.map((s: unknown) => String(s).trim()).filter(Boolean)
      : String(body.skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const workExperiences = Array.isArray(body.workExperiences)
      ? body.workExperiences.map((w: any) => ({
          name: String(w?.name || "").slice(0, 80),
          title: String(w?.title || "").slice(0, 80),
          description: String(w?.description || "").slice(0, 300),
          startDate: String(w?.startDate || ""),
          endDate: w?.endDate ? String(w.endDate) : undefined,
          currentJob: Boolean(w?.currentJob),
        }))
      : [];

    const projects = Array.isArray(body.projects)
      ? body.projects.map((p: any) => ({
          name: String(p?.name || "").slice(0, 80),
          description: String(p?.description || "").slice(0, 300),
          startDate: String(p?.startDate || ""),
          endDate: p?.endDate ? String(p.endDate) : undefined,
          current: Boolean(p?.current),
          projectLinks: Array.isArray(p?.projectLinks) ? p.projectLinks : [],
        }))
      : [];

    const socialLinks: Array<{ platformName: string; profileUrl: string }> = [];
    if (body.linkedinUrl && String(body.linkedinUrl).trim()) {
      socialLinks.push({ platformName: "LinkedIn", profileUrl: String(body.linkedinUrl).trim() });
    }
    if (body.githubUrl && String(body.githubUrl).trim()) {
      socialLinks.push({ platformName: "GitHub", profileUrl: String(body.githubUrl).trim() });
    }
    if (body.portfolioUrl && String(body.portfolioUrl).trim()) {
      socialLinks.push({ platformName: "Portfolio", profileUrl: String(body.portfolioUrl).trim() });
    }

    const educationEntry = {
      schoolName: CHAPTER_CONFIG.universityName,
      degreeType,
      major,
      ...(gpa !== undefined ? { gpa, gpaScale: 4.0 } : {}),
      startDate: "",
      endDate: graduationYear,
      isCurrent: true,
    };

    const now = new Date();
    let persistedId = `self-${Date.now()}`;

    try {
      const existingMember = await db
        .select({ id: members.id })
        .from(members)
        .where(eq(members.email, email))
        .limit(1);

      let memberId = existingMember[0]?.id;
      if (!memberId) {
        const [insertedMember] = await db
          .insert(members)
          .values({
            email,
            name: fullName.slice(0, 100),
            major: major.slice(0, 100),
            graduationYear: graduationYear.slice(0, 10),
            active: true,
          })
          .returning({ id: members.id });
        memberId = insertedMember.id;
      } else {
        await db
          .update(members)
          .set({
            name: fullName.slice(0, 100),
            major: major.slice(0, 100),
            graduationYear: graduationYear.slice(0, 10),
            updatedAt: now,
          })
          .where(eq(members.id, memberId));
      }

      const existingResume = await db
        .select({ id: memberResumes.id })
        .from(memberResumes)
        .where(eq(memberResumes.memberId, memberId))
        .limit(1);

      if (existingResume[0]?.id) {
        persistedId = existingResume[0].id;
        await db
          .update(memberResumes)
          .set({
            fullName: fullName.slice(0, 50),
            email,
            status: status.slice(0, 50),
            bio,
            resumePdfUrl: resumePdfUrl.slice(0, 200),
            socialLinks,
            education: [educationEntry],
            skills,
            ferpaConsentSigned: true,
            ferpaConsentAt: now,
            shareGpaWithRecruiters,
            updatedAt: now,
          })
          .where(eq(memberResumes.id, persistedId));
      } else {
        const [insertedResume] = await db
          .insert(memberResumes)
          .values({
            memberId,
            fullName: fullName.slice(0, 50),
            email,
            status: status.slice(0, 50),
            bio,
            resumePdfUrl: resumePdfUrl.slice(0, 200),
            socialLinks,
            education: [educationEntry],
            skills,
            workExperience: workExperiences.map((w: any) => ({
              companyName: w.name,
              jobTitle: w.title,
              startDate: w.startDate,
              endDate: w.endDate,
              description: w.description,
              isCurrentJob: Boolean(w.currentJob),
            })),
            projects: projects.map((p: any) => ({
              projectName: p.name,
              description: p.description,
              startDate: p.startDate,
              endDate: p.endDate,
              isOngoing: Boolean(p.current),
              projectLinks: Array.isArray(p.projectLinks) ? p.projectLinks : [],
            })),
            clubMemberships: [],
            certifications: [],
            ferpaConsentSigned: true,
            ferpaConsentAt: now,
            shareGpaWithRecruiters,
          })
          .returning({ id: memberResumes.id });
        persistedId = insertedResume.id;
      }
    } catch (dbErr) {
      if (isProductionDbRequired()) {
        return productionDbUnavailableResponse();
      }
      console.warn("[API Warning] Database unavailable during member onboarding, saving to dynamic store:", dbErr);
    }

    const studentRecord: Student = {
      id: persistedId,
      name: fullName,
      email,
      bio,
      skills,
      links: socialLinks.map((l) => ({ name: l.platformName, text: l.profileUrl })),
      education: [
        {
          schoolName: CHAPTER_CONFIG.universityName,
          degreeType,
          major,
          gpa: shareGpaWithRecruiters ? gpa : undefined,
          gpaScale: shareGpaWithRecruiters && gpa !== undefined ? 4.0 : undefined,
          startDate: "",
          endDate: graduationYear,
          current: true,
        },
      ],
      projects,
      workExperiences,
      clubs: [],
      events: [],
      resumeLink: resumePdfUrl,
      major,
      degree: degreeType,
      gradDate: graduationYear,
      status,
      points: 10,
      recentPoints: 10,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const dynamicList = getDynamicMembers();
    const existingDynIdx = dynamicList.findIndex((m) => m.email.toLowerCase() === email);
    if (existingDynIdx >= 0) {
      dynamicList[existingDynIdx] = studentRecord;
    } else {
      dynamicList.unshift(studentRecord);
    }

    const slug = getStudentSlug({ id: studentRecord.id, name: studentRecord.name });

    return Response.json(
      {
        success: true,
        message: "Profile published to the Career Fair Member Catalog.",
        slug,
        data: studentRecord,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("[API Error] Failed to submit member profile:", error);
    return Response.json(
      { success: false, error: error?.message || "Failed to submit member profile" },
      { status: 500 }
    );
  }
}
