/**
 * @file resumeTextParser.ts
 * @description Pure-TypeScript (browser & Node compatible) resume text parser
 * that extracts candidate metadata, skills, work experience, and projects into
 * an ATS-friendly JSON structure.
 */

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

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : "";

  const phoneMatch = text.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
  const phone = phoneMatch ? phoneMatch[0] : undefined;

  const linkedinMatch = text.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s,;)]+/i);
  const githubMatch = text.match(/https?:\/\/(?:www\.)?github\.com\/[^\s,;)]+/i);
  const portfolioMatch = text.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[^\s,;)]+/i);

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

  let major = "Computer Science";
  for (const m of KNOWN_MAJORS) {
    if (new RegExp(`\\b${m}\\b`, "i").test(text)) {
      major = m;
      break;
    }
  }

  let degreeType = "Bachelor of Science";
  if (/\b(?:Ph\.?D\.?|Doctor of Philosophy)\b/i.test(text)) {
    degreeType = "Ph.D.";
  } else if (/\b(?:M\.?S\.?|Master of Science|Master's)\b/i.test(text)) {
    degreeType = "Master of Science";
  }

  const gradMatch =
    text.match(/(?:Expected|Graduation|Graduating|Class of)[:\s]*((?:May|Aug|August|Dec|December|Spring|Summer|Fall)\s+\d{4}|\d{4})/i) ||
    text.match(/\b((?:May|August|Dec|December|Spring|Fall)\s+202[4-9]|2030)\b/i);
  const graduationYear = gradMatch ? gradMatch[1] : "May 2026";

  const gpaMatch = text.match(/\bGPA[:\s]*([0-4]\.\d{1,2})\b/i);
  const parsedGpa = gpaMatch ? parseFloat(gpaMatch[1]) : undefined;
  const gpa = parsedGpa !== undefined && parsedGpa >= 0 && parsedGpa <= 4.0 ? parsedGpa : undefined;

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
