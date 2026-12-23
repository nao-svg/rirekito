"use client";

import { useEffect, useRef, useState } from "react";
import { DiagnosisAnswer } from "@/types";
import { isExperienceAnswers, type ExperienceAnswers } from "@/data/experience";
import { DIAGNOSIS_STEPS, resumeIndex, selectedValue } from "@/lib/diagnosis-steps";

interface Props {
  // 途中まで答えた内容（結果画面から戻ったとき・再読み込みしたときに復元する）
  initialAnswers: DiagnosisAnswer[];
  initialExperience: Partial<ExperienceAnswers>;
  // 1問選ぶたびに親へ知らせる（親が保存する）
  onAnswersChange: (answers: DiagnosisAnswer[]) => void;
  onExperienceChange: (experience: Partial<ExperienceAnswers>) => void;
  onNext: (answers: DiagnosisAnswer[], experience: ExperienceAnswers) => void;
  onBack: () => void;
}

// 選んだ答えに色がついたのを見せてから、次の質問へ進む
const ADVANCE_DELAY_MS = 250;

// 今の質問・選択肢にある答えだけを残す
function validAnswers(list: DiagnosisAnswer[]): DiagnosisAnswer[] {
  return DIAGNOSIS_STEPS.flatMap((s) => {
    const answer = s.kind === "question" ? selectedValue(s, list, {}) : undefined;
    return s.kind === "question" && answer ? [{ questionId: s.id, answer }] : [];
  });
}

export default function Step2Diagnosis({
  initialAnswers,
  initialExperience,
  onAnswersChange,
  onExperienceChange,
  onNext,
  onBack,
}: Props) {
  const [answers, setAnswers] = useState(() => validAnswers(initialAnswers));
  const [experience, setExperience] = useState(initialExperience);
  const [index, setIndex] = useState(() => resumeIndex(initialAnswers, initialExperience));
  const [advancing, setAdvancing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const total = DIAGNOSIS_STEPS.length;
  const step = DIAGNOSIS_STEPS[index];
  const selected = selectedValue(step, answers, experience);
  const isLast = index === total - 1;

  // 質問が変わったら最上部に戻し、読み上げソフトにも新しい質問を伝える
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const advance = (a: DiagnosisAnswer[], e: Partial<ExperienceAnswers>) => {
    if (!isLast) {
      setIndex(index + 1);
      return;
    }
    // 経験の答えは採点には渡さない（結果画面の励ましの文にだけ使う）
    const unanswered = resumeIndex(a, e);
    if (selectedValue(DIAGNOSIS_STEPS[unanswered], a, e) !== undefined && isExperienceAnswers(e)) onNext(a, e);
    else setIndex(unanswered);
  };

  const choose = (value: string) => {
    // 続けて2回タップしても、次の質問に答えてしまわないようにする
    if (advancing) return;
    let nextAnswers = answers;
    let nextExperience = experience;
    if (step.kind === "question") {
      nextAnswers = [...answers.filter((a) => a.questionId !== step.id), { questionId: step.id, answer: value }];
      setAnswers(nextAnswers);
      onAnswersChange(nextAnswers);
    } else {
      nextExperience = { ...experience, [step.key]: value };
      setExperience(nextExperience);
      onExperienceChange(nextExperience);
    }
    setAdvancing(true);
    timer.current = setTimeout(() => {
      setAdvancing(false);
      advance(nextAnswers, nextExperience);
    }, ADVANCE_DELAY_MS);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-gray-600">
          <span className="text-lg font-bold text-blue-600">{index + 1}</span> / {total}問
          {index === 0 && <span className="ml-2">直感で選んでください</span>}
        </p>
        <div
          role="progressbar"
          aria-label="診断の進み具合"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden"
        >
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
      </div>

      <div key={index} className="space-y-5">
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-xl font-bold text-gray-900 leading-relaxed min-h-16 text-balance [word-break:auto-phrase] focus:outline-none"
        >
          {step.text}
        </h2>
        <div className="space-y-3">
          {step.options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected === opt.value}
              onClick={() => choose(opt.value)}
              className={`w-full min-h-16 rounded-xl border-2 px-4 py-3 text-left text-base text-gray-800 text-balance [word-break:auto-phrase] transition ${
                selected === opt.value
                  ? "border-blue-600 bg-blue-50 font-bold"
                  : "border-gray-200 bg-white hover:border-blue-300"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => (index === 0 ? onBack() : setIndex(index - 1))}
          disabled={advancing}
          className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-xl font-medium hover:bg-gray-50 transition"
        >
          ← 戻る
        </button>
        {/* 戻ってきたとき、答えを変えずに進むためのボタン */}
        {selected !== undefined && !advancing && (
          <button
            type="button"
            onClick={() => advance(answers, experience)}
            className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-medium hover:bg-blue-700 transition"
          >
            {isLast ? "結果を見る →" : "次へ →"}
          </button>
        )}
      </div>
    </div>
  );
}
