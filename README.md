# Member Catalog — Career Fair Resume Parser & ATS Export Directory

A lightweight, ATS-first student resume parser and candidate directory built for university student organizations (RSOs) hosting or attending **engineering career fairs**.

---

## 🎯 Purpose & Career Fair Focus

Visiting corporate recruiters rarely manage hiring pipelines inside a student organization's web app—they filter and evaluate candidates inside their own Applicant Tracking System (ATS). Meanwhile, students already have 1-page PDF resumes and shouldn't have to re-type their entire history into web forms.

The **Member Catalog** bridges this gap by:

1. **Parsing & Hosting Student Resumes**: Students upload a PDF/TXT resume at `/join`. The built-in parser (`/api/parse-resume`) extracts structured ATS fields (with optional Gemini LLM extraction when `GEMINI_API_KEY` is set), and `/api/resumes` hosts the uploaded PDF directly so recruiters never hit broken Google Drive permission walls.
2. **Providing a Lean, Searchable Fair Directory (`/`)**: Visiting engineers and smaller local sponsors can search (`Ctrl+K`), filter by major, technical skills (`AND`/`OR`), graduation date, or local co-op availability, paste a job description to rank matches, and click any candidate card to open their **Resume PDF** directly.
3. **One-Click ATS Bulk Export**: Recruiters can export the filtered or job-matched cohort directly as **CSV** (primary format for Workday, Greenhouse, and Lever bulk imports), **ATS JSON**, or a **PDF ZIP** bundle of hosted resumes.

---

## 🛠️ Specific Functions for University Student Organization Career Fairs

### 1. Resume Parsing & Direct PDF Hosting (`/join`, `POST /api/parse-resume`, `POST /api/resumes`)
- **PDF & Text Resume Parsing (`src/lib/resumeParser.ts`)**: Extracts text from uploaded PDFs (FlateDecode streams, literal/hex text operators) or pasted resume text, with optional structured JSON extraction via `GEMINI_API_KEY`.
- **Direct PDF Hosting (`/api/resumes/[id]`)**: Stores uploaded PDFs (up to 5 MB) in PostgreSQL (`resumeFiles`) and serves them inline—eliminating broken external Drive links.
- **FERPA & GPA Privacy Controls**: Students confirm their parsed fields, opt in/out of including GPA in ATS exports, and sign recruiter-sharing consent before publishing.
- **Instant Publication**: Upserts the parsed candidate into PostgreSQL via `POST /api/members` (failing closed with `503` in production if `DATABASE_URL` is unavailable) and generates a shareable `/u/<slug>` vanity URL.

### 2. Lean Candidate Discovery & Direct PDF Access (`/`)
- **Full-Text Search (`Ctrl+K`)**: Real-time search across candidate names, majors, bios, technical skills, work experience companies/titles, and project names/descriptions.
- **Faceted Filter Sidebar (`FilterSidebar` & `ActiveFiltersBar`)**:
  - **Degree & Major**: Multi-select filtering across engineering and computing majors.
  - **Technical Skills (`AND` / `OR` Logic)**: Multi-select skill filtering with an `AND` (match all) vs. `OR` (match any) toggle and alias/fuzzy skill matching.
  - **Graduation Date**: Filter candidates by graduation term/cohort (e.g., `May 2026`, `Dec 2026`).
  - **Local / Co-Op Quick Filter (`?local=true`)**: One-click toggle to isolate candidates seeking local part-time co-ops.
- **Multi-Criteria Sorting (`ASC` / `DESC`)**: Sort by Timeline (Recently Updated / Added) or Academics (GPA / Graduation Date).
- **Direct Resume PDF Cards**: Clicking any candidate card opens their Resume PDF directly in a new tab.

### 3. Unified Offline Phone Paper-Resume Scanner & RSO Pack Import (`/scan`, `src/lib/scanStorage.ts`, `src/lib/scanDedupe.ts`, `src/lib/scanExport.ts`)
- **Zero-Account, Unified Offline Workspace**: Visiting recruiters open `/scan` on their phone (no login required), snap photos of paper resumes via the native camera (`capture="environment"`), and store everything locally in browser `IndexedDB`.
- **1-Click RSO Pack Import (`/scan?import=<token>`)**: Chapter officers can share a scanner import link from `/sponsors`; opening it pre-loads the RSO's digital resumes into the recruiter's same local `IndexedDB` workspace (and tracks sponsor views).
- **Automatic Duplicate Student Merging**: If a pre-loaded RSO member also hands in a paper resume at the booth, `scanDedupe.ts` matches them by email (or normalized Name + Graduation Term) and smart-merges—preserving the clean digital PDF/fields while attaching the booth scan photo, note, and `Met at Booth` badge.
- **Offline Parsing & Online AI Clean-Up**: Runs `parseResumeText` locally in the browser on pasted OCR/Live Text, or calls `/api/parse-resume` for AI-assisted extraction when back on Wi-Fi.
- **End-of-Fair Batch Export**: Filters (`All`, `Met at Booth`, `RSO Pack`) and exports directly to **CSV**, **ATS JSON**, or a **Bundle ZIP** of scanned images and hosted PDFs.

