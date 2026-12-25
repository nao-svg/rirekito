import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { buildCareerSummaryPrompt } from "@/lib/prompts";
import { careerSummaryRequestSchema } from "@/data/career";
import { readJson, rejectBot } from "@/lib/api-guard";
import { jsonError, rateLimitedResponse, streamPlainText } from "@/lib/ai";

export async function POST(req: Request) {
  const rl = await rateLimit(getClientIp(req));
  if (!rl.ok) return rateLimitedResponse(rl);

  const bot = await rejectBot();
  if (bot) return bot;

  const json = await readJson(req, 32_000);
  if (!json.ok) return json.response;
  const parsed = careerSummaryRequestSchema.safeParse(json.body);
  if (!parsed.success) {
    return jsonError(400, "入力内容を確認してください");
  }

  const prompt = buildCareerSummaryPrompt(parsed.data);
  return streamPlainText(prompt, { maxOutputTokens: 300, tag: "career-summary", abortSignal: req.signal });
}
