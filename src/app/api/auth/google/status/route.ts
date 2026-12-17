import { NextResponse } from "next/server";
import { DRIVE_COOKIES, getValidDriveAccessToken } from "@/lib/google-drive";

export async function GET() {
  const configured = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );

  if (!configured) {
    return NextResponse.json({ configured: false, connected: false });
  }

  const token = await getValidDriveAccessToken();
  return NextResponse.json({
    configured: true,
    connected: Boolean(token),
  });
}

export async function DELETE() {
  const response = NextResponse.json({ disconnected: true });
  response.cookies.delete(DRIVE_COOKIES.accessToken);
  response.cookies.delete(DRIVE_COOKIES.refreshToken);
  response.cookies.delete(DRIVE_COOKIES.expiresAt);
  return response;
}
