import { describe, expect, it } from "vitest";
import { buildHandoverHash, parseHandoverHash } from "@/lib/handover";
import { INITIAL_FLOW, type FlowState } from "@/lib/flow-storage";

const FINISHED: FlowState = {
  ...INITIAL_FLOW,
  screen: "basic",
  diagnosisAnswers: "BAAACBBAAA".split("").map((answer, i) => ({ questionId: i + 1, answer })),
  experience: { service: "1年以上", target: "なかった" },
  experienceDraft: { service: "1年以上", target: "なかった" },
};

describe("SafariやChromeへの診断結果の引き継ぎ", () => {
  it("引き継ぎ用の文字から、基本情報の入力画面として元に戻せる", () => {
    expect(parseHandoverHash(buildHandoverHash(FINISHED))).toEqual(FINISHED);
  });

  it("答えた順番が違っても、質問番号どおりに引き継ぐ", () => {
    const shuffled = { ...FINISHED, diagnosisAnswers: [...FINISHED.diagnosisAnswers].reverse() };
    expect(parseHandoverHash(buildHandoverHash(shuffled))).toEqual(FINISHED);
  });

  it("自己PRや自由回答は、URLに入れない", () => {
    const hash = buildHandoverHash({ ...FINISHED, selfPR: "secret", freeAnswers: { passion: "secret", complaint: "", action: "" } });
    expect(hash).toMatch(/^#d=[ABC]{10}\d{2}$/);
  });

  it("診断が終わっていなければ、引き継ぎ用の文字を作らない", () => {
    expect(buildHandoverHash({ ...FINISHED, experience: null })).toBe("");
    expect(buildHandoverHash({ ...FINISHED, diagnosisAnswers: FINISHED.diagnosisAnswers.slice(1) })).toBe("");
  });

  it.each(["", "#", "#d=", "#d=BAAACBBAAA", "#d=BAAACBBAAD01", "#d=BAAACBBAAA91", "#d=BAAACBBAAA011", "#other"])(
    "決まった形でない「%s」は無視する",
    (hash) => {
      expect(parseHandoverHash(hash)).toBeNull();
    },
  );
});
