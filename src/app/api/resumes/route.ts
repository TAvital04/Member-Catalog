import { NextResponse } from "next/server";
import { MAX_RESUME_BYTES, saveResumeFile } from "@/lib/resumeStorage";
import { isProductionDbRequired, productionDbUnavailableResponse } from "@/lib/dbGuard";

/**
 * POST /api/resumes
 * Uploads and hosts a student's Resume PDF, returning a permanent local URL (/api/resumes/<id>).
 */
export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "A PDF file is required." },
        { status: 400 }
      );
    }

    if (file.size > MAX_RESUME_BYTES) {
      return NextResponse.json(
        { success: false, error: "Resume file must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    try {
      const saved = await saveResumeFile(
        file.name,
        file.type || "application/pdf",
        buffer
      );

      return NextResponse.json(
        {
          success: true,
          id: saved.id,
          url: `/api/resumes/${saved.id}`,
          fileName: saved.fileName,
          sizeBytes: saved.sizeBytes,
        },
        { status: 201 }
      );
    } catch (dbErr) {
      if (isProductionDbRequired()) {
        return productionDbUnavailableResponse();
      }
      throw dbErr;
    }
  } catch (error: any) {
    console.error("[API Error] Failed to store resume file:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to store resume file." },
      { status: 500 }
    );
  }
}
