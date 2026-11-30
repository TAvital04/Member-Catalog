import { getResumeFile } from "@/lib/resumeStorage";

/**
 * GET /api/resumes/[id]
 * Serves a hosted Resume PDF inline for recruiters and ZIP bundlers.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const record = await getResumeFile(id);

    if (!record) {
      return new Response("Resume file not found", { status: 404 });
    }

    const buffer = Buffer.from(record.contentBase64, "base64");
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": record.mimeType || "application/pdf",
        "Content-Disposition": `inline; filename="${record.fileName}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("[API Error] Failed to serve resume file:", error);
    return new Response("Failed to retrieve resume file", { status: 500 });
  }
}
