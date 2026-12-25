"use client";

import { useEffect, useMemo } from "react";
import { DiagnosisAnswer } from "@/types";
import ResultActions from "@/components/ResultActions";
import { STAFF_TYPES } from "@/data/types";
import { JOBS_BY_TYPE } from "@/data/jobs";
import { calcDiagnosis } from "@/data/scoring";
import { encouragementReasons, type ExperienceAnswers } from "@/data/experience";

interface Props {
  answers: DiagnosisAnswer[];
  experience: ExperienceAnswers;
  onConsult: () => void;
  onSelf: () => void;
  onBack: () => void;
}

export default function Step3Result({ answers, experience, onConsult, onSelf, onBack }: Props) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const result = useMemo(() => {
    try {
      return { type: calcDiagnosis(answers) };
    } catch {
      return null;
    }
  }, [answers]);

  if (!result) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500 text-sm">診断に失敗しました。もう一度お試しください。</p>
        <button
          onClick={onBack}
          className="mt-4 text-blue-600 underline text-sm"
        >
          戻る
        </button>
      </div>
    );
  }

  const typeDef = STAFF_TYPES.find((t) => t.name === result.type)!;
  const job = JOBS_BY_TYPE[result.type];

  return (
    <div className="space-y-8">
      {/* 見出しの「こんな営業マン」がすぐ下のタイプカードを指すので、間に何も挟まない */}
      <div className="space-y-4">
        <h2 className="text-center text-3xl font-extrabold leading-tight text-blue-600">
          <span className="block">あなたがなるなら、</span>
          <span className="block">こんな営業マン！</span>
        </h2>

        {/* タイプカード */}
        <div
          className="rounded-2xl p-6 text-white shadow-lg"
          style={{ background: `linear-gradient(135deg, ${typeDef.color}, color-mix(in srgb, ${typeDef.color} 85%, black))` }}
        >
          <p className="text-sm font-medium mb-1">あなたのタイプ</p>
          <h3 className="text-3xl font-bold mb-2">{result.type}</h3>
          <p className="text-sm">{typeDef.tagline}</p>
          <div className="flex flex-wrap gap-2 mt-4">
            {typeDef.traits.map((t) => (
              <span
                key={t}
                className="bg-black/20 text-white text-xs px-3 py-1 rounded-full"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 space-y-2">
        {encouragementReasons(experience, result.type).map((r) => (
          <p key={r} className="text-sm text-blue-900 leading-relaxed">{r}</p>
        ))}
      </div>

      {/* 詳細 */}
      <div className="bg-gray-50 rounded-xl p-5">
        <h4 className="text-sm font-semibold text-gray-700 mb-2">あなたの特徴</h4>
        <p className="text-sm text-gray-600 leading-relaxed">{typeDef.description}</p>
      </div>

      <ResultActions onConsult={onConsult} onSelf={onSelf} />

      {/* 向いている職種 */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">向いている営業スタイル</h4>
        <div className="flex flex-wrap gap-2">
          {typeDef.recommendedJobs.map((job) => (
            <span
              key={job}
              className="border text-sm px-3 py-1 rounded-full"
              style={{ borderColor: typeDef.color, color: typeDef.color }}
            >
              {job}
            </span>
          ))}
        </div>
      </div>

      {/* おすすめ求人 */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">このタイプが狙える求人例</h4>
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-gray-100 bg-gray-50">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-gray-500">{job.company}</p>
                <p className="font-semibold text-gray-800 mt-0.5">{job.title}</p>
              </div>
              <span
                className="text-xs px-2 py-1 rounded-full text-white shrink-0"
                style={{ background: typeDef.color }}
              >
                イメージ
              </span>
            </div>
          </div>
          <div className="p-4 space-y-3">
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">{job.description}</p>
            <div className="flex flex-col gap-1 text-xs text-gray-500">
              <div>💰 {job.salary}</div>
              <div>📍 {job.location}</div>
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {job.features.map((f) => (
                <span key={f} className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-2">※掲載内容はイメージです。実在の求人ではありません。</p>
      </div>

      {/* 下まで読んだ人が、上に戻らずに進めるように */}
      <ResultActions onConsult={onConsult} onSelf={onSelf} />

      <div className="text-center">
        <button type="button" onClick={onBack} className="px-4 py-2 text-sm text-gray-500 underline">
          ← 診断に戻る
        </button>
      </div>
    </div>
  );
}
