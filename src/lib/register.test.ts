import { describe, expect, it } from "vitest";
import { consentRecord, partnerConsentText, registerSchema, TERMS_VERSION } from "@/lib/register";
import { EMPTY_JOB } from "@/data/career";

const valid = {
  requestId: "3f0d2f4e-7f0a-4c55-9b0e-0a4f1f5b7c11",
  phone: "09012345678", email: "a@example.com", consentTerms: true, consentPartnerReferral: true, consentMarketing: false,
  shownPartners: ["A社"], termsVersion: TERMS_VERSION, diagnosisType: "コツコツ信頼型", refSource: null,
  jobChangeTiming: null, employmentType: "正社員", preferredLocation: null,
  resumeData: {
    name: "山田", nameKana: "ヤマダ", birthDate: "2000-01-01", gender: "", postalCode: "", address: "", addressKana: "",
    phone: "09012345678", email: "a@example.com", photo: "data:image/jpeg;base64,/9j/4AAQ==", wishes: "",
    education: [{ year: "", month: "", description: "", label: "卒業" }], workHistory: [], certifications: [],
    selfPR: "", careerSheet: { summary: "", jobs: [EMPTY_JOB], skills: ["接客"] },
  },
};
const ok = (v: unknown) => registerSchema.safeParse(v).success;
const withResume = (r: object) => ({ ...valid, resumeData: { ...valid.resumeData, ...r } });

describe("registerSchema", () => {
  it("画面から送る内容を通す（写真なし・未入力の欄があってもよい）", () => {
    expect(ok(valid)).toBe(true);
    expect(ok(withResume({ photo: "" }))).toBe(true);
    expect(ok({ ...valid, phone: "090-1234-5678" })).toBe(true);
  });
  it("でたらめな連絡先・規約の同意なし・知らない診断タイプは断る", () => {
    expect(ok({ ...valid, phone: "x" })).toBe(false);
    expect(ok({ ...valid, phone: "", email: "" })).toBe(false);
    expect(ok({ ...valid, consentTerms: false })).toBe(false);
    expect(ok({ ...valid, diagnosisType: "x" })).toBe(false);
    expect(ok(null)).toBe(false);
  });
  it("大きすぎる写真・JPEG以外・長すぎる文は断る", () => {
    expect(ok(withResume({ photo: "data:image/jpeg;base64," + "A".repeat(400_001) }))).toBe(false);
    expect(ok(withResume({ photo: "data:text/html;base64,AAAA" }))).toBe(false);
    expect(ok(withResume({ wishes: "あ".repeat(2001) }))).toBe(false);
  });
  it("知らない項目は保存しない", () => {
    const r = registerSchema.parse(withResume({ extra: "x".repeat(1000) }));
    expect(r.resumeData).not.toHaveProperty("extra");
  });
});

describe("consentRecord", () => {
  it("同意した文面と提携先名を残し、同意していなければ残さない", () => {
    const yes = consentRecord(registerSchema.parse(valid), ["A社"]);
    expect(yes).toMatchObject({ partnerConsentText: partnerConsentText(["A社"]), partnersAtConsent: ["A社"], termsVersion: TERMS_VERSION, marketingConsentText: null });
    const no = consentRecord(registerSchema.parse({ ...valid, consentPartnerReferral: false }), ["A社"]);
    expect(no).toMatchObject({ partnerConsentText: null, partnersAtConsent: [] });
  });
});
