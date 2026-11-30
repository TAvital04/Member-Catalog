# Member Catalog — Career Fair Talent Directory & Resume Book

A lightweight, zero-overhead student portfolio directory and batch Resume Book platform built specifically for university student organizations (RSOs) hosting or attending **engineering career fairs**.

---

## 🎯 Purpose & Career Fair Focus

University student organizations often struggle to connect their members with visiting corporate recruiters. Traditional approaches (collecting loose paper resumes or sending chaotic Google Drive folders) fail to highlight student technical skills and project achievements.

The **Member Catalog** solves this by providing:

1. **Instant Candidate Discovery**: Recruiters can immediately search and filter members by:
   - **Major / Degree**: Computer Science, Computer Engineering, Electrical Engineering, etc.
   - **Graduation Term**: e.g., May 2025, Dec 2025, May 2026, Dec 2026.
   - **Seeking Status**: Full-time, Summer Internship, or Local Co-Op / Part-Time.
   - **Technical Competencies**: Filter by verified skills (C++, Python, Embedded Systems, PCB Design, ROS2, etc.).
   - **Activity Ranking**: Students who actively build and contribute to the chapter naturally surface first under the "Most Active" algorithm.

2. **One-Click Resume PDF Access**: Every candidate card and profile modal features a prominent **"View Resume PDF"** button, allowing recruiters to inspect the candidate's actual 1-page resume instantly.

3. **Batch "Resume Book" Compilation**:
   - Recruiters and chapter officers can customize and export the official Career Fair Resume Book.
   - Options to filter by major, graduation year, or recruiter bookmarks.
   - High-resolution, print-ready viewer (`ResumeBookViewer`) with page breaks for Print-to-PDF, alongside CSV and JSON data exports.

4. **Recruiter Shortlists & Private Notes**:
   - Visiting recruiters can bookmark standout candidates they meet at fair booths.
   - Add private internal evaluation notes and tags directly to candidate cards.
   - One-click copy of all shortlisted student emails for easy follow-up.

5. **Direct, Frictionless Candidate Contact**:
   - No login walls or cumbersome in-app messaging barriers.
   - Direct `mailto:` contact links, verified LinkedIn, GitHub, and personal portfolio links.

6. **Shareable Vanity Portfolios (`/u/[slug]`)**:
   - Clean, verified public URL for students to feature on paper resumes, LinkedIn profiles, or QR codes.

---

## 📁 Repository Structure

```
Member-Catalog/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── members/         # Candidate profile query endpoint
│   │   │   ├── resume-book/     # Batch Resume Book compilation API
│   │   │   └── shortlists/      # Recruiter candidate bookmarking API
│   │   ├── u/[slug]/            # Shareable public member vanity portfolio
│   │   ├── globals.css          # Design tokens & print-to-PDF page formatting
│   │   ├── layout.tsx           # Application layout wrapper
│   │   └── page.tsx             # Main Career Fair candidate directory
│   ├── components/
│   │   ├── common/              # Avatar, StatusBadge, CustomDropdown, Tooltip
│   │   ├── directory/           # DirectoryNavbar, FilterSidebar, StudentCard, ShortlistToolbar
│   │   ├── modal/               # PortfolioModal, StudentUpperInfo, StudentLowerInfo, tabs
│   │   ├── resumebook/          # ResumeBookViewer & print view
│   │   ├── timeline/            # Candidate project/education timeline renderers
│   │   └── ui/                  # Clean monochrome UI primitives
│   ├── data/                    # Candidate domain models & sample chapter data
│   ├── db/                      # Drizzle ORM client, schemas, and candidate seeds
│   ├── hooks/                   # Custom React hooks (filters, theme, shortlists)
│   ├── lib/                     # Utilities (candidate enrichment, resumeBook engine, points)
│   ├── shared/                  # Domain types and interfaces
│   └── types/                   # Resume Book and shortlist TypeScript definitions
├── package.json
└── tsconfig.json
```

---

## ⚡ Quick Start

```bash
# Install dependencies
pnpm install

# Run local development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the Career Fair Member Catalog.
