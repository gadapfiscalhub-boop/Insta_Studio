import { NextRequest, NextResponse } from "next/server";
import { getMetaCredentials, publishToInstagram } from "@/lib/instagram";

export async function POST(request: NextRequest) {
  const creds = await getMetaCredentials();
  if (!creds) {
    return NextResponse.json(
      {
        error:
          "Conta do Instagram não conectada. Configure seu Token da Meta e ID da Conta primeiro.",
      },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      imageUrls?: string[];
      caption?: string;
      publishType?: "feed" | "story";
      firstComment?: string;
    };

    const imageUrls = body.imageUrls || [];
    const caption = body.caption || "";
    const publishType = body.publishType === "story" ? "story" : "feed";
    const firstComment = body.firstComment;

    if (imageUrls.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma imagem pronta para publicar." },
        { status: 400 }
      );
    }

    if (imageUrls.some((u) => u.startsWith("http://localhost"))) {
      return NextResponse.json(
        {
          error:
            "A API da Meta exige URLs públicas HTTPS. Publique usando o link online do Insta Studio no Cloudflare Workers.",
        },
        { status: 400 }
      );
    }

    const result = await publishToInstagram({
      creds,
      imageUrls,
      caption,
      publishType,
      firstComment,
    });

    return NextResponse.json({
      success: true,
      mediaId: result.mediaId,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao publicar no Instagram.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
