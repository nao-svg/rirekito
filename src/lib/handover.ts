import { QUESTIONS } from "@/data/questions";
import { SERVICE_OPTIONS, TARGET_OPTIONS } from "@/data/experience";
import { INITIAL_FLOW, isDiagnosisComplete, type FlowState } from "@/lib/flow-storage";

// SNSアプリの中から Safari や Chrome へ移るとき、診断の答えを URL の # 以降で引き継ぐ。
// # 以降はサーバーに送られず、解析にも送らない（funnel.ts の stripUrl）。
// 入れるのは選択肢の記号だけ。氏名・連絡先・自由に書いた文章は入れない
const PREFIX = "#d=";

export function buildHandoverHash(flow: FlowState): string {
  if (!isDiagnosisComplete(flow) || !flow.experience) return "";
  const byId = new Map(flow.diagnosisAnswers.map((a) => [a.questionId, a.answer]));
  const letters = QUESTIONS.map((q) => byId.get(q.id)).join("");
  const service = SERVICE_OPTIONS.indexOf(flow.experience.service);
  const target = TARGET_OPTIONS.indexOf(flow.experience.target);
  return `${PREFIX}${letters}${service}${target}`;
}

// 基本情報の入力から始める状態を返す。決まった形でなければ null
export function parseHandoverHash(hash: string): FlowState | null {
  if (!hash.startsWith(PREFIX)) return null;
  const code = hash.slice(PREFIX.length);
  if (code.length !== QUESTIONS.length + 2) return null;
  const letters = code.slice(0, QUESTIONS.length);
  const service = SERVICE_OPTIONS[Number(code[QUESTIONS.length])];
  const target = TARGET_OPTIONS[Number(code[QUESTIONS.length + 1])];
  if (!/^[ABC]+$/.test(letters) || !service || !target) return null;
  const experience = { service, target };
  return {
    ...INITIAL_FLOW,
    screen: "basic",
    diagnosisAnswers: QUESTIONS.map((q, i) => ({ questionId: q.id, answer: letters[i] })),
    experience,
    experienceDraft: experience,
  };
}
