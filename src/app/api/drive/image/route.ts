import { NextRequest, NextResponse } from "next/server";
import { getValidDriveAccessToken } from "@/lib/google-drive";

export async function GET(request: NextRequest) {
  const accessToken = await getValidDriveAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { error: "Google Drive não conectado." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const fileId = searchParams.get("id");
  if (!fileId) {
    return NextResponse.json({ error: "Parâmetro id obrigatório." }, { status: 400 });
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    return NextResponse.json(
      { error: "Não foi possível carregar a imagem do Drive." },
      { status: res.status }
    );
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  const buffer = await res.arrayBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
