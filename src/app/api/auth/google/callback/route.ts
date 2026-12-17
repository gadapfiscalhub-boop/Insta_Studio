import { NextRequest, NextResponse } from "next/server";
import { DRIVE_COOKIES, exchangeCodeForTokens } from "@/lib/google-drive";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      `${origin}/?drive=error&reason=${encodeURIComponent(error || "no_code")}`
    );
  }

  try {
    const tokens = await exchangeCodeForTokens(code, origin);
    const isHttps = origin.startsWith("https://");
    const response = NextResponse.redirect(`${origin}/?drive=connected`);

    response.cookies.set(DRIVE_COOKIES.accessToken, tokens.access_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: tokens.expires_in,
    });

    response.cookies.set(
      DRIVE_COOKIES.expiresAt,
      String(Date.now() + tokens.expires_in * 1000),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      }
    );

    if (tokens.refresh_token) {
      response.cookies.set(DRIVE_COOKIES.refreshToken, tokens.refresh_token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "token_exchange_failed";
    return NextResponse.redirect(
      `${origin}/?drive=error&reason=${encodeURIComponent(reason)}`
    );
  }
}
