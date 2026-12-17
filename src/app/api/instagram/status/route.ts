import { NextRequest, NextResponse } from "next/server";
import {
  fetchInstagramProfile,
  getMetaCredentials,
  META_COOKIES,
} from "@/lib/instagram";

export async function GET() {
  const creds = await getMetaCredentials();
  if (!creds) {
    return NextResponse.json({ connected: false, profile: null });
  }

  try {
    const profile = await fetchInstagramProfile(creds);
    return NextResponse.json({ connected: true, profile });
  } catch (err) {
    return NextResponse.json({
      connected: false,
      profile: null,
      error:
        err instanceof Error
          ? err.message
          : "Token da Meta inválido ou expirado.",
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      igAccountId?: string;
      accessToken?: string;
    };
    const igAccountId = body.igAccountId?.trim() || "";
    const accessToken = body.accessToken?.trim() || "";

    if (!igAccountId || !accessToken) {
      return NextResponse.json(
        { error: "Informe o ID da Conta Instagram e o Token de Acesso da Meta." },
        { status: 400 }
      );
    }

    // Validate immediately against Meta Graph API
    const profile = await fetchInstagramProfile({ igAccountId, accessToken });

    const { origin } = new URL(request.url);
    const isHttps = origin.startsWith("https://");

    const response = NextResponse.json({ connected: true, profile });
    response.cookies.set(META_COOKIES.igAccountId, igAccountId, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 60, // 60 days
    });
    response.cookies.set(META_COOKIES.accessToken, accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });

    return response;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao validar conta Instagram.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ disconnected: true });
  response.cookies.delete(META_COOKIES.igAccountId);
  response.cookies.delete(META_COOKIES.accessToken);
  return response;
}
