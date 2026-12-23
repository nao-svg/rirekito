import { describe, it, expect } from "vitest";
import { DIAGNOSIS_STEPS, resumeIndex, selectedValue } from "@/lib/diagnosis-steps";
import { QUESTIONS } from "@/data/questions";

const all = QUESTIONS.map((q) => ({ questionId: q.id, answer: "A" }));

describe("診断を1問ずつ見せる順番", () => {
  it("診断10問のあとに経験の2問が続く", () => {
    expect(DIAGNOSIS_STEPS).toHaveLength(12);
    expect(DIAGNOSIS_STEPS.slice(10).every((s) => s.kind === "experience")).toBe(true);
  });
  it("最初の未回答から始め、全部答えていれば最後の質問を見せる", () => {
    expect(resumeIndex([], {})).toBe(0);
    expect(resumeIndex(all.slice(0, 3), {})).toBe(3);
    expect(resumeIndex(all.filter((a) => a.questionId !== QUESTIONS[4].id), {})).toBe(4);
    expect(resumeIndex(all, { service: "ない" })).toBe(11);
    expect(resumeIndex(all, { service: "ない", target: "あった" })).toBe(11);
  });
  it("今の選択肢に無い答えは未回答として扱う", () => {
    expect(selectedValue(DIAGNOSIS_STEPS[0], [{ questionId: QUESTIONS[0].id, answer: "Z" }], {})).toBeUndefined();
  });
});
