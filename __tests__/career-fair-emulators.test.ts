/**
 * @jest-environment node
 */
import {
  extractTextFromPdfBuffer,
  parseResumeText,
  parseResumeWithOptionalLlm,
} from "@/lib/resumeParser";
import { extractJobCriteria, matchStudentsToJob } from "@/lib/jobMatcher";
import {
  dedupeAndUpsertRecord,
  rsoCandidateToScanRecord,
} from "@/lib/scanDedupe";
import {
  verifyOfficerPasscode,
  createOfficerSessionToken,
  verifyOfficerSessionToken,
  isOfficerAuthenticated,
} from "@/lib/officerAuth";
import { POST as uploadResumePost } from "@/app/api/resumes/route";
import { GET as getResumeGet } from "@/app/api/resumes/[id]/route";
import {
  GET as getSponsorLinks,
  POST as postSponsorLinks,
  DELETE as deleteSponsorLinks,
} from "@/app/api/sponsor-links/route";
import {
  buildSamplePdfBuffer,
  createEmulatedRequest,
  createMockGeminiFetch,
} from "@/lib/emulators/localBackendEmulators";
import { Student } from "@/data/students";

describe("Local Backend Emulators & Career Fair Workflows", () => {
  const originalFetch = global.fetch;
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
  });

  it("extracts text from uncompressed and FlateDecode PDF buffers", () => {
    const lines = [
      "Alex Rivera",
      "arivera@usf.edu",
      "Bachelor of Science in Computer Engineering",
      "Expected May 2026 | GPA: 3.78",
      "Skills: C++, Python, Embedded Systems, STM32, ROS2",
    ];

    const plainPdf = buildSamplePdfBuffer(lines, { compress: false });
    const compressedPdf = buildSamplePdfBuffer(lines, { compress: true });

    const plainText = extractTextFromPdfBuffer(plainPdf);
    const compressedText = extractTextFromPdfBuffer(compressedPdf);

    expect(plainText).toContain("Alex Rivera");
    expect(plainText).toContain("arivera@usf.edu");
    expect(compressedText).toContain("Alex Rivera");
    expect(compressedText).toContain("STM32");
  });

  it("parses resume text deterministically and via Gemini emulator", async () => {
    const raw = [
      "Alex Rivera",
      "arivera@usf.edu",
      "B.S. Computer Engineering, May 2026",
      "GPA: 3.78",
      "Seeking Summer Internship",
      "Skills: Python, C++, Embedded Systems, Linux",
    ].join("\n");

    const det = parseResumeText(raw);
    expect(det.fullName).toBe("Alex Rivera");
    expect(det.email).toBe("arivera@usf.edu");
    expect(det.major).toBe("Computer Engineering");
    expect(det.gpa).toBe(3.78);
    expect(det.skills).toEqual(expect.arrayContaining(["Python", "C++", "Linux"]));

    process.env.GEMINI_API_KEY = "emulated-test-key";
    global.fetch = createMockGeminiFetch();

    const llmResult = await parseResumeWithOptionalLlm(raw);
    expect(llmResult.parserMode).toBe("llm");
    expect(llmResult.data.fullName).toBe("Jordan Taylor");
    expect(llmResult.data.workExperiences).toHaveLength(1);
    expect(llmResult.data.projects).toHaveLength(1);
  });

  it("matches and ranks candidates against a pasted job description", () => {
    const jd =
      "Seeking Computer Engineering May 2026 Intern with C++, Python, Embedded Systems, and STM32. Minimum 3.2 GPA.";
    const criteria = extractJobCriteria(jd);

    expect(criteria.majors).toContain("Computer Engineering");
    expect(criteria.gradYears).toContain("2026");
    expect(criteria.roleType).toBe("Internship");
    expect(criteria.minGpa).toBe(3.2);

    const candidates: Student[] = [
      {
        id: "1",
        name: "Strong Match",
        email: "strong@usf.edu",
        bio: "Firmware builder",
        skills: ["C++", "Python", "Embedded Systems", "STM32"],
        links: [],
        education: [
          {
            schoolName: "USF",
            degreeType: "B.S.",
            major: "Computer Engineering",
            gpa: 3.7,
            startDate: "",
            endDate: "May 2026",
            current: true,
          },
        ],
        projects: [],
        workExperiences: [],
        clubs: [],
        major: "Computer Engineering",
        degree: "B.S.",
        gradDate: "May 2026",
        status: "Seeking Internship",
      },
      {
        id: "2",
        name: "Partial Match",
        email: "partial@usf.edu",
        bio: "Web developer",
        skills: ["Python", "React"],
        links: [],
        education: [],
        projects: [],
        workExperiences: [],
        clubs: [],
        major: "Computer Science",
        degree: "B.S.",
        gradDate: "Dec 2027",
        status: "Seeking Full-time",
      },
    ];

    const { matches } = matchStudentsToJob(candidates, jd);
    expect(matches).toHaveLength(2);
    expect(matches[0].student.name).toBe("Strong Match");
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
    expect(matches[0].matchReason).toContain("4/4 skills");
  });

  it("hosts and serves uploaded PDF resumes via /api/resumes", async () => {
    const pdfBuffer = buildSamplePdfBuffer(["Alex Rivera", "Resume PDF"], {
      compress: true,
    });
    const formData = new FormData();
    formData.append(
      "file",
      new File([new Uint8Array(pdfBuffer)], "alex_rivera.pdf", {
        type: "application/pdf",
      })
    );

    const uploadReq = new Request("http://localhost/api/resumes", {
      method: "POST",
      body: formData,
    });

    const uploadRes = await uploadResumePost(uploadReq);
    expect(uploadRes.status).toBe(201);
    const uploadJson = await uploadRes.json();
    expect(uploadJson.success).toBe(true);
    expect(uploadJson.url).toMatch(/^\/api\/resumes\//);

    const fetchRes = await getResumeGet(
      new Request(`http://localhost${uploadJson.url}`),
      { params: Promise.resolve({ id: uploadJson.id }) }
    );
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.headers.get("content-type")).toBe("application/pdf");
  });

  it("enforces officer passcode auth on sponsor links while allowing public view tracking", async () => {
    expect(verifyOfficerPasscode("rso-officer-2026")).toBe(true);
    expect(verifyOfficerPasscode("wrong-passcode")).toBe(false);

    const token = createOfficerSessionToken();
    expect(verifyOfficerSessionToken(token || undefined)).toBe(true);

    // Unauthenticated GET/POST should be rejected
    const unauthGet = await getSponsorLinks(
      createEmulatedRequest("http://localhost/api/sponsor-links")
    );
    expect(unauthGet.status).toBe(401);

    // Authenticated POST creates a sponsor link
    const authReq = createEmulatedRequest("http://localhost/api/sponsor-links", {
      method: "POST",
      withOfficerAuth: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sponsorName: "Lockheed Martin",
        tier: "Gold",
        fairLabel: "Fall Fair",
      }),
    });
    expect(isOfficerAuthenticated(authReq)).toBe(true);
    const createRes = await postSponsorLinks(authReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const linkToken = created.data.token;

    // Public view tracking works without officer cookie
    const trackRes = await postSponsorLinks(
      createEmulatedRequest("http://localhost/api/sponsor-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "track", token: linkToken }),
      })
    );
    expect(trackRes.status).toBe(200);

    // Authenticated DELETE removes the link
    const delRes = await deleteSponsorLinks(
      createEmulatedRequest(
        `http://localhost/api/sponsor-links?token=${encodeURIComponent(linkToken)}`,
        { method: "DELETE", withOfficerAuth: true }
      )
    );
    expect(delRes.status).toBe(200);
  });

  it("deduplicates and smart-merges pre-loaded RSO candidates with booth paper scans", () => {
    const rsoRecord = rsoCandidateToScanRecord(
      {
        id: "cand-1",
        name: "Alex Rivera",
        email: "arivera@usf.edu",
        major: "Computer Engineering",
        degree: "Bachelor of Science",
        gradDate: "May 2026",
        gpa: 3.82,
        bio: "Embedded systems student",
        skills: ["C++", "STM32", "Python"],
        resumePdfUrl: "/api/resumes/pdf-123",
        portfolioUrl: "/u/alex-rivera",
        projects: [],
        events: [],
        workExperiences: [],
      },
      "IEEE USF"
    );

    // Booth scan of the same student via email (even with sparser OCR skills)
    const boothScan = {
      id: "scan-99",
      imageDataUrl: "data:image/jpeg;base64,AAAA",
      imageFileName: "alex_paper.jpg",
      rawText: "Alex Rivera arivera@usf.edu",
      parsed: {
        fullName: "Alex Rivera",
        email: "ARIVERA@usf.edu",
        major: "Computer Engineering",
        degreeType: "Bachelor of Science",
        graduationYear: "May 2026",
        status: "Seeking Internship" as const,
        skills: ["ROS2"],
        bio: "",
        workExperiences: [],
        projects: [],
        rawTextPreview: "",
      },
      recruiterNote: "Strong robotics demo at booth",
      scannedAt: "2026-11-29T23:00:00.000Z",
      sources: ["Booth Scan"],
      metAtBooth: true,
    };

    const { records, merged, mergedRecord } = dedupeAndUpsertRecord(
      [rsoRecord],
      boothScan
    );

    expect(merged).toBe(true);
    expect(records).toHaveLength(1);
    expect(mergedRecord.resumePdfUrl).toBe("/api/resumes/pdf-123");
    expect(mergedRecord.imageDataUrl).toBe("data:image/jpeg;base64,AAAA");
    expect(mergedRecord.metAtBooth).toBe(true);
    expect(mergedRecord.sources).toEqual(["IEEE USF", "Booth Scan"]);
    expect(mergedRecord.parsed.skills).toEqual(
      expect.arrayContaining(["C++", "STM32", "Python", "ROS2"])
    );
    expect(mergedRecord.recruiterNote).toContain("Strong robotics demo at booth");
  });
});
