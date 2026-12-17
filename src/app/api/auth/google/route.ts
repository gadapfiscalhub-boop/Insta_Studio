import { NextRequest, NextResponse } from "next/server";
import { buildGoogleAuthUrl } from "@/lib/google-drive";

export async function GET(request: NextRequest) {
  try {
    const { origin } = new URL(request.url);
    const authUrl = buildGoogleAuthUrl(origin);
    return NextResponse.redirect(authUrl);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao iniciar login Google";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
