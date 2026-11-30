"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import { CHAPTER_CONFIG } from "@/config/chapter";
import {
  ArrowLeft,
  Copy,
  Check,
  Plus,
  Trash2,
  Eye,
  Share2,
  Lock,
  LogOut,
} from "lucide-react";

interface SponsorLinkItem {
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

export default function SponsorLinksPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [links, setLinks] = useState<SponsorLinkItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sponsorName, setSponsorName] = useState("");
  const [tier, setTier] = useState("Gold");
  const [fairLabel, setFairLabel] = useState("Fall Career Fair");
  const [isCreating, setIsCreating] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLinks = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/sponsor-links");
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      const payload = await res.json();
      if (payload.success && Array.isArray(payload.data)) {
        setLinks(payload.data);
        setIsAuthenticated(true);
      }
    } catch {
      // Ignore fetch errors
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/officer-auth")
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated) {
          setIsAuthenticated(true);
          loadLinks();
        } else {
          setIsAuthenticated(false);
          setIsLoading(false);
        }
      })
      .catch(() => {
        setIsAuthenticated(false);
        setIsLoading(false);
      });
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsUnlocking(true);
    try {
      const res = await fetch("/api/officer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        setAuthError(payload.error || "Invalid officer passcode.");
        return;
      }
      setPasscode("");
      setIsAuthenticated(true);
      await loadLinks();
    } catch {
      setAuthError("Network error verifying passcode.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/officer-auth", { method: "DELETE" });
    setIsAuthenticated(false);
    setLinks([]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsCreating(true);
    try {
      const res = await fetch("/api/sponsor-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sponsorName, tier, fairLabel }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.success) {
        setError(payload.error || "Failed to create sponsor link.");
        return;
      }
      setLinks((prev) => [payload.data, ...prev]);
      setSponsorName("");
    } catch {
      setError("Network error creating sponsor link.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async (token: string, mode: "directory" | "scanner" = "directory") => {
    const path =
      mode === "scanner"
        ? `/scan?import=${encodeURIComponent(token)}`
        : `/?sponsor=${encodeURIComponent(token)}`;
    const url =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(`${mode}:${token}`);
      setTimeout(() => setCopiedToken(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDelete = async (token: string) => {
    try {
      const res = await fetch(`/api/sponsor-links?token=${encodeURIComponent(token)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setLinks((prev) => prev.filter((l) => l.token !== token));
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <DirectoryNavbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Candidate Directory
          </Link>

          {isAuthenticated && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black cursor-pointer"
            >
              <LogOut size={13} />
              <span>Lock Officer Session</span>
            </button>
          )}
        </div>

        {isAuthenticated === false ? (
          <form
            onSubmit={handleUnlock}
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-2xs max-w-md mx-auto space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-neutral-100 border border-neutral-200">
                <Lock size={18} className="text-black" />
              </div>
              <div>
                <h1 className="text-lg font-black text-black">Officer Access Required</h1>
                <p className="text-xs text-neutral-500">
                  Enter the chapter officer passcode to manage sponsor links.
                </p>
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {authError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Officer Passcode
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter OFFICER_PASSCODE"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
              />
            </div>

            <button
              type="submit"
              disabled={isUnlocking}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-black text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {isUnlocking ? "Verifying..." : "Unlock Sponsor Dashboard"}
            </button>
          </form>
        ) : isAuthenticated === null ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 text-xs text-neutral-500">
            Checking officer session...
          </div>
        ) : (
          <>
            <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-2xs">
              <div className="flex items-center gap-2 mb-1">
                <Share2 size={18} className="text-black" />
                <h1 className="text-xl font-black text-black tracking-tight">
                  Sponsor Share Links &amp; Analytics
                </h1>
              </div>
              <p className="text-xs text-neutral-600 mb-5">
                Generate dedicated {CHAPTER_CONFIG.shortName} links for visiting corporate sponsors and track link engagement.
              </p>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              <form
                onSubmit={handleCreate}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-black mb-1">
                    Sponsor / Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={sponsorName}
                    onChange={(e) => setSponsorName(e.target.value)}
                    placeholder="e.g., Lockheed Martin"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-black mb-1">
                    Tier
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                  >
                    <option value="Platinum">Platinum</option>
                    <option value="Gold">Gold</option>
                    <option value="Silver">Silver</option>
                    <option value="Partner">Partner</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold bg-black text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Plus size={15} />
                  {isCreating ? "Creating..." : "Create Link"}
                </button>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold text-black mb-1">
                    Career Fair / Event Label
                  </label>
                  <input
                    type="text"
                    value={fairLabel}
                    onChange={(e) => setFairLabel(e.target.value)}
                    placeholder="Fall 2026 Engineering Career Fair"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                  />
                </div>
              </form>
            </div>

            <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-2xs">
              <h2 className="text-sm font-black text-black uppercase tracking-wider mb-4">
                Active Sponsor Links ({links.length})
              </h2>

              {isLoading ? (
                <p className="text-xs text-neutral-500">Loading sponsor links...</p>
              ) : links.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No sponsor links created yet. Create one above to share with a visiting recruiter.
                </p>
              ) : (
                <div className="divide-y divide-neutral-200">
                  {links.map((item) => (
                    <div
                      key={item.token}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-black">
                            {item.sponsorName}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-300">
                            {item.tier}
                          </span>
                          <span className="text-[11px] text-neutral-500">
                            {item.fairLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-neutral-500">
                          <span className="inline-flex items-center gap-1 font-semibold text-neutral-700">
                            <Eye size={12} />
                            {item.viewCount} {item.viewCount === 1 ? "view" : "views"}
                          </span>
                          <span>
                            Last viewed:{" "}
                            {item.lastViewedAt
                              ? new Date(item.lastViewedAt).toLocaleDateString()
                              : "Never"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.token, "scanner")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-neutral-300 text-black hover:border-black transition-colors cursor-pointer"
                          title="Copy 1-click /scan RSO Pack import link"
                        >
                          {copiedToken === `scanner:${item.token}` ? (
                            <Check size={13} />
                          ) : (
                            <Copy size={13} />
                          )}
                          {copiedToken === `scanner:${item.token}` ? "Copied" : "Scanner Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.token, "directory")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-black text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                        >
                          {copiedToken === `directory:${item.token}` ? (
                            <Check size={13} />
                          ) : (
                            <Copy size={13} />
                          )}
                          {copiedToken === `directory:${item.token}` ? "Copied" : "Copy Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.token)}
                          className="p-1.5 rounded-lg text-neutral-500 hover:text-red-600 hover:bg-red-50 border border-neutral-200 transition-colors cursor-pointer"
                          title="Delete sponsor link"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
