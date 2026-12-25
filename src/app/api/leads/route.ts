import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { readJson, rejectBot } from "@/lib/api-guard";
import { jsonError, rateLimitedResponse } from "@/lib/ai";
import { ACTIVE_PARTNERS, PARTNER_READY } from "@/data/partners";
import { SITE } from "@/data/site";
import { leadSchema, leadConsentText, partnersMatch, sendLeadNotification } from "@/lib/lead";

export async function POST(req: NextRequest) {
  const rl = await rateLimit(getClientIp(req), "lead");
  if (!rl.ok) return rateLimitedResponse(rl);

  const bot = await rejectBot();
  if (bot) return bot;

  if (!PARTNER_READY) return jsonError(403, "現在お申し込みを受け付けていません");

  const json = await readJson(req, 32_000);
  if (!json.ok) return json.response;
  const parsed = leadSchema.safeParse(json.body);
  if (!parsed.success) return jsonError(400, "入力内容を確認してください");
  const lead = parsed.data;

  const partnerNames = ACTIVE_PARTNERS.map((p) => p.name);
  // 同意画面で見せた提携先と今の提携先が違うなら、同意が成立していないので受け付けない
  if (!partnersMatch(lead.shownPartners, partnerNames)) {
    return jsonError(409, "提携先の情報が更新されました。ページを再読み込みしてからお申し込みください。");
  }
  const { error } = await supabaseAdmin
    .from("sales_leads")
    .insert({
      id: lead.requestId,
      display_name: lead.displayName,
      phone: lead.phone,
      contact_method: lead.contactMethod,
      contact_time: lead.contactTime,
      current_job: lead.currentJob,
      desired_job: lead.desiredJob,
      diagnosis_type: lead.diagnosisType,
      free_answers: lead.freeAnswers,
      self_pr: lead.selfPR,
      consent_text: leadConsentText(partnerNames),
      partners_at_consent: partnerNames,
      ref_source: lead.refSource,
    });

  // 23505（同じ番号の行がもうある）は、通信が切れて送り直した人。保存済みなので先へ進む。
  // 通知も同じ番号なら Resend 側で1通にまとまる
  if (error && error.code !== "23505") {
    // message や details には入力内容が入りうるので、コードだけ残す
    console.error("leads insert error:", error.code);
    return jsonError(500, "保存に失敗しました。時間をおいて再度お試しください。");
  }

  // 通知メールの成否にかかわらず、申し込みは受け付け済み（DB に保存できている）
  await sendLeadNotification({
    lead,
    leadId: lead.requestId,
    partnerNames,
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.LEAD_NOTIFY_FROM ?? "リレキト <onboarding@resend.dev>",
    to: process.env.LEAD_NOTIFY_TO ?? SITE.contactEmail,
  });

  return Response.json({ ok: true });
}
