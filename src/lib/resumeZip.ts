/**
 * @file resumeZip.ts
 * @description Zero-dependency browser ZIP builder (STORE method with CRC-32)
 * to bundle hosted candidate Resume PDFs into a single downloadable archive.
 */

import { Student } from "@/data/students";
import { formatResumeUrl } from "@/lib/resumeBook";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  nameBytes: Uint8Array;
  data: Uint8Array;
  crc: number;
  offset: number;
}

export function buildZipBlob(files: Array<{ name: string; data: Uint8Array }>): Blob {
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  const parts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.data);

    // Local file header (30 bytes + filename)
    const header = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0, true);
    view.setUint16(8, 0, true); // STORE
    view.setUint16(10, 0, true);
    view.setUint16(12, 0, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, file.data.length, true);
    view.setUint32(22, file.data.length, true);
    view.setUint16(26, nameBytes.length, true);
    view.setUint16(28, 0, true);
    header.set(nameBytes, 30);

    entries.push({ nameBytes, data: file.data, crc, offset });
    parts.push(header, file.data);
    offset += header.length + file.data.length;
  }

  const centralStart = offset;
  let centralSize = 0;

  for (const entry of entries) {
    const central = new Uint8Array(46 + entry.nameBytes.length);
    const view = new DataView(central.buffer);
    view.setUint32(0, 0x02014b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 20, true);
    view.setUint16(8, 0, true);
    view.setUint16(10, 0, true);
    view.setUint16(12, 0, true);
    view.setUint16(14, 0, true);
    view.setUint32(16, entry.crc, true);
    view.setUint32(20, entry.data.length, true);
    view.setUint32(24, entry.data.length, true);
    view.setUint16(28, entry.nameBytes.length, true);
    view.setUint16(30, 0, true);
    view.setUint16(32, 0, true);
    view.setUint16(34, 0, true);
    view.setUint16(36, 0, true);
    view.setUint32(38, 0, true);
    view.setUint32(42, entry.offset, true);
    central.set(entry.nameBytes, 46);
    parts.push(central);
    centralSize += central.length;
  }

  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(4, 0, true);
  eocdView.setUint16(6, 0, true);
  eocdView.setUint16(8, entries.length, true);
  eocdView.setUint16(10, entries.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, centralStart, true);
  eocdView.setUint16(20, 0, true);
  parts.push(eocd);

  return new Blob(parts as BlobPart[], { type: "application/zip" });
}

/**
 * Fetches hosted Resume PDFs (e.g. /api/resumes/<id>) for the given students
 * and downloads them as a single ZIP archive. Returns the count of bundled PDFs.
 */
export async function downloadResumesZip(
  students: Student[],
  filename = "career_fair_resumes.zip"
): Promise<{ bundledCount: number; skippedCount: number }> {
  const files: Array<{ name: string; data: Uint8Array }> = [];
  let skippedCount = 0;

  for (const student of students) {
    const url = formatResumeUrl(student);
    const isHostedLocal = url.startsWith("/api/resumes/");
    if (!isHostedLocal) {
      skippedCount++;
      continue;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) {
        skippedCount++;
        continue;
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      const safeName = student.name.replace(/[^a-zA-Z0-9_-]+/g, "_") || "candidate";
      files.push({
        name: `${safeName}_Resume.pdf`,
        data: buf,
      });
    } catch {
      skippedCount++;
    }
  }

  if (files.length === 0) {
    return { bundledCount: 0, skippedCount };
  }

  const blob = buildZipBlob(files);
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);

  return { bundledCount: files.length, skippedCount };
}
