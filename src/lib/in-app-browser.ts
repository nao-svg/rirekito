export type SnsApp = "TikTok" | "Instagram";

// TikTok・Instagram の中で開かれているかを見分ける。
// LINE はダウンロード画面に専用の案内があるので、ここでは扱わない
export function detectSnsApp(ua: string): SnsApp | null {
  if (/BytedanceWebview|musical_ly|trill_|TikTok/i.test(ua)) return "TikTok";
  if (/Instagram/i.test(ua)) return "Instagram";
  return null;
}
