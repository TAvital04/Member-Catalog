import { NextResponse } from "next/server";
import { db, sponsorLinks } from "@/db";
import { desc, eq, sql } from "drizzle-orm";
import { isOfficerAuthenticated } from "@/lib/officerAuth";
import { isProductionDbRequired, productionDbUnavailableResponse } from "@/lib/dbGuard";

export interface SponsorLinkRecord {
  id: string;
  token: string;
  sponsorName: string;
  tier: string;
  fairLabel: string;
  viewCount: number;
  active: boolean;
  lastViewedAt: string | null;
  createdAt: string;
}

const globalForLinks = globalThis as unknown as {
  __sponsorLinksStore?: SponsorLinkRecord[];
};

if (!globalForLinks.__sponsorLinksStore) {
  globalForLinks.__sponsorLinksStore = [];
}

function makeToken(sponsorName: string): string {
  const base = sponsorName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || "sponsor"}-${rand}`;
}

export async function GET(request: Request) {
  try {
    if (!isOfficerAuthenticated(request)) {
      return NextResponse.json(
        { success: false, error: "Officer authentication required." },
        { status: 401 }
      );
    }

    try {
      const rows = await db
        .select()
        .from(sponsorLinks)
        .orderBy(desc(sponsorLinks.createdAt));

      const data: SponsorLinkRecord[] = rows.map((r) => ({
        id: r.id,
        token: r.token,
        sponsorName: r.sponsorName,
        tier: r.tier,
        fairLabel: r.fairLabel,
        viewCount: r.viewCount,
        active: r.active,
        lastViewedAt: r.lastViewedAt ? r.lastViewedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }));

      return NextResponse.json({ success: true, source: "database", data });
    } catch {
      if (isProductionDbRequired()) {
        return productionDbUnavailableResponse();
      }
      return NextResponse.json({
        success: true,
        source: "store",
        data: globalForLinks.__sponsorLinksStore!,
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load sponsor links" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Track a view when a sponsor visits /?sponsor=<token>
    if (body.action === "track" && body.token) {
      const token = String(body.token).trim().toLowerCase();
      const now = new Date();

      try {
        await db
          .update(sponsorLinks)
          .set({
            viewCount: sql`${sponsorLinks.viewCount} + 1`,
            lastViewedAt: now,
          })
          .where(eq(sponsorLinks.token, token));
      } catch {
        // Fallback to in-memory store
      }

      const mem = globalForLinks.__sponsorLinksStore!.find((l) => l.token === token);
      if (mem) {
        mem.viewCount += 1;
        mem.lastViewedAt = now.toISOString();
      }

      return NextResponse.json({ success: true });
    }

    if (!isOfficerAuthenticated(request)) {
      return NextResponse.json(
        { success: false, error: "Officer authentication required." },
        { status: 401 }
      );
    }

    const sponsorName = String(body.sponsorName || "").trim();
    const tier = String(body.tier || "Partner").trim();
    const fairLabel = String(body.fairLabel || "Career Fair").trim();

    if (!sponsorName) {
      return NextResponse.json(
        { success: false, error: "Sponsor name is required." },
        { status: 400 }
      );
    }

    const token = makeToken(sponsorName);
    const now = new Date();
    let record: SponsorLinkRecord = {
      id: `link-${Date.now()}`,
      token,
      sponsorName,
      tier,
      fairLabel,
      viewCount: 0,
      active: true,
      lastViewedAt: null,
      createdAt: now.toISOString(),
    };

    try {
      const [inserted] = await db
        .insert(sponsorLinks)
        .values({
          token,
          sponsorName: sponsorName.slice(0, 255),
          tier: tier.slice(0, 50),
          fairLabel: fairLabel.slice(0, 120),
        })
        .returning();

      record = {
        id: inserted.id,
        token: inserted.token,
        sponsorName: inserted.sponsorName,
        tier: inserted.tier,
        fairLabel: inserted.fairLabel,
        viewCount: inserted.viewCount,
        active: inserted.active,
        lastViewedAt: inserted.lastViewedAt ? inserted.lastViewedAt.toISOString() : null,
        createdAt: inserted.createdAt.toISOString(),
      };
    } catch {
      if (isProductionDbRequired()) {
        return productionDbUnavailableResponse();
      }
      globalForLinks.__sponsorLinksStore!.unshift(record);
    }

    return NextResponse.json({ success: true, data: record }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to create sponsor link" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    if (!isOfficerAuthenticated(request)) {
      return NextResponse.json(
        { success: false, error: "Officer authentication required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token")?.trim().toLowerCase();
    if (!token) {
      return NextResponse.json({ success: false, error: "token is required" }, { status: 400 });
    }

    try {
      await db.delete(sponsorLinks).where(eq(sponsorLinks.token, token));
    } catch {
      if (isProductionDbRequired()) {
        return productionDbUnavailableResponse();
      }
    }

    globalForLinks.__sponsorLinksStore = globalForLinks.__sponsorLinksStore!.filter(
      (l) => l.token !== token
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to delete sponsor link" },
      { status: 500 }
    );
  }
}
