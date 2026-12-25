import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonError, rateLimitedResponse } from "@/lib/ai";
import { readJson, rejectBot } from "@/lib/api-guard";
import { ACTIVE_PARTNERS } from "@/data/partners";
import { partnersMatch } from "@/lib/lead";
import { consentRecord, REGISTER_MAX_BYTES, registerSchema, TERMS_VERSION } from "@/lib/register";

const DUPLICATE = "23505"; // 同じ番号の行がもうある＝送り直し

export async function POST(req: NextRequest) {
  // AI の作り直しと同じ枠で数えると、登録が 429 になるので別枠にする
  const rl = await rateLimit(getClientIp(req), "register");
  if (!rl.ok) return rateLimitedResponse(rl);
  const bot = await rejectBot();
  if (bot) return bot;

  const json = await readJson(req, REGISTER_MAX_BYTES);
  if (!json.ok) return json.response;
  const parsed = registerSchema.safeParse(json.body);
  if (!parsed.success) return jsonError(400, "入力内容を確認してください。");
  const input = parsed.data;

  const partnerNames = ACTIVE_PARTNERS.map((p) => p.name);
  // 画面で見せた文面・提携先が今と違うなら、同意の記録が事実と合わなくなるので受け付けない
  if (
    input.termsVersion !== TERMS_VERSION ||
    (input.consentPartnerReferral && !partnersMatch(input.shownPartners, partnerNames))
  ) {
    return jsonError(409, "同意の内容が更新されました。ページを再読み込みしてください。");
  }

  const { error: userError } = await supabaseAdmin.from("users").insert({
    id: input.requestId,
    phone: input.phone || null,
    email: input.email || null,
    consent_partner_referral: input.consentPartnerReferral,
    consent_marketing: input.consentMarketing,
    ref_source: input.refSource || null,
    job_change_timing: input.jobChangeTiming || null,
    employment_type: input.employmentType || null,
    preferred_location: input.preferredLocation || null,
  });
  // エラーの details には保存しようとした個人情報が入りうるので、コードだけ残す
  if (userError && userError.code !== DUPLICATE) {
    console.error("register user insert error:", userError.code);
    return jsonError(500, "保存に失敗しました。");
  }

  const { error: resumeError } = await supabaseAdmin.from("resumes").insert({
    id: input.requestId,
    user_id: input.requestId,
    data: { ...input.resumeData, consentRecord: consentRecord(input, partnerNames) },
    diagnosis_type: input.diagnosisType,
  });
  if (resumeError && resumeError.code !== DUPLICATE) {
    // 同じ番号で送り直せば、足りない分だけ保存される
    console.error("register resume insert error:", resumeError.code);
    return jsonError(500, "保存に失敗しました。");
  }

  return Response.json({ ok: true });
}
