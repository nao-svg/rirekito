"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { FreeAnswers, StaffType } from "@/types";
import { ACTIVE_PARTNERS } from "@/data/partners";
import { LEAD_SUBMITTED_EVENT, trackFunnel } from "@/lib/funnel";
import { safeSessionStorage } from "@/lib/flow-storage";
import { createRequestIds } from "@/lib/request-id";
import { useScrollToFirstError } from "@/lib/use-scroll-to-first-error";
import {
  CONTACT_METHODS,
  CONTACT_METHOD_LABELS,
  CONTACT_TIMES,
  CURRENT_JOBS,
  DESIRED_JOBS,
  contactDeadline,
  leadConsentText,
  leadSchema,
} from "@/lib/lead";

interface LeadFormProps {
  diagnosisType: StaffType;
  freeAnswers: FreeAnswers;
  selfPR: string;
  onSubmitted: () => void;
  onBack: () => void;
}

type FieldKey = "displayName" | "phone" | "contactMethod" | "contactTime" | "currentJob" | "desiredJob" | "consent";

const FIELD_MESSAGES: Record<FieldKey, string> = {
  displayName: "氏名を30文字以内で入力してください。",
  phone: "10〜11桁で入力してください。",
  contactMethod: "連絡方法を選んでください。",
  contactTime: "つながりやすい時間帯を選んでください。",
  currentJob: "今のお仕事を選んでください。",
  desiredJob: "希望のお仕事を選んでください。",
  consent: "同意にチェックを入れてください。",
};

// 申し込めたことを読んでもらい、計測の送信も終えてから LINE へ移るための待ち時間
const LINE_REDIRECT_MS = 2000;

const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500";

function ChoiceField({
  legend,
  name,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  name: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  error: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="block text-sm font-bold text-gray-800 mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center rounded-xl border border-gray-300 bg-white px-4 text-sm text-gray-800 transition has-checked:border-blue-600 has-checked:bg-blue-600 has-checked:font-bold has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-blue-500 has-focus-visible:ring-offset-2"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
      {error}
    </fieldset>
  );
}