### 4. Paste Job Description Matcher (`src/lib/jobMatcher.ts`)
- **Zero-Integration Role Matching**: Recruiters paste a job description into the **Match Job Description** panel on `/` without needing ATS API keys or IT approval.
- **Automatic Criteria Extraction**: Extracts required technical skills, target majors, graduation years, role type (`Internship`, `Co-op`, `Full-time`), and minimum GPA from the pasted text.
- **Ranked Matches & Explanations**: Scores and ranks matching candidates (`0–100%`), displays a match percentage badge and concise match summary on each card, and lets recruiters export only the matched cohort.

### 5. CSV, ATS JSON & Resume ZIP Export (`/`, `/api/resume-book`, `src/lib/resumeZip.ts`)
- **Primary CSV Export**: One-click spreadsheet export formatted for bulk ATS import (Workday, Greenhouse, Lever, iCIMS).
- **ATS JSON Export**: Structured JSON download of the filtered/matched cohort, also available programmatically via `GET` and `POST /api/resume-book`.
- **PDF ZIP Bundle**: Zero-dependency browser ZIP builder that bundles all locally hosted Resume PDFs in the current view into a single `career_fair_resumes.zip` download.

### 6. Shareable Public Vanity Portfolios (`/u/[slug]`)
- **Permanent Candidate URL**: Clean `/u/<slug>` page for paper resumes, LinkedIn profiles, and booth QR codes.
- **Anti-Scraping Privacy**: Omits website contact forms on public vanity pages while showcasing verified chapter credentials, projects, skills, and attended events.

### 7. Officer-Protected Sponsor Share Links & Analytics (`/sponsors`, `/api/sponsor-links`, `/api/officer-auth`)
- **Officer Passcode Gate (`OFFICER_PASSCODE`)**: Protects sponsor link management and `DELETE /api/members` behind an HMAC-signed HTTP-only cookie session.
- **Custom Sponsor Links (`/?sponsor=<token>`)**: Chapter officers generate dedicated directory URLs per visiting company, sponsorship tier (`Platinum`, `Gold`, `Silver`, `Partner`), and career fair event label, with view-count and `lastViewedAt` tracking.

### 8. White-Label RSO Configuration (`src/config/chapter.ts`)
- **Environment-Driven Branding**: Centralizes `chapterName`, `shortName`, `universityName`, `badgeText`, `subtitle`, `resumeBookTitle`, and `contactEmail` via `NEXT_PUBLIC_*` environment variables.

---

## 📁 Repository Structure

```
Member-Catalog/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── members/         # Candidate profile query, onboarding & officer-gated delete
│   │   │   ├── officer-auth/    # Officer passcode session endpoint
│   │   │   ├── parse-resume/    # PDF & text resume parser -> ATS JSON endpoint
│   │   │   ├── resume-book/     # ATS JSON compilation API
│   │   │   ├── resumes/         # Direct PDF upload & inline serving (/api/resumes/[id])
│   │   │   └── sponsor-links/   # Officer-gated sponsor link & analytics API
│   │   ├── join/                # Resume upload, parsing, hosting & publish page
│   │   ├── scan/                # Offline phone paper-resume scanner (IndexedDB -> CSV/ZIP)
│   │   ├── sponsors/            # Passcode-gated sponsor share links & analytics dashboard
│   │   ├── u/[slug]/            # Shareable public member vanity portfolio
│   │   ├── globals.css          # Design tokens
│   │   ├── layout.tsx           # Application layout wrapper
│   │   └── page.tsx             # Lean Career Fair directory, JD matcher & ATS export
│   ├── components/
│   │   ├── common/              # Avatar, CustomDropdown, EmptyState, Tooltip
│   │   ├── directory/           # DirectoryNavbar, FilterSidebar, StudentCard
│   │   └── ui/                  # Monochrome UI primitives
│   ├── config/                  # White-label RSO chapter configuration
│   ├── data/                    # Candidate domain models & sample chapter data
│   ├── db/                      # Drizzle ORM client, schemas (incl. resumeFiles), and seeds
│   ├── hooks/                   # Custom React hooks (filters, theme, data)
│   └── lib/                     # Resume parser, job matcher, ZIP bundler, officer auth, DB guard
├── package.json
└── tsconfig.json
```

---

## ⚙️ Environment Variables

```bash
DATABASE_URL=postgresql://...       # Required in production (PostgreSQL)
OFFICER_PASSCODE=your-secret-code   # Required in production for /sponsors & DELETE /api/members
GEMINI_API_KEY=...                  # Optional: enables LLM-assisted resume parsing
```

## 🐳 Docker Quick Start (No Local `pnpm` Required)

The included [Dockerfile](Dockerfile) (`node:20-alpine` with Corepack `pnpm`) and [docker-compose.yml](docker-compose.yml) bundle the Next.js app and PostgreSQL 16 together:

```bash
# 1. Build and start PostgreSQL + Next.js dev server on port 3001
docker compose up --build

# 2. Push the Drizzle schema (including resume_files) and seed sample data
docker compose exec app pnpm db:push
docker compose exec app pnpm db:seed

# 3. Run typecheck, lint, or tests inside the container
docker compose exec app pnpm typecheck
docker compose exec app pnpm test
```

Open [http://localhost:3001](http://localhost:3001) to view the Career Fair Member Catalog.

## ⚡ Local Quick Start (With `pnpm`)

```bash
# Install dependencies
pnpm install

# Start local development server (port 3001)
pnpm dev

# Push Drizzle schema & seed sample data
pnpm db:push
pnpm db:seed

# Typecheck & run tests
pnpm typecheck
pnpm test
```

Open [http://localhost:3001](http://localhost:3001) to view the Career Fair Member Catalog.
