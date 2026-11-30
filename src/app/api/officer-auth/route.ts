import { NextResponse } from "next/server";
import {
  OFFICER_COOKIE_NAME,
  createOfficerSessionToken,
  isOfficerAuthenticated,
  verifyOfficerPasscode,
} from "@/lib/officerAuth";

export async function GET(request: Request) {
  return NextResponse.json({
    authenticated: isOfficerAuthenticated(request),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const passcode = String(body.passcode || "");

    if (!verifyOfficerPasscode(passcode)) {
      return NextResponse.json(
        { success: false, error: "Invalid officer passcode." },
        { status: 401 }
      );
    }

    const token = createOfficerSessionToken();
    if (!token) {
      return NextResponse.json(
        { success: false, error: "OFFICER_PASSCODE is not configured on the server." },
        { status: 503 }
      );
    }

    const response = NextResponse.json({ success: true, authenticated: true });
    response.cookies.set(OFFICER_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12, // 12 hours
    });
    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: "Authentication failed." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, authenticated: false });
  response.cookies.delete(OFFICER_COOKIE_NAME);
  return response;
}
