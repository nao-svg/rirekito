import { track } from "@vercel/analytics";
import type { BeforeSendEvent } from "@vercel/analytics/next";
import type { Screen } from "@/types";
import { safeSessionStorage } from "@/lib/flow-storage";

// 「どの画面まで進んだか」を数えるための記録（Vercel Web Analytics に送る）。
// 氏名・連絡先・診断の回答内容・診断タイプは送らない。送るのは下の名前と流入元（ref）だけ。
// 名前を変えると過去の数字とつながらなくなるので、公開後は変えない。
export const SCREEN_EVENTS: Record<Screen, string> = {
  landing: "01 トップを見た",
  diagnosis: "02 診断を始めた",
  result: "04 結果を見た",
  // 05 は廃止した「仕上げ方の選択」画面の番号なので、使い回さない
  lead: "A1 相談フォームを見た",
  basic: "B1 基本情報の入力を見た",
  career: "B2 職務経歴の入力を見た",
  download: "B3 ダウンロード画面を見た",
};
export const LEAD_SUBMITTED_EVENT = "A2 相談を申し込んだ";
export const PDF_DOWNLOADED_EVENT = "B4 PDFをダウンロードした";

const ANSWER_MILESTONES = [1, 4, 8, 12];

export function answerEvents(answeredCount: number): string[] {
  return ANSWER_MILESTONES.filter((n) => answeredCount >= n).map(
    (n) => `03 診断 ${String(n).padStart(2, "0")}問に回答`,
  );
}

// 解析に送る URL から、? と # 以降を取り除く
export function stripUrl(url: string): string {
  return url.split(/[?#]/)[0];
}
export const redactEvent = (event: BeforeSendEvent): BeforeSendEvent => ({ ...event, url: stripUrl(event.url) });

// ref は URL から誰でも書けるので、決まった文字だけ通す（メールアドレスや電話番号を送らないため、英字を必須にする）
export function safeRef(ref: string | null): string {
  if (!ref) return "なし";
  return /^(?=.*[A-Za-z])[A-Za-z0-9_-]{1,40}$/.test(ref) ? ref : "その他";
}

type Store = Pick<Storage, "getItem" | "setItem">;
type Send = (name: string, data: { ref: string }) => void;

const SENT_KEY = "rirekito_funnel_v1";

// 同じタブでは、同じ記録を1回だけ送る（戻る・再読み込みで数が増えないように）
export function createFunnel(getStore: () => Store | null, send: Send) {
  const sent = new Set<string>();
  return (name: string) => {
    try {
      const store = getStore();
      for (const n of (store?.getItem(SENT_KEY) ?? "").split("\n")) if (n) sent.add(n);
      if (sent.has(name)) return;
      sent.add(name);
      store?.setItem(SENT_KEY, [...sent].join("\n"));
      send(name, { ref: safeRef(store?.getItem("ref_source") ?? null) });
    } catch {
      // 計測に失敗しても、画面は動かし続ける
    }
  };
}

export const trackFunnel = createFunnel(safeSessionStorage, (name, data) => {
  // 解析の読み込み前に呼ばれても記録を落とさないよう、公式の部品と同じ形で順番待ちに入れる
  if (!window.va) {
    window.va = (...params) => {
      (window.vaq ??= []).push(params);
    };
    // 順番待ちは先頭から処理されるので、URL を短くする設定を必ず記録より先に入れる
    window.va("beforeSend", redactEvent);
  }
  track(name, data);
});