export default function LeadForm({ diagnosisType, freeAnswers, selfPR, onSubmitted, onBack }: LeadFormProps) {
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [contactMethod, setContactMethod] = useState<(typeof CONTACT_METHODS)[number]>("phone");
  const [contactTime, setContactTime] = useState<string>(CONTACT_TIMES[0]);
  const [currentJob, setCurrentJob] = useState("");
  const [desiredJob, setDesiredJob] = useState("");
  const [consent, setConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // 同意文に表示する提携先名（送信する shownPartners もこれと同じ）
  const partnerNames = ACTIVE_PARTNERS.map((p) => p.name);
  const partnerNamesLabel = partnerNames.join("、");
  const linePartner = ACTIVE_PARTNERS.find((p) => p.lineUrl);
  const lineUrl = linePartner?.lineUrl;

  // LINE 希望の人は、申し込みの保存に成功してから友だち追加の画面へ移す。
  // 選んだ瞬間に移すと、氏名や電話番号が届かず、誰の追加か分からなくなる
  const redirectUrl = done && contactMethod === "line" ? lineUrl : undefined;
  useEffect(() => {
    if (!redirectUrl) return;
    const timer = setTimeout(() => window.location.assign(redirectUrl), LINE_REDIRECT_MS);
    return () => clearTimeout(timer);
  }, [redirectUrl]);

  const requestIds = useRef(createRequestIds());
  const { formRef, showFirstError } = useScrollToFirstError();

  const handleSubmit = async () => {
    if (submitting) return;
    setFormError("");
    const content = {
      displayName,
      phone,
      contactMethod,
      contactTime,
      currentJob,
      desiredJob,
      consent,
      diagnosisType,
      freeAnswers,
      selfPR,
      refSource: safeSessionStorage()?.getItem("ref_source") ?? null,
      shownPartners: partnerNames,
    };
    const payload = { ...content, requestId: requestIds.current(content) };
    const parsed = leadSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Partial<Record<FieldKey, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as string;
        if (key in FIELD_MESSAGES && !errs[key as FieldKey]) errs[key as FieldKey] = FIELD_MESSAGES[key as FieldKey];
      }
      setFieldErrors(errs);
      showFirstError();
      if (Object.keys(errs).length === 0) setFormError("入力内容を確認してください。");
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        trackFunnel(LEAD_SUBMITTED_EVENT);
        onSubmitted();
        setDone(true);
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setFormError(data?.error || "送信に失敗しました。しばらくしてからもう一度お試しください。");
    } catch {
      setFormError("通信に失敗しました。電波の良い場所でもう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    const byLine = contactMethod === "line";
    const deadline = contactDeadline(contactTime);
    // LINE は本人が友だち追加しないと届かないので、最初の手順として案内する
    const needsLineAdd = byLine && !!lineUrl;
    const contactStep = needsLineAdd
      ? `担当者から${deadline}にLINEでご連絡します。`
      : byLine
        ? `担当者から${deadline}にお電話（またはSMS）で、LINEのご案内をします。`
        : `担当者から${deadline}にお電話します。`;

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">申し込みを受け付けました</h2>
          <p className="mt-2 text-sm text-gray-700 leading-relaxed">
            {partnerNamesLabel} の担当者から、
            <strong className="font-bold text-gray-900">{deadline}</strong>
            にご連絡します。
          </p>
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-5">
          <h3 className="text-base font-bold text-gray-900">これからの流れ</h3>
          <ol className="mt-3 list-decimal space-y-4 pl-5 text-sm text-gray-800 leading-relaxed">
            {needsLineAdd && (
              <li>
                このあと、{linePartner?.name}のLINE公式アカウントの友だち追加画面に移動します。追加がないと、LINEでご連絡できません。移動しないときは、下のボタンを押してください。
                <a
                  href={lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 -ml-5 block rounded-xl bg-green-700 py-3 text-center text-base font-bold text-white transition hover:bg-green-800"
                >
                  LINEで友だち追加する
                </a>
              </li>
            )}
            <li>
              {contactStep}
              <span className="block text-gray-600">ご希望の時間帯：{contactTime}</span>
            </li>
            <li>今のお仕事や希望を聞きながら、書類の仕上げと求人探しを無料でお手伝いします。</li>
          </ol>
        </section>
      </div>
    );
  }

  const errorText = (key: FieldKey) =>
    fieldErrors[key] ? (
      <p role="alert" className="text-sm text-red-600 mt-1">
        {fieldErrors[key]}
      </p>
    ) : null;

  return (
    <div ref={formRef} className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">プロに無料で相談する</h2>
        <p className="text-sm text-gray-600 mt-2 leading-relaxed">
          営業職専門のキャリアアドバイザーが、書類の仕上げと求人探しを無料でお手伝いします。
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="lead-name" className="block text-sm font-bold text-gray-800 mb-1">
            氏名
          </label>
          <input
            id="lead-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="例：山田太郎"
            maxLength={30}
            className={inputClass}
          />
          {errorText("displayName")}
        </div>

        <div>
          <label htmlFor="lead-phone" className="block text-sm font-bold text-gray-800 mb-1">
            電話番号
          </label>
          <input
            id="lead-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="例：09012345678"
            maxLength={30}
            className={inputClass}
          />
          {errorText("phone")}
        </div>

        <fieldset>
          <legend className="block text-sm font-bold text-gray-800 mb-1">連絡方法</legend>
          <div className="flex gap-4">
            {CONTACT_METHODS.map((m) => (
              <label key={m} className="flex items-center gap-2 text-sm text-gray-800">
                <input
                  type="radio"
                  name="contactMethod"
                  value={m}
                  checked={contactMethod === m}
                  onChange={() => setContactMethod(m)}
                />
                {CONTACT_METHOD_LABELS[m]}
              </label>
            ))}
          </div>
          {contactMethod === "line" && lineUrl && (
            <p className="mt-2 text-sm text-gray-600 leading-relaxed">
              申し込みのあと、{linePartner?.name}のLINE公式アカウントの友だち追加画面に移動します。
            </p>
          )}
          {errorText("contactMethod")}
        </fieldset>

        <div>
          <label htmlFor="lead-time" className="block text-sm font-bold text-gray-800 mb-1">
            つながりやすい時間帯
          </label>
          <select
            id="lead-time"
            value={contactTime}
            onChange={(e) => setContactTime(e.target.value)}
            className={inputClass}
          >
            {CONTACT_TIMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errorText("contactTime")}
        </div>

        <ChoiceField
          legend="今のお仕事"
          name="currentJob"
          options={CURRENT_JOBS}
          value={currentJob}
          onChange={(v) => {
            setCurrentJob(v);
            setFieldErrors((prev) => ({ ...prev, currentJob: undefined }));
          }}
          error={errorText("currentJob")}
        />

        <ChoiceField
          legend="希望のお仕事"
          name="desiredJob"
          options={DESIRED_JOBS}
          value={desiredJob}
          onChange={(v) => {
            setDesiredJob(v);
            setFieldErrors((prev) => ({ ...prev, desiredJob: undefined }));
          }}
          error={errorText("desiredJob")}
        />
      </div>

      {selfPR.trim() && (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-sm font-bold text-gray-800">一緒に送る自己PR</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{selfPR.trim()}</p>
        </div>
      )}

      <div>
        <label className="flex items-start gap-2 text-sm text-gray-800 leading-relaxed">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1"
          />
          <span>
            {leadConsentText(partnerNames)}（
            <Link href="/partners" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
              提携先一覧
            </Link>
            ）
          </span>
        </label>
        <p className="mt-2 ml-6 text-sm text-gray-600">
          情報の扱い：
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
            プライバシーポリシー
          </Link>
        </p>
        {errorText("consent")}
      </div>

      {formError && (
        <p role="alert" className="text-sm text-red-600">
          {formError}
        </p>
      )}

      <div className="space-y-3">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-lg hover:bg-blue-700 transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? "送信中…" : "無料で申し込む"}
        </button>
        <div className="text-center">
          <button onClick={onBack} disabled={submitting} className="text-sm text-gray-500 underline">
            ← 戻る
          </button>
        </div>
      </div>
    </div>
  );
}
