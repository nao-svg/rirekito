import { describe, it, expect, vi } from "vitest";
import { answerEvents, createFunnel, safeRef, stripUrl, SCREEN_EVENTS, LEAD_SUBMITTED_EVENT, PDF_DOWNLOADED_EVENT } from "@/lib/funnel";
import { SCREENS } from "@/types";
import { QUESTIONS } from "@/data/questions";
import { EXPERIENCE_QUESTIONS } from "@/data/experience";

function memStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("createFunnel", () => {
  it("同じ記録は1回だけ送る（再読み込み後も）", () => {
    const store = memStore({ ref_source: "tiktok" });
    const send = vi.fn();
    const t = createFunnel(() => store, send);
    t("a"); t("a"); t("b");
    createFunnel(() => store, send)("a");
    expect(send.mock.calls).toEqual([["a", { ref: "tiktok" }], ["b", { ref: "tiktok" }]]);
  });
  it("保存が使えなくても送り、重複もしない", () => {
    const send = vi.fn();
    const t = createFunnel(() => null, send);
    t("a"); t("a");
    expect(send.mock.calls).toEqual([["a", { ref: "なし" }]]);
  });
  it("送信が失敗しても例外を出さない", () => {
    expect(() => createFunnel(() => null, () => { throw new Error("x"); })("a")).not.toThrow();
  });
});

describe("記録の中身", () => {
  it("回答数の節目を返し、最後の節目は全問数と同じ", () => {
    expect(answerEvents(0)).toEqual([]);
    expect(answerEvents(5)).toEqual(["03 診断 01問に回答", "03 診断 04問に回答"]);
    const total = QUESTIONS.length + EXPERIENCE_QUESTIONS.length;
    expect(answerEvents(total).at(-1)).toBe(`03 診断 ${total}問に回答`);
  });
  it("ref は決まった文字だけ通す", () => {
    expect(safeRef("insta_01")).toBe("insta_01");
    expect(safeRef(null)).toBe("なし");
    expect(safeRef("taro@example.com")).toBe("その他");
    expect(safeRef("09012345678")).toBe("その他");
    expect(safeRef("090-1234-5678")).toBe("その他");
  });
  it("URL の ? と # 以降は送らない", () => {
    expect(stripUrl("https://a.jp/terms?email=x@y.jp#z")).toBe("https://a.jp/terms");
    expect(stripUrl("https://a.jp/#z")).toBe("https://a.jp/");
  });
  it("名前は重ならない", () => {
    const names = [...SCREENS.map((s) => SCREEN_EVENTS[s]), LEAD_SUBMITTED_EVENT, PDF_DOWNLOADED_EVENT];
    expect(new Set(names).size).toBe(names.length);
  });
});
