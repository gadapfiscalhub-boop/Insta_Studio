import { NextRequest, NextResponse } from "next/server";
import { getTemporaryMedia } from "@/lib/kv-storage";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const cleanId = rawId.replace(/\.jpe?g$/i, "");

  const data = await getTemporaryMedia(cleanId);
  if (!data) {
    return NextResponse.json(
      { error: "Imagem não encontrada ou expirada." },
      { status: 404 }
    );
  }

  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
