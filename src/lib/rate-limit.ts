import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Upstash の返事を待つ上限。これを過ぎたらインメモリに切り替える
const UPSTASH_TIMEOUT_MS = 1500;

// Upstash Redis が未設定の場合（ローカル開発等）はインメモリフォールバック
function createLimiters() {
  // 手動設定の名前に加え、Vercel Marketplace 連携（プレフィックス UPSTASH_REDIS）が作る名前も読む
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.UPSTASH_REDIS_KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.UPSTASH_REDIS_KV_REST_API_TOKEN;

  if (!url || !token) {
    return null;
  }

  // 既定では、つながらないときに5回やり直して約4秒待つ。申し込みの送信を待たせないため、やり直しを1回に抑える
  const redis = new Redis({ url, token, retry: { retries: 1, backoff: () => 100 } });

  return {
    minute: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "1 m"),
      prefix: "rl:min",
      timeout: UPSTASH_TIMEOUT_MS,
    }),
    hour: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 h"),
      prefix: "rl:hr",
      timeout: UPSTASH_TIMEOUT_MS,
    }),
    day: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "1 d"),
      prefix: "rl:day",
      timeout: UPSTASH_TIMEOUT_MS,
    }),
  };
}

// インメモリフォールバック（ローカル開発と、Upstash の未設定・障害のとき用）
type Window = { count: number; resetAt: number };
const memStore = {
  minute: new Map<string, Window>(),
  hour: new Map<string, Window>(),
  day: new Map<string, Window>(),
};
const MEM_LIMITS = {
  minute: { max: 5, windowMs: 60 * 1000 },
  hour: { max: 10, windowMs: 60 * 60 * 1000 },
  day: { max: 20, windowMs: 24 * 60 * 60 * 1000 },
};
function memCheck(store: Map<string, Window>, key: string, max: number, windowMs: number) {
  const now = Date.now();
  const w = store.get(key);
  if (!w || w.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, resetAt: now + windowMs };
  }
  if (w.count >= max) return { ok: false, resetAt: w.resetAt };
  w.count++;
  return { ok: true, resetAt: w.resetAt };
}

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number; reason: "minute" | "hour" | "day" };

function memRateLimit(id: string): RateLimitResult {
  for (const [key, { max, windowMs }] of Object.entries(MEM_LIMITS) as [keyof typeof MEM_LIMITS, { max: number; windowMs: number }][]) {
    const r = memCheck(memStore[key], id, max, windowMs);
    if (!r.ok) return { ok: false, retryAfterSec: Math.ceil((r.resetAt - Date.now()) / 1000), reason: key };
  }
  return { ok: true };
}

// scope を渡すと、AI など他の API とは別に数える（scope なしのキーは従来どおり ip のまま）
export async function rateLimit(ip: string, scope?: string): Promise<RateLimitResult> {
  const id = scope ? `${scope}:${ip}` : ip;
  const limiters = createLimiters();

  if (!limiters) {
    // フォールバック：インメモリ
    return memRateLimit(id);
  }

  // Upstash Redis
  try {
    const [m, h, d] = await Promise.all([
      limiters.minute.limit(id),
      limiters.hour.limit(id),
      limiters.day.limit(id),
    ]);

    if (!m.success) return { ok: false, retryAfterSec: Math.ceil((m.reset - Date.now()) / 1000), reason: "minute" };
    if (!h.success) return { ok: false, retryAfterSec: Math.ceil((h.reset - Date.now()) / 1000), reason: "hour" };
    if (!d.success) return { ok: false, retryAfterSec: Math.ceil((d.reset - Date.now()) / 1000), reason: "day" };

    // Upstash の部品は、応答が遅いと「許可」を返す。そのままだと制限なしになるので、インメモリで数える。
    // 上限超えと分かっているものは、先に上で断っておく
    if ([m, h, d].some((r) => r.reason === "timeout")) {
      console.error("[rate-limit] Upstash timeout, falling back to in-memory");
      return memRateLimit(id);
    }

    return { ok: true };
  } catch (e) {
    // Upstash 障害時に登録・AI機能まで止めない：インメモリ制限に切り替える
    console.error("[rate-limit] Upstash error, falling back to in-memory:", e instanceof Error ? e.name : "unknown");
    return memRateLimit(id);
  }
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const xri = req.headers.get("x-real-ip");
  if (xri) return xri.trim();
  return "unknown";
}
