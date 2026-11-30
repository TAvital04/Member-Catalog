/**
 * @file chapter.ts — White-label RSO Chapter Configuration
 * @description Centralizes organization branding, university name, and career fair labels
 * so any RSO (IEEE, ACM, SWE, SHPE, ASME, etc.) can deploy Member Catalog via environment
 * variables without modifying application source code.
 */

export interface ChapterConfig {
  chapterName: string;
  shortName: string;
  universityName: string;
  badgeText: string;
  subtitle: string;
  resumeBookTitle: string;
  contactEmail: string;
}

export const CHAPTER_CONFIG: ChapterConfig = {
  chapterName: process.env.NEXT_PUBLIC_CHAPTER_NAME || "RSO Engineering Chapter",
  shortName: process.env.NEXT_PUBLIC_CHAPTER_SHORT_NAME || "Member Catalog",
  universityName: process.env.NEXT_PUBLIC_UNIVERSITY_NAME || "University Chapter",
  badgeText: process.env.NEXT_PUBLIC_BADGE_TEXT || "Career Fair",
  subtitle:
    process.env.NEXT_PUBLIC_CHAPTER_SUBTITLE ||
    "Engineering Candidate & Resume Directory",
  resumeBookTitle:
    process.env.NEXT_PUBLIC_RESUME_BOOK_TITLE ||
    "Career Fair Candidate Resume Book",
  contactEmail:
    process.env.NEXT_PUBLIC_CHAPTER_CONTACT_EMAIL || "careerfair@rso-chapter.org",
};
