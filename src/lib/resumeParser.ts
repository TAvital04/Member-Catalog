/**
 * @file resumeParser.ts
 * @description Zero-dependency PDF & text resume parser that extracts candidate metadata,
 * skills, education, work experience, and projects into an ATS-friendly JSON structure.
 */

import zlib from "zlib";
import type { ProjectEntry, WorkExperienceEntry } from "@/shared/types";

export interface ParsedResumeAts {
  fullName: string;
  email: string;
  phone?: string;
  major: string;
  degreeType: string;
  graduationYear: string;
  gpa?: number;
  status:
    | "Seeking Internship"
    | "Seeking Full-time"
    | "Seeking Co-op / Part-Time"
    | "Employed";
  skills: string[];
  bio: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  workExperiences: WorkExperienceEntry[];
  projects: ProjectEntry[];
  rawTextPreview: string;
}

const KNOWN_MAJORS = [
  "Computer Science",
  "Computer Engineering",
  "Electrical Engineering",
  "Mechanical Engineering",
  "Cybersecurity",
  "Information Technology",
  "Data Science",
  "Biomedical Engineering",
  "Civil Engineering",
  "Chemical Engineering",
  "Industrial Engineering",
  "Aerospace Engineering",
  "Software Engineering",
];

const KNOWN_SKILLS = [
  "Python",
  "C++",
  "C",
  "C#",
  "Java",
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "SQL",
  "PostgreSQL",
  "MongoDB",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Git",
  "Linux",
  "ROS",
  "ROS2",
  "Embedded Systems",
  "Firmware",
  "Verilog",
  "VHDL",
  "FPGA",
  "PCB Design",
  "Altium",
  "KiCad",
  "MATLAB",
  "Simulink",
  "SolidWorks",
  "AutoCAD",
  "CAD",
  "STM32",
  "ESP32",
  "Arduino",
  "Raspberry Pi",
  "SPI",
  "I2C",
  "UART",
  "CAN",
  "TensorFlow",
  "PyTorch",
  "Scikit-Learn",
  "Machine Learning",
  "Computer Vision",
  "OpenCV",
  "Rust",
  "Go",
  "Tailwind CSS",
  "GraphQL",
  "REST APIs",
];

/**
 * Unescapes PDF literal string tokens inside (...)
 */
function unescapePdfString(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

/**
 * Decodes PDF hex strings like <48656c6c6f> into ASCII/UTF-16 text
 */
function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  let out = "";
  for (let i = 0; i < clean.length - 1; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

/**
 * Extracts text from PDF content stream operators (Tj, TJ, ', ")
 */
function extractOperatorsFromStream(streamText: string): string {
  const chunks: string[] = [];

  // Match TJ arrays: [(...) -20 (...)] TJ or [<4865> -20 <6c6f>] TJ
  const tjArrayRegex = /\[((?:[^[\]]|\([^)]*\))*)\]\s*TJ/g;
  let match: RegExpExecArray | null;
  while ((match = tjArrayRegex.exec(streamText)) !== null) {
    const inner = match[1];
    const tokenRegex = /\(([^)\\]*(?:\\.[^)\\]*)*)\)|<([0-9a-fA-F\s]+)>/g;
    let tokMatch: RegExpExecArray | null;
    let line = "";
    while ((tokMatch = tokenRegex.exec(inner)) !== null) {
      if (tokMatch[1] !== undefined) {
        line += unescapePdfString(tokMatch[1]);
      } else if (tokMatch[2] !== undefined) {
        line += decodePdfHexString(tokMatch[2]);
      }
    }
    if (line.trim()) chunks.push(line);
  }

  // Match single string operators: (...) Tj or <...> Tj
  const singleTjRegex = /(?:\(([^)\\]*(?:\\.[^)\\]*)*)\)|<([0-9a-fA-F\s]+)>)\s*(?:Tj|'|")/g;
  while ((match = singleTjRegex.exec(streamText)) !== null) {
    const decoded =
      match[1] !== undefined
        ? unescapePdfString(match[1])
        : decodePdfHexString(match[2] || "");
    if (decoded.trim()) chunks.push(decoded);
  }

  return chunks.join(" ");
}

