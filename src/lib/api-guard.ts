import { checkBotId } from "botid/server";
import { jsonError } from "@/lib/ai";

export type JsonBody = { ok: true; body: unknown } | { ok: false; response: Response };

const fail = (status: number, message: string): JsonBody => ({ ok: false, response: jsonError(status, message) });

// 他のサイトのページから、利用者のブラウザを使って送らせる攻撃を断る。
// Origin が無いのはブラウザ以外からの送信なので、ここでは通してロボット判定に任せる
export function isForeignOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("host") ?? new URL(req.url).host;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

// 本文を上限まで読みながら確かめる（Content-Length は偽れるので、実際に届いた量で数える）
export async function readJson(req: Request, maxBytes: number): Promise<JsonBody> {
  if (isForeignOrigin(req)) return fail(403, "このページからは送信できません");
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) {
    return fail(415, "リクエスト形式が正しくありません");
  }
  const tooLarge = () => fail(413, "送信する内容が大きすぎます");
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return tooLarge();

  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = req.body?.getReader();
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        return tooLarge();
      }
      chunks.push(value);
    }
    return { ok: true, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return fail(400, "リクエスト形式が正しくありません");
  }
}

// ロボットによる送信なら断る。判定の仕組み自体が動かないときは、本物の申し込みを失わないよう通す
export async function rejectBot(): Promise<Response | null> {
  try {
    const { isBot } = await checkBotId();
    if (!isBot) return null;
  } catch (e) {
    console.error("[botid] check failed:", e instanceof Error ? e.name : "unknown");
    return null;
  }
  return jsonError(403, "送信を確認できませんでした。ページを再読み込みして、もう一度お試しください。");
}
