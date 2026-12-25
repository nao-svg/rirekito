import { beforeEach, describe, expect, it, vi } from "vitest";
import { isForeignOrigin, readJson, rejectBot } from "@/lib/api-guard";

const checkBotId = vi.hoisted(() => vi.fn());
vi.mock("botid/server", () => ({ checkBotId }));

const req = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("https://app.test/api/x", {
    method: "POST", body, headers: { "content-type": "application/json", host: "app.test", ...headers }, duplex: "half",
  } as RequestInit);
const status = async (r: Request, max = 100) => {
  const j = await readJson(r, max);
  return j.ok ? 200 : j.response.status;
};

describe("readJson", () => {
  it("自分のサイトからの JSON を読む", async () => {
    expect(await readJson(req('{"a":"あ"}', { origin: "https://app.test" }), 100)).toEqual({ ok: true, body: { a: "あ" } });
  });
  it("他のサイト・JSON 以外・壊れた JSON は断る", async () => {
    expect(await status(req("{}", { origin: "https://evil.test" }))).toBe(403);
    expect(await status(req("{}", { "content-type": "text/plain" }))).toBe(415);
    expect(await status(req("{"))).toBe(400);
    expect(isForeignOrigin(req("{}", { origin: "null" }))).toBe(true);
  });
  it("上限を超えたら、大きさの申告が無くても読むのをやめて断る", async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => { pulled++; c.enqueue(new Uint8Array(60).fill(32)); } });
    expect(await status(req(endless))).toBe(413);
    expect(pulled).toBeLessThan(10);
  });
});

describe("rejectBot", () => {
  beforeEach(() => { checkBotId.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });
  it("ロボットは断り、人は通す", async () => {
    checkBotId.mockResolvedValue({ isBot: true });
    expect((await rejectBot())?.status).toBe(403);
    checkBotId.mockResolvedValue({ isBot: false });
    expect(await rejectBot()).toBeNull();
  });
  it("判定が動かないときは、本物の申し込みを失わないよう通す", async () => {
    checkBotId.mockRejectedValue(new Error("down"));
    expect(await rejectBot()).toBeNull();
  });
});
