import { z } from "zod";
import { STAFF_TYPE_NAMES } from "@/types";
import { FREE_ANSWER_MAX } from "@/lib/prompts";

export const CONTACT_METHODS = ["phone", "line"] as const;
export const CONTACT_METHOD_LABELS: Record<(typeof CONTACT_METHODS)[number], string> = {
  phone: "電話",
  line: "LINE",
};
export const CONTACT_TIMES = ["平日 午前", "平日 午後", "平日 夜（18時以降）", "土日祝", "いつでも"] as const;

// 申し込みフォームの選択肢。サーバー側は、公開の切り替わり中に古い画面から届く自由入力も受け取れるよう文字列のまま検証する
export const CURRENT_JOBS = ["アルバイト・パート", "正社員", "契約・派遣社員", "働いていない", "その他"] as const;
export const DESIRED_JOBS = ["営業職", "営業も含めて相談したい", "まだ決まっていない"] as const;

/** 申し込み後の画面で約束する連絡の期限。変えるときは提携先が守れるか確認する */
export function contactDeadline(contactTime: string): string {
  return contactTime === "土日祝" ? "次の土日祝" : "1営業日以内";
}

// 全角数字を半角にし、数字以外（ハイフン・空白など）を取り除く
function normalizePhone(v: string): string {
  return v
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\D/g, "");
}

// 改行などを断る（通知メールに、うその「電話:」の行などを足されないようにする）
const trimmed = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\p{Cc}\p{Zl}\p{Zp}]*$/u);
const freeAnswer = z.string().trim().max(FREE_ANSWER_MAX);

export const leadSchema = z.object({
  requestId: z.uuid(), // 送り直しても二重に保存しないための番号
  displayName: trimmed(30),
  phone: z.string().max(30).transform(normalizePhone).pipe(z.string().regex(/^\d{10,11}$/)),
  contactMethod: z.enum(CONTACT_METHODS),
  contactTime: z.enum(CONTACT_TIMES),
  currentJob: trimmed(50),
  desiredJob: trimmed(50),
  consent: z.literal(true),
  diagnosisType: z.enum(STAFF_TYPE_NAMES),
  freeAnswers: z.object({ passion: freeAnswer, complaint: freeAnswer, action: freeAnswer }),
  selfPR: z.string().trim().max(600), // ダウンロード画面から相談した人だけ入る（空でもよい）
  refSource: z.string().trim().max(100).nullable(),
  shownPartners: z.array(z.string().max(100)).max(10), // 同意画面に表示した提携先名
});

export type LeadInput = z.output<typeof leadSchema>;

// 同意画面に表示した提携先が、現在の提携先と同じ（順序も同じ）か
export function partnersMatch(shown: string[], active: string[]): boolean {
  return shown.length === active.length && shown.every((n, i) => n === active[i]);
}

export function leadConsentText(partnerNames: string[]): string {
  return `入力した内容・診断結果（自己PRを書いた場合はその文章も）を、提携先一覧に記載の人材紹介会社（${partnerNames.join("、")}）に提供し、連絡を受けることに同意します`;
}

export function buildLeadEmail(lead: LeadInput, leadId: string, partnerNames: string[]): { subject: string; text: string } {
  const subject = `【リレキト】面談希望の申し込み（${lead.displayName}さん）`;
  const text = [
    "面談希望の申し込みがありました。",
    "",
    `申し込みID: ${leadId}`,
    `氏名: ${lead.displayName}`,
    `電話: ${lead.phone}`,
    `連絡方法: ${CONTACT_METHOD_LABELS[lead.contactMethod]}`,
    `つながりやすい時間帯: ${lead.contactTime}`,
    `現在の職業: ${lead.currentJob}`,
    `希望の職業: ${lead.desiredJob}`,
    `診断タイプ: ${lead.diagnosisType}`,
    `提供先候補: ${partnerNames.join("、")}`,
    "",
    "自己PR（書いた人のみ）は Supabase の sales_leads テーブルで確認してください。BEPRIDE に渡したら provided_at と provided_to を記入してください。",
  ].join("\n");
  return { subject, text };
}

export async function sendLeadNotification(args: {
  lead: LeadInput;
  leadId: string;
  partnerNames: string[];
  apiKey: string | undefined;
  from: string;
  to: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<"sent" | "skipped" | "failed"> {
  const { lead, leadId, partnerNames, apiKey, from, to, fetchImpl = fetch, timeoutMs = 5000 } = args;
  if (!apiKey) {
    console.error("lead notification skipped: RESEND_API_KEY is not set, lead", leadId);
    return "skipped";
  }
  const { subject, text } = buildLeadEmail(lead, leadId, partnerNames);
  const send = async (): Promise<boolean> => {
    try {
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `lead-${leadId}` },
        body: JSON.stringify({ from, to: [to], subject, text }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        console.error("lead notification failed: status", res.status, "lead", leadId);
        return false;
      }
      return true;
    } catch (e) {
      console.error("lead notification error:", e instanceof Error ? e.message : "unknown", "lead", leadId);
      return false;
    }
  };
  // 一時的な失敗で通知を落とさないよう、1回だけ送り直す
  return (await send()) || (await send()) ? "sent" : "failed";
}
