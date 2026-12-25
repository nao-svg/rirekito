import { expect, it, vi } from "vitest";

const limit = vi.hoisted(() => vi.fn());
vi.mock("@upstash/redis", () => ({ Redis: class {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class { static slidingWindow() {} limit = limit; },
}));

it("Upstash の応答が遅くて「許可」が返っても、制限なしにしない", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://x.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "dummy");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { rateLimit } = await import("@/lib/rate-limit");
  limit.mockResolvedValue({ success: true, reset: 0, reason: "timeout" });
  const results = await Promise.all(Array.from({ length: 30 }, () => rateLimit("9.9.9.9", "lead")));
  expect(results.filter((r) => r.ok)).toHaveLength(5);
  limit.mockResolvedValue({ success: true, reset: 0 });
  expect((await rateLimit("9.9.9.9", "lead")).ok).toBe(true);
});

it("一部だけ応答が遅いとき、ほかの制限が上限超えなら断る", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://x.test");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "dummy");
  const { rateLimit } = await import("@/lib/rate-limit");
  limit
    .mockResolvedValueOnce({ success: true, reset: 0, reason: "timeout" })
    .mockResolvedValueOnce({ success: true, reset: 0 })
    .mockResolvedValueOnce({ success: false, reset: Date.now() + 1000 });
  expect(await rateLimit("8.8.8.8", "lead")).toMatchObject({ ok: false, reason: "day" });
});