/**
 * Extracts readable text from a raw PDF Buffer without external dependencies.
 */
export function extractTextFromPdfBuffer(buffer: Buffer): string {
  const latin1 = buffer.toString("latin1");
  const extractedParts: string[] = [];

  // Locate stream ... endstream blocks
  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRegex.exec(latin1)) !== null) {
    const rawStream = Buffer.from(match[1], "latin1");
    let decodedText = "";

    try {
      const inflated = zlib.inflateSync(rawStream);
      decodedText = inflated.toString("latin1");
    } catch {
      // Not Flate-compressed or partial stream; try raw text
      decodedText = match[1];
    }

    if (decodedText.includes("Tj") || decodedText.includes("TJ")) {
      const opsText = extractOperatorsFromStream(decodedText);
      if (opsText.trim()) {
        extractedParts.push(opsText);
      }
    }
  }

  // Fallback for plain-text PDFs or minimal streams
  if (extractedParts.length === 0) {
    const fallback = latin1
      .replace(/[^\x20-\x7E\r\n]/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    return fallback;
  }

  return extractedParts
    .join("\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitSection(text: string, headings: string[]): string {
  const lines = text.split(/\r?\n/);
  const headingPattern = new RegExp(`^(?:${headings.join("|")})\\b[:\\s-]*$`, "i");
  const anyHeadingPattern =
    /^(?:education|experience|work experience|professional experience|internships|projects|technical projects|skills|technical skills|leadership|activities|awards|certifications|summary|objective)\b[:\s-]*$/i;

  let startIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (headingPattern.test(lines[i].trim())) {
      startIdx = i + 1;
      break;
    }
  }
  if (startIdx === -1) return "";

  const collected: string[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (anyHeadingPattern.test(trimmed)) break;
    collected.push(lines[i]);
  }
  return collected.join("\n").trim();
}

function extractSkills(text: string): string[] {
  const found = new Set<string>();

  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9+#.])${escaped}(?:$|[^a-zA-Z0-9+#.]|\\.(?=\\s|$))`, "i");
    if (regex.test(text)) {
      found.add(skill);
    }
  }

  const skillsSection = splitSection(text, ["skills", "technical skills", "technologies", "core competencies"]);
  if (skillsSection) {
    const tokens = skillsSection
      .split(/[,|•·\n;/]+/)
      .map((t) => t.replace(/^[a-zA-Z\s]+:\s*/, "").trim())
      .filter((t) => t.length >= 2 && t.length <= 32 && !/\d{4}/.test(t));

    for (const token of tokens) {
      if (found.size >= 18) break;
      if (/^[a-zA-Z0-9+#.\-/\s]+$/.test(token)) {
        found.add(token);
      }
    }
  }

  return Array.from(found).slice(0, 18);
}

function extractWorkExperiences(text: string): WorkExperienceEntry[] {
  const section = splitSection(text, [
    "experience",
    "work experience",
    "professional experience",
    "internships",
  ]);
  if (!section) return [];

  const lines = section
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const entries: WorkExperienceEntry[] = [];
  const dateRangeRegex =
    /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)/i;

  for (let i = 0; i < lines.length && entries.length < 5; i++) {
    const line = lines[i];
    if (line.startsWith("-") || line.startsWith("•")) continue;
    const dateMatch = line.match(dateRangeRegex);
    if (dateMatch || (line.includes("|") && line.length < 100)) {
      const cleaned = line.replace(dateRangeRegex, "").replace(/[|•]/g, "—").trim();
      const parts = cleaned.split(/\s*[—,-]\s*/).filter(Boolean);
      const title = parts[0] || "Engineering Intern";
      const name = parts[1] || parts[0] || "Company";
      const descLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && (lines[j].startsWith("-") || lines[j].startsWith("•"))) {
        descLines.push(lines[j].replace(/^[-•]\s*/, ""));
        j++;
      }
      i = j - 1;
      entries.push({
        name: name.slice(0, 80),
        title: title.slice(0, 80),
        description: descLines.join(" ").slice(0, 300),
        startDate: dateMatch?.[1] || "",
        endDate: dateMatch?.[2] || "",
        currentJob: /present|current/i.test(dateMatch?.[2] || ""),
      });
    }
  }

  return entries;
}

