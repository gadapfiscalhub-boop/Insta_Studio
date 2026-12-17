import { NextRequest, NextResponse } from "next/server";
import {
  listScheduledPosts,
  saveScheduledPosts,
  ScheduledPostItem,
} from "@/lib/kv-storage";
import { getMetaCredentials, publishToInstagram } from "@/lib/instagram";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const runDue = searchParams.get("runDue") === "true";

  const items = await listScheduledPosts();

  if (runDue) {
    const creds = await getMetaCredentials();
    if (creds) {
      const now = Date.now();
      let changed = false;

      for (const item of items) {
        if (
          item.status === "scheduled" &&
          new Date(item.scheduledAt).getTime() <= now
        ) {
          try {
            const res = await publishToInstagram({
              creds,
              imageUrls: item.imageUrls,
              caption: item.caption,
              publishType: item.publishType,
              firstComment: item.firstComment,
            });
            item.status = "published";
            item.publishedMediaId = res.mediaId;
            item.errorMessage = undefined;
          } catch (err) {
            item.status = "failed";
            item.errorMessage =
              err instanceof Error ? err.message : "Falha na publicação.";
          }
          changed = true;
        }
      }

      if (changed) {
        await saveScheduledPosts(items);
      }
    }
  }

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      imageUrls?: string[];
      caption?: string;
      publishType?: "feed" | "story";
      firstComment?: string;
      scheduledAt?: string;
      themeTitle?: string;
    };

    if (!body.imageUrls?.length || !body.scheduledAt) {
      return NextResponse.json(
        { error: "Imagens e data/hora de agendamento são obrigatórios." },
        { status: 400 }
      );
    }

    const items = await listScheduledPosts();
    const newItem: ScheduledPostItem = {
      id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      scheduledAt: body.scheduledAt,
      status: "scheduled",
      publishType: body.publishType === "story" ? "story" : "feed",
      imageUrls: body.imageUrls,
      caption: body.caption || "",
      firstComment: body.firstComment,
      themeTitle: body.themeTitle || "Post Agendado",
    };

    const next = [newItem, ...items].slice(0, 50);
    await saveScheduledPosts(next);

    return NextResponse.json({ item: newItem, items: next });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao salvar agendamento.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
  }

  const items = await listScheduledPosts();
  const next = items.filter((i) => i.id !== id);
  await saveScheduledPosts(next);
  return NextResponse.json({ items: next });
}
