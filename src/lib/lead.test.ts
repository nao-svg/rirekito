import { describe, it, expect, vi } from "vitest";
import { leadSchema, buildLeadEmail, sendLeadNotification, leadConsentText, partnersMatch, CONTACT_TIMES, contactDeadline } from "@/lib/lead";
const valid = {
  requestId: "3f0d2f4e-7f0a-4c55-9b0e-0a4f1f5b7c11",
  displayName: "なお", phone: "09012345678", contactMethod: "line", contactTime: "平日 夜（18時以降）",
  currentJob: "飲食店アルバイト", desiredJob: "営業職", consent: true, diagnosisType: "コツコツ信頼型",
  freeAnswers: { passion: "新人教育", complaint: "", action: "" }, selfPR: "私は自己PR本文です", refSource: null, shownPartners: ["株式会社BEPRIDE"],
};
describe("leadSchema", () => {
  it("全角・ハイフン入りの電話を数字だけにして通す", () => {
    const r = leadSchema.safeParse({ ...valid, phone: "０９０-1234-5678" });
    expect(r.success && r.data.phone).toBe("09012345678");
  });
  it("同意が無い・桁数が違う・知らない連絡方法は通さない", () => {
    expect(leadSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, phone: "12345" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, contactMethod: "mail" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, displayName: " " }).success).toBe(false);
  });
});
describe("改行の混入", () => {
  it("氏名やお仕事に改行を入れて、通知メールに偽の行を足せない", () => {
    expect(leadSchema.safeParse({ ...valid, displayName: "山田\n電話: 09099999999" }).success).toBe(false);
    expect(leadSchema.safeParse({ ...valid, currentJob: "a\u2028b" }).success).toBe(false);
  });
});
describe("通知メール", () => {
  const lead = leadSchema.parse(valid);
  it("申し込みIDと連絡先が入り、自己PR本文は入らない", () => {
    const { subject, text } = buildLeadEmail(lead, "abc-123", ["株式会社BEPRIDE"]);
    expect(subject).toContain("なお");
    ["abc-123", "09012345678", "LINE", "平日 夜（18時以降）", "株式会社BEPRIDE", "provided_at"].forEach((s) => expect(text).toContain(s));
    expect(text).not.toContain("私は自己PR本文です");
  });
  it("鍵が無ければ送らずに skipped", async () => {
    const f = vi.fn();
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: undefined, from: "a", to: "b", fetchImpl: f })).toBe("skipped");
    expect(f).not.toHaveBeenCalled();
  });
  it("送信に失敗しても例外を出さず failed", async () => {
    const f = vi.fn().mockRejectedValue(new Error("down"));
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: "k", from: "a", to: "b", fetchImpl: f })).toBe("failed");
    const g = vi.fn().mockResolvedValue(new Response("", { status: 500 }));
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: "k", from: "a", to: "b", fetchImpl: g })).toBe("failed");
  });
  it("1回目が失敗したら、同じ番号でもう1回だけ送る", async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(new Response("{}", { status: 200 }));
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: "k", from: "a", to: "b", fetchImpl: f })).toBe("sent");
    expect(f.mock.calls.map((c) => c[1].headers["Idempotency-Key"])).toEqual(["lead-x", "lead-x"]);
  });
  it("成功なら sent", async () => {
    const f = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: "k", from: "a", to: "b", fetchImpl: f })).toBe("sent");
    expect(f.mock.calls[0][0]).toBe("https://api.resend.com/emails");
  });
  it("同意文に提携先名が入る", () => expect(leadConsentText(["株式会社BEPRIDE"])).toContain("（株式会社BEPRIDE）"));
  it("同意文に、書いた場合は自己PRも提供すると書く", () =>
    expect(leadConsentText(["株式会社BEPRIDE"])).toContain("入力した内容・診断結果（自己PRを書いた場合はその文章も）を"));
  it("自己PRは空でも申し込める", () => expect(leadSchema.safeParse({ ...valid, selfPR: "" }).success).toBe(true));
});
describe("通知メールのタイムアウト", () => {
  it("応答が返らなければ中断して failed", async () => {
    const lead = leadSchema.parse(valid);
    const hang = vi.fn((_u: unknown, init?: RequestInit) => new Promise<Response>((_, rej) => {
      init?.signal?.addEventListener("abort", () => rej(new Error("aborted")));
    }));
    expect(await sendLeadNotification({ lead, leadId: "x", partnerNames: [], apiKey: "k", from: "a", to: "b", fetchImpl: hang as unknown as typeof fetch, timeoutMs: 20 })).toBe("failed");
  });
});
describe("partnersMatch", () => {
  it("同じ並びだけ true", () => {
    expect(partnersMatch(["A", "B"], ["A", "B"])).toBe(true);
    expect(partnersMatch(["B", "A"], ["A", "B"])).toBe(false);
    expect(partnersMatch(["A", "B", "C"], ["A", "B"])).toBe(false);
    expect(partnersMatch(["A"], ["A", "B"])).toBe(false);
  });
});

describe("contactDeadline", () => {
  it("「土日祝」を選んだ人だけ次の土日祝、ほかは1営業日以内", () => {
    for (const t of CONTACT_TIMES) {
      expect(contactDeadline(t)).toBe(t === "土日祝" ? "次の土日祝" : "1営業日以内");
    }
  });
});