function extractProjects(text: string): ProjectEntry[] {
  const section = splitSection(text, ["projects", "technical projects", "engineering projects"]);
  if (!section) return [];

  const lines = section
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const projects: ProjectEntry[] = [];
  for (let i = 0; i < lines.length && projects.length < 5; i++) {
    const line = lines[i];
    if (line.startsWith("-") || line.startsWith("•")) continue;
    if (line.length > 3 && line.length < 100) {
      const name = line.split(/[|—]/)[0].trim();
      const descLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && (lines[j].startsWith("-") || lines[j].startsWith("•"))) {
        descLines.push(lines[j].replace(/^[-•]\s*/, ""));
        j++;
      }
      if (descLines.length > 0 || line.includes("|") || line.includes("—")) {
        i = j - 1;
        projects.push({
          name: name.slice(0, 80),
          description: descLines.join(" ").slice(0, 300) || line,
          startDate: "",
          current: false,
          projectLinks: [],
        });
      }
    }
  }

  return projects;
}

/**
 * Parses raw resume text into an ATS-friendly structured candidate object.
 */
export function parseResumeText(rawText: string): ParsedResumeAts {
  const text = rawText.trim();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Email & Phone
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : "";

  const phoneMatch = text.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const phone = phoneMatch ? phoneMatch[0] : undefined;

  // Social URLs
  const linkedinMatch = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s,;)]+/i);
  const githubMatch = text.match(/https?:\/\/(?:www\.)?github\.com\/[^\s,;)]+/i);
  const portfolioMatch = text.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[^\s,;)]+/i);

  // Full Name: first clean header line without email/url/phone
  let fullName = "";
  for (const line of lines.slice(0, 5)) {
    if (
      !line.includes("@") &&
      !/https?:\/\//i.test(line) &&
      !/\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(line) &&
      line.split(/\s+/).length >= 2 &&
      line.split(/\s+/).length <= 5 &&
      line.length <= 50
    ) {
      fullName = line.replace(/[|•]/g, "").trim();
      break;
    }
  }

  // Major
  let major = "Computer Science";
  for (const m of KNOWN_MAJORS) {
    if (new RegExp(`\\b${m}\\b`, "i").test(text)) {
      major = m;
      break;
    }
  }

  // Degree Type
  let degreeType = "Bachelor of Science";
  if (/\b(?:Ph\.?D\.?|Doctor of Philosophy)\b/i.test(text)) {
    degreeType = "Ph.D.";
  } else if (/\b(?:M\.?S\.?|Master of Science|Master's)\b/i.test(text)) {
    degreeType = "Master of Science";
  }

  // Graduation Term
  const gradMatch =
    text.match(/(?:Expected|Graduation|Graduating|Class of)[:\s]*((?:May|Aug|August|Dec|December|Spring|Summer|Fall)\s+\d{4}|\d{4})/i) ||
    text.match(/\b((?:May|August|Dec|December|Spring|Fall)\s+202[4-9]|2030)\b/i);
  const graduationYear = gradMatch ? gradMatch[1] : "May 2026";

  // GPA
  const gpaMatch = text.match(/\bGPA[:\s]*([0-4]\.\d{1,2})\b/i);
  const parsedGpa = gpaMatch ? parseFloat(gpaMatch[1]) : undefined;
  const gpa = parsedGpa !== undefined && parsedGpa >= 0 && parsedGpa <= 4.0 ? parsedGpa : undefined;

  // Seeking Status
  let status: ParsedResumeAts["status"] = "Seeking Internship";
  if (/\bco-?op\b/i.test(text)) {
    status = "Seeking Co-op / Part-Time";
  } else if (/\bfull[-\s]?time\b/i.test(text)) {
    status = "Seeking Full-time";
  }

  const skills = extractSkills(text);
  const workExperiences = extractWorkExperiences(text);
  const projects = extractProjects(text);

  const summarySection = splitSection(text, ["summary", "objective", "profile"]);
  const bio = summarySection
    ? summarySection.split(/\r?\n/).slice(0, 2).join(" ").slice(0, 240)
    : `${major} candidate (${graduationYear}) with experience in ${skills.slice(0, 4).join(", ") || "engineering"}.`;

  return {
    fullName,
    email,
    phone,
    major,
    degreeType,
    graduationYear,
    gpa,
    status,
    skills,
    bio,
    linkedinUrl: linkedinMatch?.[0],
    githubUrl: githubMatch?.[0],
    portfolioUrl: portfolioMatch?.[0],
    workExperiences,
    projects,
    rawTextPreview: text.slice(0, 1200),
  };
}

