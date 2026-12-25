// Upstash につながらない・返事が遅いときに、利用者を待たせないことを確かめる
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rateLimit } from "@/lib/rate-limit";

let server: Server;

function listen(onRequest: () => void): Promise<number> {
  // 返事をしないサーバー（つながるが、いつまでも応答しない状態）
  server = createServer(onRequest);
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)),
  );
}

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "dummy");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  server.closeAllConnections();
  server.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Upstash の障害時", () => {
  it("接続できないときは、1秒以内に予備の数え方へ切り替える", async () => {
    const port = await listen(() => {});
    // 使われていない番号にするため、いったん開いた番号を閉じてから使う
    await new Promise((r) => server.close(r));
    vi.stubEnv("UPSTASH_REDIS_REST_URL", `http://127.0.0.1:${port}`);

    const start = Date.now();
    const result = await rateLimit("2.2.2.2", "lead");

    expect(result.ok).toBe(true);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it("返事が来ないときも、2秒以内に予備の数え方へ切り替え、回数制限は効かせる", async () => {
    const port = await listen(() => {});
    vi.stubEnv("UPSTASH_REDIS_REST_URL", `http://127.0.0.1:${port}`);

    const start = Date.now();
    const results = await Promise.all(Array.from({ length: 6 }, () => rateLimit("3.3.3.3", "lead")));

    expect(Date.now() - start).toBeLessThan(2000);
    expect(results.filter((r) => r.ok)).toHaveLength(5);
  }, 10_000);
});
