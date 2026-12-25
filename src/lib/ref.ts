// ref は URL から誰でも書けるので、決まった文字だけ通す（メールアドレスや電話番号を送らないため、英字を必須にする）
export function safeRef(ref: string | null): string {
  if (!ref) return "なし";
  return /^(?=.*[A-Za-z])[A-Za-z0-9_-]{1,40}$/.test(ref) ? ref : "その他";
}
