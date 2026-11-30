import { pgTable, uuid, varchar, text, boolean, jsonb, timestamp, integer, unique } from 'drizzle-orm/pg-core';

/**
 * Members Table - Core Member Identity Entity in RSO USF Member Catalog
 */
export const members = pgTable('members', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 100 }),
  major: varchar('major', { length: 100 }),
  graduationYear: varchar('graduation_year', { length: 10 }),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Member Resumes Table - Enforces 1-to-1 relationship with Members via UNIQUE member_id FK
 */
export const memberResumes = pgTable('member_resumes', {
  id: uuid('id').defaultRandom().primaryKey(),

  // 1-to-1 foreign key reference (member_id is UNIQUE)
  memberId: uuid('member_id')
    .notNull()
    .unique()
    .references(() => members.id, { onDelete: 'cascade' }),

  fullName: varchar('full_name', { length: 50 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).notNull(), // 'Seeking Internship' | 'Seeking Full-time' | 'Employed'
  bio: text('bio').notNull(),
  resumePdfUrl: varchar('resume_pdf_url', { length: 200 }).notNull(),

  socialLinks: jsonb('social_links')
    .$type<Array<{ platformName: string; profileUrl: string }>>()
    .default([])
    .notNull(),

  education: jsonb('education')
    .$type<Array<{
      schoolName: string;
      degreeType: string;
      major: string;
      gpa?: number;
      gpaScale?: number;
      startDate: string;
      endDate?: string;
      isCurrent: boolean;
      description?: string;
    }>>()
    .notNull(),

  skills: jsonb('skills').$type<string[]>().default([]).notNull(),

  workExperience: jsonb('work_experience')
    .$type<Array<{
      companyName: string;
      jobTitle: string;
      startDate: string;
      endDate?: string;
      isCurrentJob: boolean;
      description: string;
    }>>()
    .default([])
    .notNull(),

  projects: jsonb('projects')
    .$type<Array<{
      projectName: string;
      description: string;
      startDate: string;
      endDate?: string;
      isOngoing: boolean;
      projectLinks: string[];
    }>>()
    .default([])
    .notNull(),

  clubMemberships: jsonb('club_memberships')
    .$type<Array<{
      clubName: string;
      roleTitle: string;
      startDate: string;
      endDate?: string;
      isActive: boolean;
      description?: string;
    }>>()
    .default([])
    .notNull(),

  certifications: jsonb('certifications')
    .$type<Array<{
      certificationName: string;
      issuer: string;
      issueDate: string;
      expirationDate?: string;
      credentialId?: string;
      credentialUrl?: string;
    }>>()
    .default([])
    .notNull(),

  mainProjectName: varchar('main_project_name', { length: 255 }),

  // Chapter Contribution & Point System
  points: integer('points').default(0).notNull(),
  pointBreakdown: jsonb('point_breakdown').$type<{
    total: number;
    boardPoints: number;
    projectLeadPoints: number;
    universityProjectPoints: number;
    eventPoints: number;
    committeePoints: number;
    details: string[];
  }>(),

  // FERPA & Privacy compliance fields (34 CFR Part 99)
  ferpaConsentSigned: boolean('ferpa_consent_signed').default(false).notNull(),
  ferpaConsentAt: timestamp('ferpa_consent_at', { withTimezone: true }),
  shareGpaWithRecruiters: boolean('share_gpa_with_recruiters').default(false).notNull(),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Student Consents Table - Full FERPA audit trail for student education record disclosures
 */
export const studentConsents = pgTable('student_consents', {
  id: uuid('id').defaultRandom().primaryKey(),
  memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }),
  consentScope: varchar('consent_scope', { length: 100 }).notNull().default('recruiter_directory'),
  gpaDisclosureAuthorized: boolean('gpa_disclosure_authorized').notNull().default(false),
  resumeDisclosureAuthorized: boolean('resume_disclosure_authorized').notNull().default(true),
  contactDisclosureAuthorized: boolean('contact_disclosure_authorized').notNull().default(true),
  signatureText: varchar('signature_text', { length: 255 }).notNull(),
  signedAt: timestamp('signed_at', { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
});

/**
 * Events Table - RSO USF Events & Activities
 */
export const events = pgTable('events', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }).notNull(),
  committeeId: uuid('committee_id'),
  description: text('description').notNull(),
  flyerUrl: varchar('flyer_url', { length: 500 }),
  rsvpLink: varchar('rsvp_link', { length: 500 }),
  photoUrls: text('photo_urls'),
  slug: varchar('slug', { length: 64 }).unique(),
  startTime: timestamp('start_time', { withTimezone: true }).notNull(),
  endTime: timestamp('end_time', { withTimezone: true }),
  requiresDues: boolean('requires_dues').default(false).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Sponsor Links Table - Shareable Career Fair access tokens & view analytics per sponsor
 */
export const sponsorLinks = pgTable('sponsor_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  sponsorName: varchar('sponsor_name', { length: 255 }).notNull(),
  tier: varchar('tier', { length: 50 }).default('Partner').notNull(),
  fairLabel: varchar('fair_label', { length: 120 }).default('Career Fair').notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Recruiter Shortlists Table - Persisted candidate bookmarks & private notes per recruiter
 */
export const recruiterShortlists = pgTable(
  'recruiter_shortlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recruiterId: varchar('recruiter_id', { length: 150 }).notNull(),
    candidateId: varchar('candidate_id', { length: 150 }).notNull(),
    candidateName: varchar('candidate_name', { length: 150 }).notNull(),
    candidateEmail: varchar('candidate_email', { length: 255 }).default('').notNull(),
    candidateMajor: varchar('candidate_major', { length: 150 }).default('').notNull(),
    gradDate: varchar('grad_date', { length: 50 }).default('').notNull(),
    listName: varchar('list_name', { length: 100 }).default('General').notNull(),
    notes: text('notes').default('').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('recruiter_shortlists_recruiter_candidate_unique').on(table.recruiterId, table.candidateId),
  ]
);

/**
 * Event Attendees Table - Join table linking Members to Events they attended
 */
export const eventAttendees = pgTable(
  'event_attendees',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }),
    timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('event_attendees_event_member_unique').on(table.eventId, table.memberId),
  ]
);

