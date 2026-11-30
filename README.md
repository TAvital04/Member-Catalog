# RSO Catalog

**RSO Catalog** is a persistent chapter portal for university student organizations (RSOs)—combining **corporate sponsorship continuity**, **live recorded events & attendance**, **hardware/software build projects**, and **member portfolios** so institutional memory and sponsor ROI survive annual officer turnover.

---

## Core Capabilities

1. **Live Multi-Year Sponsorship Prospectus (`/sponsors`)**
   - Automatically aggregates verified event counts, student check-ins, project funding, and academic-year-over-year track records via `GET /api/sponsorship-metrics`.
   - Eliminates rebuilding sponsor decks from scratch when new officers take over.
   - Connects directly to [Member Catalog](../Member-Catalog/README.md) via `NEXT_PUBLIC_MEMBER_CATALOG_URL` for career fair recruiting and Resume Books.

2. **Recorded Events & Automatic Check-In (`/events`, `POST /api/events/checkin`)**
   - Tracks technical workshops, corporate tech talks, and hackathons with verified `eventAttendees` rosters that feed live sponsorship metrics.

3. **Chapter Build Projects (`/projects`)**
   - Showcases active and completed hardware/software builds with milestones, tooling, participant rosters, and project-level sponsorship tiers (`sponsorshipInfo`).

4. **Candidate Directory & FERPA Controls (`/`)**
   - Multi-role experience (`Standard Member`, `Sponsor Recruiter`, `RSO Leadership`) with 34 CFR Part 99 consent auditing (`studentConsents`).

---

## Quick Start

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
