/**
 * @file officerAuth.ts
 * @description Lightweight HMAC-signed HTTP-only cookie authentication for RSO officers.
 * Configured via OFFICER_PASSCODE environment variable (defaults to 'rso-officer-2026' in dev only).
 */

import crypto from "crypto";

export const OFFICER_COOKIE_NAME = "rso_officer_session";

function getOfficerSecret(): string | null {
  const configured = process.env.OFFICER_PASSCODE?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") {
    return "rso-officer-2026";
  }
  return null;
}

export function verifyOfficerPasscode(passcode: string): boolean {
  const secret = getOfficerSecret();
  if (!secret || !passcode) return false;
  const a = Buffer.from(passcode.trim());
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createOfficerSessionToken(): string | null {
  const secret = getOfficerSecret();
  if (!secret) return null;
  const issuedAt = String(Date.now());
  const sig = crypto
    .createHmac("sha256", secret)
    .update(issuedAt)
    .digest("hex");
  return `${issuedAt}.${sig}`;
}

export function verifyOfficerSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const secret = getOfficerSecret();
  if (!secret) return false;

  const [issuedAt, sig] = token.split(".");
  if (!issuedAt || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(issuedAt)
    .digest("hex");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

export function isOfficerAuthenticated(request: Request): boolean {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  return verifyOfficerSessionToken(cookies[OFFICER_COOKIE_NAME]);
}