/**
 * IEEE Projects Table - Chapter Build Projects & Initiatives
 */
export const ieeeProjects = pgTable('ieee_projects', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 64 }).notNull().unique(),
  tagline: varchar('tagline', { length: 300 }),
  description: text('description').notNull(),
  category: varchar('category', { length: 100 }),
  status: varchar('status', { length: 50 }).notNull().default('Active'), // 'Active' | 'Completed' | 'In Development'
  repositoryUrl: varchar('repository_url', { length: 500 }),
  demoUrl: varchar('demo_url', { length: 500 }),
  bannerUrl: varchar('banner_url', { length: 500 }),
  tools: jsonb('tools')
    .$type<Array<{ name: string; category?: string; icon?: string }>>()
    .default([])
    .notNull(),
  timeline: jsonb('timeline')
    .$type<Array<{ date: string; title: string; description: string; status: 'completed' | 'in_progress' | 'upcoming' }>>()
    .default([])
    .notNull(),
  skillsTaught: jsonb('skills_taught')
    .$type<string[]>()
    .default([])
    .notNull(),
  sponsorshipInfo: jsonb('sponsorship_info')
    .$type<{
      fundingGoal: number;
      currentFunding: number;
      needsDescription?: string;
      tiers?: Array<{ name: string; amount: number; description: string; perks: string[] }>;
      budgetBreakdown?: Array<{ item: string; cost: number }>;
    }>(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Sponsor Links Table - Shareable Career Fair access tokens & view analytics per sponsor
 */
export const sponsorLinks = pgTable('sponsor_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  sponsorName: varchar('sponsor_name', { length: 255 }).notNull(),
  tier: varchar('tier', { length: 50 }).default('Partner').notNull(),
  fairLabel: varchar('fair_label', { length: 120 }).default('Career Fair').notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Recruiter Shortlists Table - Persisted candidate bookmarks & private notes per recruiter
 */
export const recruiterShortlists = pgTable(
  'recruiter_shortlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recruiterId: varchar('recruiter_id', { length: 150 }).notNull(),
    candidateId: varchar('candidate_id', { length: 150 }).notNull(),
    candidateName: varchar('candidate_name', { length: 150 }).notNull(),
    candidateEmail: varchar('candidate_email', { length: 255 }).default('').notNull(),
    candidateMajor: varchar('candidate_major', { length: 150 }).default('').notNull(),
    gradDate: varchar('grad_date', { length: 50 }).default('').notNull(),
    listName: varchar('list_name', { length: 100 }).default('General').notNull(),
    notes: text('notes').default('').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('recruiter_shortlists_recruiter_candidate_unique').on(table.recruiterId, table.candidateId),
  ]
);

/**
 * Project Participants Table - Links Members to IEEE Projects
 */
export const projectParticipants = pgTable(
  'project_participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id').notNull().references(() => ieeeProjects.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }),
    roleTitle: varchar('role_title', { length: 100 }).default('Team Member').notNull(),
    timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('project_participants_project_member_unique').on(table.projectId, table.memberId),
  ]
);

