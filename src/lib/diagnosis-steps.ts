import type { DiagnosisAnswer } from "@/types";
import { QUESTIONS } from "@/data/questions";
import { EXPERIENCE_QUESTIONS, type ExperienceAnswers } from "@/data/experience";

interface StepBase {
  text: string;
  options: { value: string; label: string }[];
}
export type DiagnosisStep =
  | (StepBase & { kind: "question"; id: number })
  | (StepBase & { kind: "experience"; key: keyof ExperienceAnswers });

// 診断の10問と経験の2問を、1問ずつ見せる順に並べたもの
export const DIAGNOSIS_STEPS: DiagnosisStep[] = [
  ...QUESTIONS.map((q) => ({ kind: "question" as const, id: q.id, text: q.text, options: q.options })),
  ...EXPERIENCE_QUESTIONS.map((q) => ({
    kind: "experience" as const,
    key: q.key,
    text: q.text,
    options: q.options.map((o) => ({ value: o, label: o })),
  })),
];

export function selectedValue(
  step: DiagnosisStep,
  answers: DiagnosisAnswer[],
  experience: Partial<ExperienceAnswers>,
): string | undefined {
  const value =
    step.kind === "question" ? answers.find((a) => a.questionId === step.id)?.answer : experience[step.key];
  // 今の選択肢に無い答えは未回答として扱う（質問を変えたあとの古い保存データ対策）
  return step.options.some((o) => o.value === value) ? value : undefined;
}

// 最初に見せる質問：まだ答えていない最初の質問。全部答えていれば最後の質問
export function resumeIndex(answers: DiagnosisAnswer[], experience: Partial<ExperienceAnswers>): number {
  const i = DIAGNOSIS_STEPS.findIndex((s) => selectedValue(s, answers, experience) === undefined);
  return i === -1 ? DIAGNOSIS_STEPS.length - 1 : i;
}
