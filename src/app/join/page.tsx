"use client";

import React, { useState } from "react";
import Link from "next/link";
import DirectoryNavbar from "@/components/directory/DirectoryNavbar";
import { CHAPTER_CONFIG } from "@/config/chapter";
import {
  CheckCircle2,
  Copy,
  Check,
  ArrowLeft,
  FileText,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const STATUS_OPTIONS = [
  "Seeking Internship",
  "Seeking Full-time",
  "Seeking Co-op / Part-Time",
  "Employed",
] as const;

const MAJOR_SUGGESTIONS = [
  "Computer Science",
  "Computer Engineering",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Cybersecurity",
  "Information Technology",
  "Data Science",
];

export default function JoinDirectoryPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [major, setMajor] = useState("Computer Science");
  const [graduationYear, setGraduationYear] = useState("May 2026");
  const [status, setStatus] = useState<string>("Seeking Internship");
  const [resumePdfUrl, setResumePdfUrl] = useState("");
  const [skills, setSkills] = useState("");
  const [bio, setBio] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [gpa, setGpa] = useState("");
  const [shareGpaWithRecruiters, setShareGpaWithRecruiters] = useState(false);
  const [ferpaConsentSigned, setFerpaConsentSigned] = useState(false);

  const [showOptional, setShowOptional] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          major,
          graduationYear,
          status,
          resumePdfUrl,
          skills,
          bio,
          linkedinUrl,
          githubUrl,
          gpa,
          shareGpaWithRecruiters,
          ferpaConsentSigned,
        }),
      });

      const payload = await res.json();
      if (!res.ok || !payload.success) {
        setError(payload.error || "Failed to publish profile. Please check your entries.");
        return;
      }

      setPublishedSlug(payload.slug || "");
    } catch {
      setError("Network error while submitting your profile. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const vanityUrl =
    typeof window !== "undefined" && publishedSlug
      ? `${window.location.origin}/u/${publishedSlug}`
      : publishedSlug
      ? `/u/${publishedSlug}`
      : "";

  const handleCopyLink = async () => {
    if (!vanityUrl) return;
    try {
      await navigator.clipboard.writeText(vanityUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      <DirectoryNavbar />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-black transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Candidate Directory
          </Link>
        </div>

        {publishedSlug ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-2xs">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                <CheckCircle2 size={20} />
              </div>
              <div>
                <h1 className="text-xl font-black text-black tracking-tight">
                  You&apos;re in the {CHAPTER_CONFIG.shortName}!
                </h1>
                <p className="text-xs text-neutral-600">
                  Recruiters can now discover your profile and view your resume PDF.
                </p>
              </div>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2">
                Your Shareable Vanity Portfolio URL
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <code className="flex-1 text-xs font-mono bg-white border border-neutral-300 rounded-lg px-3 py-2 text-black truncate">
                  {vanityUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-black text-white hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copied" : "Copy Link"}
                </button>
              </div>
              <p className="text-[11px] text-neutral-500 mt-2">
                Tip: Add this link or a QR code to your paper resume and LinkedIn profile.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={`/u/${publishedSlug}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-black text-white hover:bg-neutral-800 transition-colors"
              >
                View My Profile
                <ExternalLink size={13} />
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-white text-black border border-neutral-300 hover:border-black transition-colors"
              >
                Browse Directory
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-2xs space-y-5"
          >
            <div className="border-b border-neutral-200 pb-4">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-300 mb-3">
                <Sparkles size={12} />
                60-Second Onboarding
              </div>
              <h1 className="text-2xl font-black text-black tracking-tight">
                Add Your Resume to {CHAPTER_CONFIG.chapterName}
              </h1>
              <p className="text-xs text-neutral-600 mt-1">
                Publish your profile to the Career Fair Resume Book and get a shareable{" "}
                <code className="text-black font-semibold">/u/your-name</code> portfolio link.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="arivera@usf.edu"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Major <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="major-suggestions"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="Computer Science"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                />
                <datalist id="major-suggestions">
                  {MAJOR_SUGGESTIONS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Graduation Term <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="May 2026"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-black mb-1">
                  Seeking Status <span className="text-red-500">*</span>
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Resume PDF Link <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <FileText
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                />
                <input
                  type="url"
                  required
                  value={resumePdfUrl}
                  onChange={(e) => setResumePdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                />
              </div>
              <p className="text-[11px] text-neutral-500 mt-1">
                Paste a public Google Drive, Dropbox, OneDrive, or GitHub link to your 1-page PDF resume.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-black mb-1">
                Top Technical Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                placeholder="Python, C++, TypeScript, ROS2, Embedded Systems"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
              />
            </div>

            {/* Optional Details Toggle */}
            <div className="border-t border-neutral-200 pt-3">
              <button
                type="button"
                onClick={() => setShowOptional((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 hover:text-black cursor-pointer"
              >
                {showOptional ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {showOptional ? "Hide optional bio, links & GPA" : "Add optional bio, LinkedIn/GitHub & GPA"}
              </button>

              {showOptional && (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-black mb-1">
                      Short Headline / Bio
                    </label>
                    <textarea
                      rows={2}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Robotics & embedded systems builder looking for Summer 2026 firmware internships."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-black mb-1">
                        LinkedIn URL
                      </label>
                      <input
                        type="url"
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-black mb-1">
                        GitHub URL
                      </label>
                      <input
                        type="url"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/..."
                        className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="w-32">
                      <label className="block text-xs font-bold text-black mb-1">
                        GPA (Optional)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="4.0"
                        value={gpa}
                        onChange={(e) => setGpa(e.target.value)}
                        placeholder="3.75"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-black bg-white text-black"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-neutral-700 mt-4 sm:mt-5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shareGpaWithRecruiters}
                        onChange={(e) => setShareGpaWithRecruiters(e.target.checked)}
                        className="rounded border-neutral-300"
                      />
                      Display my GPA to visiting recruiters
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Consent */}
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={ferpaConsentSigned}
                onChange={(e) => setFerpaConsentSigned(e.target.checked)}
                className="mt-0.5 rounded border-neutral-300"
              />
              <span className="text-xs text-neutral-700 leading-relaxed">
                I consent to share my profile, resume PDF, and contact email with{" "}
                <strong className="text-black">{CHAPTER_CONFIG.chapterName}</strong> corporate
                partners and career fair recruiters.
              </span>
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-black text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSubmitting ? "Publishing Profile..." : "Publish to Career Fair Directory"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