/**
 * Chapter Sponsors Table - Corporate Partners supporting RSO USF projects, workshops, and recruiting
 */
export const chapterSponsors = pgTable('chapter_sponsors', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  tier: varchar('tier', { length: 50 }).notNull().default('Gold'), // 'Platinum' | 'Gold' | 'Silver' | 'Partner'
  tagline: varchar('tagline', { length: 300 }).notNull(),
  description: text('description').notNull(),
  logoText: varchar('logo_text', { length: 16 }).notNull(),
  website: varchar('website', { length: 500 }).notNull(),
  careersUrl: varchar('careers_url', { length: 500 }).notNull(),
  contactEmail: varchar('contact_email', { length: 255 }).notNull(),
  location: varchar('location', { length: 255 }).notNull(),
  partnerSince: varchar('partner_since', { length: 16 }).notNull(),
  primaryFocus: jsonb('primary_focus').$type<string[]>().default([]).notNull(),
  initiatives: jsonb('initiatives')
    .$type<Array<{
      title: string;
      description: string;
      category: 'Lab & Hardware Grants' | 'Technical Workshops' | 'Recruiting & Careers' | 'Capstone Mentorship';
      metrics?: string;
    }>>()
    .default([])
    .notNull(),
  sponsoredProjectSlugs: jsonb('sponsored_project_slugs').$type<string[]>().default([]).notNull(),
  sponsoredEventSlugs: jsonb('sponsored_event_slugs').$type<string[]>().default([]).notNull(),
  jobCompanyNames: jsonb('job_company_names').$type<string[]>().default([]).notNull(),
  keySkills: jsonb('key_skills').$type<string[]>().default([]).notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Sponsor Links Table - Shareable Career Fair access tokens & view analytics per sponsor
 */
export const sponsorLinks = pgTable('sponsor_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  sponsorName: varchar('sponsor_name', { length: 255 }).notNull(),
  tier: varchar('tier', { length: 50 }).default('Partner').notNull(),
  fairLabel: varchar('fair_label', { length: 120 }).default('Career Fair').notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Recruiter Shortlists Table - Persisted candidate bookmarks & private notes per recruiter
 */
export const recruiterShortlists = pgTable(
  'recruiter_shortlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recruiterId: varchar('recruiter_id', { length: 150 }).notNull(),
    candidateId: varchar('candidate_id', { length: 150 }).notNull(),
    candidateName: varchar('candidate_name', { length: 150 }).notNull(),
    candidateEmail: varchar('candidate_email', { length: 255 }).default('').notNull(),
    candidateMajor: varchar('candidate_major', { length: 150 }).default('').notNull(),
    gradDate: varchar('grad_date', { length: 50 }).default('').notNull(),
    listName: varchar('list_name', { length: 100 }).default('General').notNull(),
    notes: text('notes').default('').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('recruiter_shortlists_recruiter_candidate_unique').on(table.recruiterId, table.candidateId),
  ]
);

/**
 * Portal Users Table - Authenticated RSO Leadership & Corporate Sponsor accounts
 */
export const portalUsers = pgTable('portal_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  accountType: varchar('account_type', { length: 50 }).notNull(), // 'rso_leadership' | 'sponsor'
  displayName: varchar('display_name', { length: 150 }).notNull(),
  organization: varchar('organization', { length: 255 }).notNull(),
  sponsorId: varchar('sponsor_id', { length: 64 }),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Sponsor Links Table - Shareable Career Fair access tokens & view analytics per sponsor
 */
export const sponsorLinks = pgTable('sponsor_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  token: varchar('token', { length: 64 }).notNull().unique(),
  sponsorName: varchar('sponsor_name', { length: 255 }).notNull(),
  tier: varchar('tier', { length: 50 }).default('Partner').notNull(),
  fairLabel: varchar('fair_label', { length: 120 }).default('Career Fair').notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Recruiter Shortlists Table - Persisted candidate bookmarks & private notes per recruiter
 */
export const recruiterShortlists = pgTable(
  'recruiter_shortlists',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    recruiterId: varchar('recruiter_id', { length: 150 }).notNull(),
    candidateId: varchar('candidate_id', { length: 150 }).notNull(),
    candidateName: varchar('candidate_name', { length: 150 }).notNull(),
    candidateEmail: varchar('candidate_email', { length: 255 }).default('').notNull(),
    candidateMajor: varchar('candidate_major', { length: 150 }).default('').notNull(),
    gradDate: varchar('grad_date', { length: 50 }).default('').notNull(),
    listName: varchar('list_name', { length: 100 }).default('General').notNull(),
    notes: text('notes').default('').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('recruiter_shortlists_recruiter_candidate_unique').on(table.recruiterId, table.candidateId),
  ]
);
