export type SnsApp = "TikTok" | "Instagram" | "このアプリ";

// TikTok・Instagram などのアプリの中で開かれているかを見分ける。
// LINE はダウンロード画面に専用の案内があるので、ここでは扱わない
export function detectSnsApp(ua: string): SnsApp | null {
  if (/BytedanceWebview|musical_ly|trill_|TikTok/i.test(ua)) return "TikTok";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/Line\//i.test(ua)) return null;
  // iPhone の TikTok のように、アプリ名を名乗らないものもある。
  // iPhone は Safari も Chrome も「Safari」を名乗り、Android はアプリの中だけ「wv」が付く
  if (/iPhone|iPad|iPod/.test(ua) && !/Safari/.test(ua)) return "このアプリ";
  if (/Android.*; wv\)/.test(ua)) return "このアプリ";
  return null;
}
