# Member Catalog — Career Fair Resume Database & Scanner

A simple resume database and booth scanner built for university student organizations (RSOs) and visiting career fair recruiters.

---

## 🎯 Purpose

Recruiters at career fairs review candidates inside their own hiring systems (ATS), not inside a student club's website. At the same time, students still hand out paper resumes at booths, and club officers struggle with broken Google Drive links.

**Member Catalog** solves this by:
- Letting students upload their resume PDF once so it is always accessible and ready for export.
- Giving recruiters a fast way to search, filter, or paste a job description to find matching students.
- Giving recruiters a phone scanner for paper resumes that merges with club resumes without duplicates.
- Exporting everything into spreadsheets (CSV), hiring-system files (JSON), or a single ZIP of resumes.

---

## 🛠️ What This Website Does

### 1. RSO Member Resume Upload (`/join`)
- Members upload their resume PDF and confirm their basic details (name, email, major, graduation term, and skills).
- Their PDF is hosted directly on the site so recruiters never run into broken or private Google Drive links.
- Members choose whether to show their GPA and consent to sharing their info with recruiters.

### 2. Searchable Resume Directory (`/`)
- Recruiters can search candidates by name, major, skills, or past experience.
- Filter by **Major**, **Technical Skills**, **Graduation Date**, or **Local / Co-Op** availability.
- Sort by **Recently Updated**, **Recently Added**, **GPA**, or **Graduation Date**.
- Click any candidate card to open their Resume PDF right away.

### 3. Phone Paper-Resume Scanner (`/scan`)
- Recruiters open `/scan` on their phone (no account needed) and snap photos of paper resumes handed to them at the booth.
- Works offline in crowded fair venues and lets recruiters add quick booth notes.
- **1-Click Club Import**: Recruiters can import a student organization's pre-submitted resumes into the same list.
- **Automatic Duplicate Merging**: If a student who already uploaded online also hands in a paper resume, both are merged into one entry marked **Met at Booth**.

### 4. Job Description Matching (`/`)
- Recruiters can paste a job description to automatically highlight and rank the best-matching students, along with a short summary of why each student fits.

### 5. Bulk Export for Hiring Systems (`/`, `/scan`)
- **Export CSV**: Download a spreadsheet ready to upload into company hiring systems (Workday, Greenhouse, Lever, etc.).
- **Export JSON**: Download structured candidate data for automated imports.
- **Download ZIP**: Bundle all candidate resume PDFs or scanned photos into one ZIP file.

### 6. Shareable Student Profile Links (`/u/[slug]`)
- Each student gets a clean public link they can put on a paper resume, LinkedIn, or QR code.

### 7. Officer Sponsor Links (`/sponsors`)
- Protected by a chapter officer passcode.
- Officers can create custom links for visiting companies (for both the directory and the phone scanner) and see how many times each company viewed them.

---

## 📁 Repository Structure

```
Member-Catalog/
├── src/
│   ├── app/
│   │   ├── api/                 # Backend endpoints (members, resume parsing, PDFs, sponsor links)
│   │   ├── join/                # Student resume upload page
│   │   ├── scan/                # Phone paper-resume scanner & local roster
│   │   ├── sponsors/            # Officer-only sponsor link manager
│   │   ├── u/[slug]/            # Public student profile link
│   │   └── page.tsx             # Main searchable resume directory
│   ├── components/              # UI components
│   ├── config/                  # Chapter name & branding settings
│   ├── db/                      # Database schema & sample data
│   └── lib/                     # Resume parsing, job matching, ZIP export & deduplication
├── Dockerfile
└── docker-compose.yml
```

---

## ⚙️ Environment Variables

```bash
DATABASE_URL=postgresql://...       # Required in production (PostgreSQL)
OFFICER_PASSCODE=your-secret-code   # Required in production for /sponsors
GEMINI_API_KEY=...                  # Optional: enables AI-assisted resume parsing
```

## 🐳 Docker Quick Start (No Local `pnpm` Required)

```bash
# 1. Build and start PostgreSQL + Next.js dev server on port 3001
docker compose up --build

# 2. Push the database schema and seed sample data
docker compose exec app pnpm db:push
docker compose exec app pnpm db:seed

# 3. Run tests
docker compose exec app pnpm test
```

Open [http://localhost:3001](http://localhost:3001) to view the Member Catalog.

## ⚡ Local Quick Start (With `pnpm`)

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3001](http://localhost:3001) to view the Member Catalog.
