import { NextResponse } from "next/server";
import {
  extractTextFromPdfBuffer,
  parseResumeWithOptionalLlm,
} from "@/lib/resumeParser";

/**
 * POST /api/parse-resume
 * Accepts a PDF/TXT file upload (multipart/form-data) or raw text (application/json)
 * and returns structured ATS-friendly candidate JSON.
 */
export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let rawText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const textField = formData.get("text");

      if (file && file instanceof File) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const isPdf =
          file.type === "application/pdf" ||
          file.name.toLowerCase().endsWith(".pdf");

        rawText = isPdf
          ? extractTextFromPdfBuffer(buffer)
          : buffer.toString("utf-8");
      } else if (typeof textField === "string") {
        rawText = textField;
      }
    } else {
      const body = await request.json().catch(() => ({}));
      rawText = String(body.text || "");
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Please upload a PDF/TXT resume or paste resume text to parse.",
        },
        { status: 400 }
      );
    }

    const { data, parserMode } = await parseResumeWithOptionalLlm(rawText);

    return NextResponse.json({
      success: true,
      parserMode,
      data,
    });
  } catch (error: any) {
    console.error("[API Error] Failed to parse resume:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to parse resume.",
      },
      { status: 500 }
    );
  }
}
