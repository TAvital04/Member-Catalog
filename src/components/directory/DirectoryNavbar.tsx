"use client";

import React from "react";
import Link from "next/link";
import { Camera, FileSpreadsheet, Sun, Moon, UserPlus, Share2 } from "lucide-react";
import { CHAPTER_CONFIG } from "@/config/chapter";

export interface DirectoryNavbarProps {
  theme?: "light" | "dark";
  toggleTheme?: () => void;
  onExportCsv?: () => void;
}

export default function DirectoryNavbar({
  theme = "light",
  toggleTheme,
  onExportCsv,
}: DirectoryNavbarProps) {
  return (
    <nav className="border-b border-neutral-200 bg-white sticky top-0 z-40 px-4 sm:px-6 py-3 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand & Subtitle */}
        <Link href="/" className="flex flex-col group cursor-pointer shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-base font-black text-black tracking-tight">
              {CHAPTER_CONFIG.shortName}
            </span>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-300">
              {CHAPTER_CONFIG.badgeText}
            </span>
          </div>
          <span className="text-[11px] text-neutral-500 font-medium">
            {CHAPTER_CONFIG.subtitle}
          </span>
        </Link>

        {/* Career Fair Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/scan"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-neutral-700 border border-neutral-300 hover:border-black hover:text-black transition-colors"
            title="Offline phone camera scanner for paper resumes"
          >
            <Camera size={13} className="text-neutral-500" />
            <span className="hidden sm:inline">Paper Scanner</span>
          </Link>

          <Link
            href="/join"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-neutral-700 border border-neutral-300 hover:border-black hover:text-black transition-colors"
            title="Upload and parse your resume into the directory"
          >
            <UserPlus size={13} className="text-neutral-500" />
            <span className="hidden sm:inline">Upload Resume</span>
          </Link>

          <Link
            href="/sponsors"
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-neutral-700 border border-neutral-300 hover:border-black hover:text-black transition-colors"
            title="Manage sponsor share links & analytics (Officer Passcode)"
          >
            <Share2 size={13} className="text-neutral-500" />
            <span>Sponsor Links</span>
          </Link>

          {/* Primary Export CSV Button */}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-black text-white border border-black hover:bg-neutral-800 transition-colors cursor-pointer shadow-2xs"
              title="Export filtered candidates to ATS-ready CSV"
            >
              <FileSpreadsheet size={13} className="text-white" />
              <span>Export CSV</span>
            </button>
          )}

          {/* Theme Toggle */}
          {toggleTheme && (
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center justify-center p-2 rounded-lg bg-white border border-neutral-300 text-black cursor-pointer shrink-0"
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
