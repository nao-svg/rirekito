import { describe, expect, it } from "vitest";
import { detectSnsApp } from "@/lib/in-app-browser";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36";

describe("detectSnsApp", () => {
  it.each([
    ["TikTok（iPhone）", `${IPHONE} Mobile/22F76 musical_ly_40.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/ja BytedanceWebview/d8a21c6`, "TikTok"],
    ["TikTok（Android）", `${ANDROID} trill_400103 BytedanceWebview/d8a21c6`, "TikTok"],
    ["Instagram（iPhone）", `${IPHONE} Mobile/22F76 Instagram 390.0.0.28.85 (iPhone16,1; iOS 18_5; ja_JP)`, "Instagram"],
    ["Instagram（Android）", `${ANDROID} Instagram 390.0.0.43.81 Android`, "Instagram"],
  ])("%s を見分ける", (_label, ua, expected) => {
    expect(detectSnsApp(ua)).toBe(expected);
  });

  // 2026-12-25 に本番の記録で確認：iPhone の TikTok（DMのリンク）は、アプリ名も Safari も名乗らない
  it.each([
    ["TikTok（iPhone・DMのリンク）", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"],
    ["名乗らないアプリ（Android）", ANDROID],
  ])("%s は、名前が分からなくてもアプリの中と見分ける", (_label, ua) => {
    expect(detectSnsApp(ua)).toBe("このアプリ");
  });

  it.each([
    ["Safari", `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`],
    ["Chrome", ANDROID.replace("; wv", "").replace("Version/4.0 ", "")],
    ["Chrome（iPhone）", `${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`],
    ["パソコンの Chrome", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"],
    ["LINE（専用の案内がすでにある）", `${IPHONE} Mobile/15E148 Safari Line/26.20.0`],
    ["LINE（Android）", `${ANDROID} Line/26.20.0/IAB`],
  ])("%s では何も出さない", (_label, ua) => {
    expect(detectSnsApp(ua)).toBeNull();
  });
});
