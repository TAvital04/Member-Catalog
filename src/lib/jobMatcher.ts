/**
 * @file jobMatcher.ts
 * @description Deterministic, zero-dependency Job Description matcher that extracts
 * role requirements (skills, majors, grad years, role type, min GPA) from a pasted
 * job description and ranks candidates with human-readable match explanations.
 */

import { Student, getPrimaryEducation } from "@/data/students";
import { studentHasSkill } from "@/lib/skillMatching";

export interface ExtractedJobCriteria {
  skills: string[];
  majors: string[];
  gradYears: string[];
  roleType?: "Internship" | "Co-op" | "Full-time";
  minGpa?: number;
  keywords: string[];
}

export interface JobMatchResult {
  student: Student;
  score: number; // 0 - 100
  matchedSkills: string[];
  matchReason: string;
}

const KNOWN_TECH_SKILLS = [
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

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "will", "have", "your",
  "are", "our", "you", "work", "team", "role", "experience", "skills", "required",
  "preferred", "including", "such", "about", "ability", "strong", "using", "into",
  "must", "looking", "candidate", "candidates", "student", "students", "degree",
  "bachelor", "master", "science", "engineering", "intern", "internship", "full",
  "time", "year", "years", "gpa", "minimum", "plus", "good", "great", "knowledge",
]);

/**
 * Extracts structured requirements from a raw job description string.
 */
export function extractJobCriteria(jobDescription: string): ExtractedJobCriteria {
  const text = jobDescription.trim();

  const skills = KNOWN_TECH_SKILLS.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-zA-Z0-9+#.])${escaped}(?:$|[^a-zA-Z0-9+#.]|\\.(?=\\s|$))`, "i").test(text);
  });

  const majors = KNOWN_MAJORS.filter((major) =>
    new RegExp(`\\b${major}\\b`, "i").test(text)
  );

  const gradYearMatches = text.match(/\b202[4-9]|2030\b/g) || [];
  const gradYears = Array.from(new Set(gradYearMatches)).sort();

  let roleType: ExtractedJobCriteria["roleType"];
  if (/\bco-?op\b/i.test(text)) {
    roleType = "Co-op";
  } else if (/\bintern(?:ship)?\b/i.test(text)) {
    roleType = "Internship";
  } else if (/\bfull[-\s]?time\b/i.test(text)) {
    roleType = "Full-time";
  }

  const gpaMatch = text.match(/\b(?:GPA\s*(?:of|>=|:)?\s*([0-4]\.\d{1,2})|([0-4]\.\d{1,2})\+?\s*GPA)\b/i);
  const rawGpa = gpaMatch ? parseFloat(gpaMatch[1] || gpaMatch[2]) : undefined;
  const minGpa = rawGpa !== undefined && rawGpa >= 0 && rawGpa <= 4.0 ? rawGpa : undefined;

  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  const keywords = Array.from(new Set(words)).slice(0, 15);

  return {
    skills,
    majors,
    gradYears,
    roleType,
    minGpa,
    keywords,
  };
}

/**
 * Matches and ranks candidates against a pasted job description.
 */
export function matchStudentsToJob(
  students: Student[],
  jobDescription: string
): { criteria: ExtractedJobCriteria; matches: JobMatchResult[] } {
  const criteria = extractJobCriteria(jobDescription);
  if (!jobDescription.trim()) {
    return { criteria, matches: [] };
  }

  const results: JobMatchResult[] = [];

  for (const student of students) {
    let earnedPoints = 0;
    let maxPoints = 0;
    const reasons: string[] = [];

    // 1. Technical Skills (weight: 60)
    const matchedSkills = criteria.skills.filter((sk) =>
      studentHasSkill(student.skills || [], sk)
    );
    if (criteria.skills.length > 0) {
      maxPoints += 60;
      const skillRatio = matchedSkills.length / criteria.skills.length;
      earnedPoints += Math.round(skillRatio * 60);
      if (matchedSkills.length > 0) {
        reasons.push(
          `${matchedSkills.length}/${criteria.skills.length} skills (${matchedSkills.slice(0, 4).join(", ")}${matchedSkills.length > 4 ? "…" : ""})`
        );
      }
    }

    // 2. Major match (weight: 15)
    if (criteria.majors.length > 0) {
      maxPoints += 15;
      const majorMatch = criteria.majors.some(
        (m) => m.toLowerCase() === student.major.toLowerCase()
      );
      if (majorMatch) {
        earnedPoints += 15;
        reasons.push(`Major: ${student.major}`);
      }
    }

    // 3. Graduation Year match (weight: 10)
    if (criteria.gradYears.length > 0) {
      maxPoints += 10;
      const gradMatch = criteria.gradYears.some((y) => student.gradDate.includes(y));
      if (gradMatch) {
        earnedPoints += 10;
        reasons.push(`Grad: ${student.gradDate}`);
      }
    }

    // 4. Role Type / Seeking Status (weight: 10)
    if (criteria.roleType) {
      maxPoints += 10;
      const statusLower = student.status.toLowerCase();
      const roleMatch =
        (criteria.roleType === "Internship" && statusLower.includes("internship")) ||
        (criteria.roleType === "Co-op" && statusLower.includes("co-op")) ||
        (criteria.roleType === "Full-time" && statusLower.includes("full-time"));
      if (roleMatch) {
        earnedPoints += 10;
        reasons.push(student.status);
      }
    }

    // 5. Minimum GPA check (weight: 5)
    if (criteria.minGpa !== undefined) {
      maxPoints += 5;
      const gpa = getPrimaryEducation(student)?.gpa;
      if (gpa !== undefined && gpa >= criteria.minGpa) {
        earnedPoints += 5;
        reasons.push(`GPA ${gpa.toFixed(2)}`);
      }
    }

    // 6. Fallback keyword overlap across bio, projects, and work experience
    const searchableBlob = [
      student.bio,
      student.major,
      ...(student.skills || []),
      ...(student.projects || []).map((p) => `${p.name} ${p.description}`),
      ...(student.workExperiences || []).map((w) => `${w.name} ${w.title} ${w.description}`),
    ]
      .join(" ")
      .toLowerCase();

    const matchedKeywords = criteria.keywords.filter((kw) => searchableBlob.includes(kw));
    if (maxPoints === 0 && criteria.keywords.length > 0) {
      maxPoints = 100;
      earnedPoints = Math.round((matchedKeywords.length / criteria.keywords.length) * 100);
      if (matchedKeywords.length > 0) {
        reasons.push(`Keywords: ${matchedKeywords.slice(0, 4).join(", ")}`);
      }
    } else if (matchedKeywords.length > 0 && reasons.length === 0) {
      earnedPoints += Math.min(15, matchedKeywords.length * 5);
      reasons.push(`Keywords: ${matchedKeywords.slice(0, 3).join(", ")}`);
    }

    const score = maxPoints > 0 ? Math.min(100, Math.round((earnedPoints / maxPoints) * 100)) : 0;

    if (score > 0) {
      results.push({
        student,
        score,
        matchedSkills,
        matchReason: reasons.join(" • ") || "General profile match",
      });
    }
  }

  results.sort((a, b) => b.score - a.score || a.student.name.localeCompare(b.student.name));

  return { criteria, matches: results };
}
