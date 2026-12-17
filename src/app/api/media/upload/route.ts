import { NextRequest, NextResponse } from "next/server";
import { storeTemporaryMedia } from "@/lib/kv-storage";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { images?: string[] };
    const images = body.images || [];

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma imagem enviada para upload." },
        { status: 400 }
      );
    }

    const { origin } = new URL(request.url);
    const urls: string[] = [];

    for (let i = 0; i < images.length; i++) {
      const dataUrl = images[i];
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      const bytes = Uint8Array.from(Buffer.from(base64, "base64"));

      const id = `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 9)}`;
      await storeTemporaryMedia(id, bytes);
      urls.push(`${origin}/api/media/${id}.jpg`);
    }

    return NextResponse.json({ urls });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao hospedar imagens.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
