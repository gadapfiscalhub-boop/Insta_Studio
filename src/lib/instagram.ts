import { cookies } from "next/headers";

const GRAPH_BASE = "https://graph.facebook.com/v21.0";

export const META_COOKIES = {
  accessToken: "insta_meta_access_token",
  igAccountId: "insta_meta_ig_account_id",
} as const;

export interface MetaCredentials {
  accessToken: string;
  igAccountId: string;
}

export interface InstagramProfile {
  id: string;
  username: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
}

export async function getMetaCredentials(): Promise<MetaCredentials | null> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(META_COOKIES.accessToken)?.value?.trim();
  const cookieIgId = cookieStore.get(META_COOKIES.igAccountId)?.value?.trim();

  const accessToken = cookieToken || process.env.META_ACCESS_TOKEN?.trim();
  const igAccountId = cookieIgId || process.env.INSTAGRAM_ACCOUNT_ID?.trim();

  if (!accessToken || !igAccountId) {
    return null;
  }
  return { accessToken, igAccountId };
}

async function graphRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST";
    params?: Record<string, string>;
  } = {}
): Promise<T> {
  const { method = "GET", params = {} } = options;
  const search = new URLSearchParams(params);

  const url =
    method === "GET"
      ? `${GRAPH_BASE}/${path}?${search.toString()}`
      : `${GRAPH_BASE}/${path}`;

  const res = await fetch(url, {
    method,
    headers:
      method === "POST"
        ? { "Content-Type": "application/x-www-form-urlencoded" }
        : undefined,
    body: method === "POST" ? search : undefined,
    cache: "no-store",
  });

  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok || data.error) {
    const errObj = data.error as { message?: string; error_user_msg?: string } | undefined;
    const msg =
      errObj?.error_user_msg ||
      errObj?.message ||
      `Erro HTTP ${res.status} na API da Meta.`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchInstagramProfile(
  creds: MetaCredentials
): Promise<InstagramProfile> {
  return graphRequest<InstagramProfile>(creds.igAccountId, {
    method: "GET",
    params: {
      fields: "id,username,name,profile_picture_url,followers_count",
      access_token: creds.accessToken,
    },
  });
}

async function waitForContainerReady(
  creationId: string,
  accessToken: string,
  maxAttempts = 12
): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    const status = await graphRequest<{
      id: string;
      status_code?: string;
      status?: string;
    }>(creationId, {
      method: "GET",
      params: {
        fields: "status_code,status",
        access_token: accessToken,
      },
    });

    if (status.status_code === "FINISHED") {
      return;
    }
    if (status.status_code === "ERROR" || status.status_code === "EXPIRED") {
      throw new Error(
        `A Meta falhou ao processar a imagem (${status.status || status.status_code}).`
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

export async function publishToInstagram(params: {
  creds: MetaCredentials;
  imageUrls: string[];
  caption: string;
  publishType: "feed" | "story";
  firstComment?: string;
}): Promise<{ mediaId: string }> {
  const { creds, imageUrls, caption, publishType, firstComment } = params;

  if (!imageUrls.length) {
    throw new Error("Nenhuma imagem fornecida para publicação.");
  }

  let creationId: string;

  if (publishType === "story") {
    // Story (single 9:16 image)
    const created = await graphRequest<{ id: string }>(
      `${creds.igAccountId}/media`,
      {
        method: "POST",
        params: {
          media_type: "STORIES",
          image_url: imageUrls[0],
          access_token: creds.accessToken,
        },
      }
    );
    creationId = created.id;
  } else if (imageUrls.length === 1) {
    // Single feed photo
    const created = await graphRequest<{ id: string }>(
      `${creds.igAccountId}/media`,
      {
        method: "POST",
        params: {
          image_url: imageUrls[0],
          caption,
          access_token: creds.accessToken,
        },
      }
    );
    creationId = created.id;
  } else {
    // Carousel (2 to 10 items)
    const childIds: string[] = [];
    for (const url of imageUrls.slice(0, 10)) {
      const child = await graphRequest<{ id: string }>(
        `${creds.igAccountId}/media`,
        {
          method: "POST",
          params: {
            image_url: url,
            is_carousel_item: "true",
            access_token: creds.accessToken,
          },
        }
      );
      childIds.push(child.id);
    }

    // Wait briefly so all children are ready
    for (const childId of childIds) {
      await waitForContainerReady(childId, creds.accessToken, 8);
    }

    const carousel = await graphRequest<{ id: string }>(
      `${creds.igAccountId}/media`,
      {
        method: "POST",
        params: {
          media_type: "CAROUSEL",
          children: childIds.join(","),
          caption,
          access_token: creds.accessToken,
        },
      }
    );
    creationId = carousel.id;
  }

  await waitForContainerReady(creationId, creds.accessToken, 12);

  const published = await graphRequest<{ id: string }>(
    `${creds.igAccountId}/media_publish`,
    {
      method: "POST",
      params: {
        creation_id: creationId,
        access_token: creds.accessToken,
      },
    }
  );

  if (publishType === "feed" && firstComment?.trim()) {
    try {
      await graphRequest(`${published.id}/comments`, {
        method: "POST",
        params: {
          message: firstComment.trim(),
          access_token: creds.accessToken,
        },
      });
    } catch (err) {
      console.warn("Post publicado, mas o 1º comentário falhou:", err);
    }
  }

  return { mediaId: published.id };
}
