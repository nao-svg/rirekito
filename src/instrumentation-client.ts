import { initBotId } from "botid/client/core";

// ロボットによる送信を見分ける（サーバー側の確認は src/lib/api-guard.ts の rejectBot）。
// API を足したらここにも足す。片方だけだと、人の送信まで断ってしまう
try {
  initBotId({
    protect: [
      { path: "/api/leads", method: "POST" },
      { path: "/api/register", method: "POST" },
      { path: "/api/career-summary", method: "POST" },
    ],
  });
} catch (e) {
  console.error("botid init failed:", e);
}
