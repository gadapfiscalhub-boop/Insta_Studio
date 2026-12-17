import { cookies } from "next/headers";

export const DRIVE_COOKIES = {
  accessToken: "insta_gdrive_access_token",
  refreshToken: "insta_gdrive_refresh_token",
  expiresAt: "insta_gdrive_expires_at",
} as const;

export function getGoogleOAuthConfig(requestOrigin?: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    (requestOrigin
      ? `${requestOrigin}/api/auth/google/callback`
      : "http://localhost:3000/api/auth/google/callback");

  if (!clientId || !clientSecret) {
    throw new Error(
      "Credenciais do Google Drive não configuradas (.env.local ou Cloudflare Secrets)."
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function buildGoogleAuthUrl(requestOrigin?: string) {
  const { clientId, redirectUri } = getGoogleOAuthConfig(requestOrigin);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.readonly",
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  requestOrigin?: string
) {
  const { clientId, clientSecret, redirectUri } =
    getGoogleOAuthConfig(requestOrigin);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Falha ao trocar código OAuth: ${errText}`);
  }

  return (await res.json()) as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    token_type: string;
  };
}

export async function refreshAccessToken(refreshToken: string) {
  const { clientId, clientSecret } = getGoogleOAuthConfig();

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    return null;
  }

  return (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
}

export async function getValidDriveAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(DRIVE_COOKIES.accessToken)?.value;
  const refreshToken = cookieStore.get(DRIVE_COOKIES.refreshToken)?.value;
  const expiresAtRaw = cookieStore.get(DRIVE_COOKIES.expiresAt)?.value;

  const expiresAt = expiresAtRaw ? Number(expiresAtRaw) : 0;
  const isExpired = !accessToken || Date.now() >= expiresAt - 60_000;

  if (!isExpired && accessToken) {
    return accessToken;
  }

  if (!refreshToken) {
    return null;
  }

  const refreshed = await refreshAccessToken(refreshToken);
  if (!refreshed?.access_token) {
    return null;
  }

  try {
    cookieStore.set(DRIVE_COOKIES.accessToken, refreshed.access_token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: refreshed.expires_in,
    });
    cookieStore.set(
      DRIVE_COOKIES.expiresAt,
      String(Date.now() + refreshed.expires_in * 1000),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      }
    );
  } catch {
    // Setting cookies may fail inside certain read-only contexts; token is still usable for this request.
  }

  return refreshed.access_token;
}