/**
 * Uses Gemini structured JSON output when GEMINI_API_KEY is configured,
 * falling back cleanly to the deterministic parser when unavailable.
 */
export async function parseResumeWithOptionalLlm(
  rawText: string
): Promise<{ data: ParsedResumeAts; parserMode: "llm" | "deterministic" }> {
  const fallback = parseResumeText(rawText);
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return { data: fallback, parserMode: "deterministic" };
  }

  try {
    const prompt = `Extract structured ATS candidate JSON from the following resume text. Return ONLY valid JSON matching these keys:
{
  "fullName": string,
  "email": string,
  "phone": string | null,
  "major": string,
  "degreeType": string,
  "graduationYear": string,
  "gpa": number | null,
  "status": "Seeking Internship" | "Seeking Full-time" | "Seeking Co-op / Part-Time" | "Employed",
  "skills": string[],
  "bio": string,
  "linkedinUrl": string | null,
  "githubUrl": string | null,
  "workExperiences": [{ "name": string, "title": string, "description": string, "startDate": string, "endDate": string, "currentJob": boolean }],
  "projects": [{ "name": string, "description": string, "startDate": string, "current": boolean, "projectLinks": string[] }]
}

Resume text:
${rawText.slice(0, 8000)}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!res.ok) {
      return { data: fallback, parserMode: "deterministic" };
    }

    const payload = await res.json();
    const jsonText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!jsonText) {
      return { data: fallback, parserMode: "deterministic" };
    }

    const parsed = JSON.parse(jsonText);
    return {
      parserMode: "llm",
      data: {
        fullName: String(parsed.fullName || fallback.fullName),
        email: String(parsed.email || fallback.email).toLowerCase(),
        phone: parsed.phone ? String(parsed.phone) : fallback.phone,
        major: String(parsed.major || fallback.major),
        degreeType: String(parsed.degreeType || fallback.degreeType),
        graduationYear: String(parsed.graduationYear || fallback.graduationYear),
        gpa:
          typeof parsed.gpa === "number" && parsed.gpa >= 0 && parsed.gpa <= 4.0
            ? parsed.gpa
            : fallback.gpa,
        status: parsed.status || fallback.status,
        skills: Array.isArray(parsed.skills) && parsed.skills.length > 0 ? parsed.skills.map(String) : fallback.skills,
        bio: String(parsed.bio || fallback.bio),
        linkedinUrl: parsed.linkedinUrl || fallback.linkedinUrl,
        githubUrl: parsed.githubUrl || fallback.githubUrl,
        portfolioUrl: fallback.portfolioUrl,
        workExperiences: Array.isArray(parsed.workExperiences)
          ? parsed.workExperiences
          : fallback.workExperiences,
        projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
        rawTextPreview: fallback.rawTextPreview,
      },
    };
  } catch {
    return { data: fallback, parserMode: "deterministic" };
  }
}
