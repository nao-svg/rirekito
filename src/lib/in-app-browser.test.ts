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

  it.each([
    ["Safari", `${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`],
    ["Chrome", ANDROID.replace("; wv", "").replace("Version/4.0 ", "")],
    ["LINE（専用の案内がすでにある）", `${IPHONE} Mobile/22F76 Safari Line/15.10.0`],
  ])("%s では何も出さない", (_label, ua) => {
    expect(detectSnsApp(ua)).toBeNull();
  });
});
