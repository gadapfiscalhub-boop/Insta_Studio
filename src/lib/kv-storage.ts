export interface ScheduledPostItem {
  id: string;
  createdAt: string;
  scheduledAt: string; // ISO string
  status: "scheduled" | "published" | "failed";
  publishType: "feed" | "story";
  imageUrls: string[];
  caption: string;
  firstComment?: string;
  themeTitle?: string;
  publishedMediaId?: string;
  errorMessage?: string;
}

interface KVNamespaceLike {
  get(key: string, options?: { type?: "text" | "arrayBuffer" }): Promise<string | ArrayBuffer | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { expirationTtl?: number }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

// Local dev fallback when running `next dev` outside workerd
const localMemoryText = new Map<string, string>();
const localMemoryBinary = new Map<string, ArrayBuffer>();

async function getKV(): Promise<KVNamespaceLike | null> {
  try {
    // Dynamic import so Next.js dev mode doesn't fail on cloudflare:workers
    const modName = "cloudflare:workers";
    const mod = (await import(/* webpackIgnore: true */ modName)) as {
      env?: { INSTA_STORAGE?: KVNamespaceLike };
    };
    return mod?.env?.INSTA_STORAGE ?? null;
  } catch {
    return null;
  }
}

const MEDIA_PREFIX = "media:";
const SCHEDULE_KEY = "scheduled_posts_v1";

export async function storeTemporaryMedia(
  id: string,
  bytes: Uint8Array,
  ttlSeconds = 60 * 60 * 24 * 14 // 14 days so scheduled posts remain valid
): Promise<void> {
  const kv = await getKV();
  if (kv) {
    await kv.put(`${MEDIA_PREFIX}${id}`, bytes, { expirationTtl: ttlSeconds });
    return;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  localMemoryBinary.set(`${MEDIA_PREFIX}${id}`, copy.buffer);
}

export async function getTemporaryMedia(id: string): Promise<ArrayBuffer | null> {
  const kv = await getKV();
  if (kv) {
    const data = await kv.get(`${MEDIA_PREFIX}${id}`, { type: "arrayBuffer" });
    return data instanceof ArrayBuffer ? data : null;
  }
  return localMemoryBinary.get(`${MEDIA_PREFIX}${id}`) ?? null;
}

export async function listScheduledPosts(): Promise<ScheduledPostItem[]> {
  const kv = await getKV();
  const raw = kv
    ? ((await kv.get(SCHEDULE_KEY, { type: "text" })) as string | null)
    : localMemoryText.get(SCHEDULE_KEY) ?? null;

  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as ScheduledPostItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveScheduledPosts(
  items: ScheduledPostItem[]
): Promise<void> {
  const serialized = JSON.stringify(items);
  const kv = await getKV();
  if (kv) {
    await kv.put(SCHEDULE_KEY, serialized);
    return;
  }
  localMemoryText.set(SCHEDULE_KEY, serialized);
}
