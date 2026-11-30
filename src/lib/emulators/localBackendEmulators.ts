/**
 * @file localBackendEmulators.ts
 * @description Local offline emulators for external backend dependencies:
 * 1. Minimal valid PDF generator (uncompressed & FlateDecode compressed)
 * 2. Gemini REST API emulator for testing LLM-assisted resume parsing
 * 3. Request builder with signed officer session cookies
 */

import zlib from "zlib";
import { createOfficerSessionToken, OFFICER_COOKIE_NAME } from "@/lib/officerAuth";

/**
 * Generates a valid single-page PDF Buffer containing the provided text lines,
 * optionally compressed with FlateDecode.
 */
export function buildSamplePdfBuffer(
  textLines: string[],
  options: { compress?: boolean } = {}
): Buffer {
  const escapedLines = textLines.map((line) =>
    line.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")
  );

  const streamBody = [
    "BT",
    "/F1 12 Tf",
    ...escapedLines.map((line, i) => `1 0 0 1 50 ${750 - i * 18} Tm (${line}) Tj`),
    "ET",
  ].join("\n");

  const rawStream = Buffer.from(streamBody, "latin1");
  const payload = options.compress ? zlib.deflateSync(rawStream) : rawStream;
  const filterHeader = options.compress ? "/Filter /FlateDecode " : "";

  const pdfParts = [
    "%PDF-1.4\n",
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 4 0 R >>\nendobj\n",
    `4 0 obj\n<< ${filterHeader}/Length ${payload.length} >>\nstream\n`,
  ];

  const head = Buffer.from(pdfParts.join(""), "latin1");
  const tail = Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1");
  return Buffer.concat([head, payload, tail]);
}

/**
 * Emulates the Google Gemini generateContent REST endpoint for offline tests.
 */
export function createMockGeminiFetch(
  overrideResponse?: Record<string, unknown>
): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (!url.includes("generativelanguage.googleapis.com")) {
      throw new Error(`Unexpected external fetch in emulator: ${url}`);
    }

    const defaultPayload = {
      fullName: "Jordan Taylor",
      email: "jtaylor@usf.edu",
      phone: "813-555-0199",
      major: "Computer Engineering",
      degreeType: "Bachelor of Science",
      graduationYear: "May 2026",
      gpa: 3.85,
      status: "Seeking Internship",
      skills: ["C++", "Python", "Embedded Systems", "STM32", "ROS2"],
      bio: "Computer Engineering junior building autonomous robotics firmware.",
      linkedinUrl: "https://linkedin.com/in/jordantaylor",
      githubUrl: "https://github.com/jordantaylor",
      workExperiences: [
        {
          name: "USF Robotics Lab",
          title: "Firmware Research Assistant",
          description: "Developed STM32 motor controller drivers in C++.",
          startDate: "Jan 2025",
          endDate: "Present",
          currentJob: true,
        },
      ],
      projects: [
        {
          name: "Autonomous Rover",
          description: "ROS2 navigation stack and CAN bus telemetry.",
          startDate: "Sep 2024",
          current: true,
          projectLinks: [],
        },
      ],
      ...overrideResponse,
    };

    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(defaultPayload) }],
            },
          },
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  }) as typeof fetch;
}

/**
 * Builds a Request object with an optional valid officer session cookie.
 */
export function createEmulatedRequest(
  url: string,
  init: RequestInit & { withOfficerAuth?: boolean } = {}
): Request {
  const headers = new Headers(init.headers);
  if (init.withOfficerAuth) {
    const token = createOfficerSessionToken();
    if (token) {
      headers.set("cookie", `${OFFICER_COOKIE_NAME}=${encodeURIComponent(token)}`);
    }
  }
  return new Request(url, {
    ...init,
    headers,
  });
}
