/**
 * @file resumeParser.ts
 * @description Server-side PDF & text resume parser with optional Gemini structured extraction.
 * Re-exports pure-TS parseResumeText and ParsedResumeAts from resumeTextParser.ts.
 */

import zlib from "zlib";
import { parseResumeText, type ParsedResumeAts } from "@/lib/resumeTextParser";

export { parseResumeText, type ParsedResumeAts };

function unescapePdfString(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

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

function extractOperatorsFromStream(streamText: string): string {
  const chunks: string[] = [];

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

  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRegex.exec(latin1)) !== null) {
    const rawStream = Buffer.from(match[1], "latin1");
    let decodedText = "";

    try {
      const inflated = zlib.inflateSync(rawStream);
      decodedText = inflated.toString("latin1");
    } catch {
      decodedText = match[1];
    }

    if (decodedText.includes("Tj") || decodedText.includes("TJ")) {
      const opsText = extractOperatorsFromStream(decodedText);
      if (opsText.trim()) {
        extractedParts.push(opsText);
      }
    }
  }

  if (extractedParts.length === 0) {
    return latin1
      .replace(/[^\x20-\x7E\r\n]/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  return extractedParts
    .join("\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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
