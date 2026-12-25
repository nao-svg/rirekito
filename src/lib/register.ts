import { z } from "zod";
import { STAFF_TYPE_NAMES } from "@/types";
import { MAX_JOBS } from "@/data/career";

// 本文全体の上限。証明写真（315×354 の JPEG）を含めても、ふつうは 200KB 以下
export const REGISTER_MAX_BYTES = 600_000;
const PHOTO_MAX = 400_000;

// 同意文を変えたら日付も変える（どの版に同意したかを、あとで説明できるようにするため）
export const TERMS_VERSION = "2026-12-25";
export const MARKETING_CONSENT_TEXT = "転職・キャリアに役立つメールマガジンを受け取る";
export function partnerConsentText(partnerNames: string[]): string {
  return `氏名・連絡先・履歴書・職務経歴書の記載内容（写真・自己PRを含む）・診断結果・アンケート回答を、提携先一覧に記載の人材紹介会社（${partnerNames.join("、")}）に提供し、営業職の求人紹介を受けることに同意する`;
}

const text = (max: number) => z.string().max(max);
const historyEntry = z.object({ year: text(10), month: text(10), description: text(300), label: text(30) });

const resumeDataSchema = z.object({
  name: text(100),
  nameKana: text(100),
  birthDate: text(20),
  gender: text(20),
  postalCode: text(20),
  address: text(300),
  addressKana: text(300),
  phone: text(30),
  email: text(254),
  photo: z.union([z.literal(""), text(PHOTO_MAX).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)]),
  wishes: text(2000),
  education: z.array(historyEntry).max(50),
  workHistory: z.array(historyEntry).max(50),
  certifications: z.array(z.object({ name: text(200), year: text(10), month: text(10) })).max(50),
  selfPR: text(600),
  careerSheet: z.object({
    summary: text(3000),
    jobs: z
      .array(
        z.object({
          start: text(10),
          end: text(10),
          workplaceType: text(50),
          employment: text(50),
          duties: z.array(text(50)).max(20),
          dutiesNote: text(500),
          achievement: text(500),
        }),
      )
      .max(MAX_JOBS),
    skills: z.array(text(50)).max(20),
  }),
});

const survey = text(50).nullable();

export const registerSchema = z
  .object({
    requestId: z.uuid(), // 送り直しても二重に保存しないための番号
    phone: z.union([z.literal(""), z.string().max(30).regex(/^[\d-]+$/).refine((v) => /^\d{10,11}$/.test(v.replace(/-/g, "")))]),
    email: z.union([z.literal(""), z.string().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)]),
    consentTerms: z.literal(true),
    consentPartnerReferral: z.boolean(),
    consentMarketing: z.boolean(),
    shownPartners: z.array(text(100)).max(10),
    termsVersion: text(20),
    resumeData: resumeDataSchema,
    diagnosisType: z.enum(STAFF_TYPE_NAMES),
    refSource: text(100).nullable(),
    jobChangeTiming: survey,
    employmentType: survey,
    preferredLocation: survey,
  })
  .refine((v) => v.phone || v.email);

export type RegisterInput = z.output<typeof registerSchema>;

// 何に同意したかの記録。resumes.data の consentRecord に入れる
export function consentRecord(input: RegisterInput, partnerNames: string[]) {
  return {
    termsVersion: input.termsVersion,
    partnerConsentText: input.consentPartnerReferral ? partnerConsentText(partnerNames) : null,
    partnersAtConsent: input.consentPartnerReferral ? partnerNames : [],
    marketingConsentText: input.consentMarketing ? MARKETING_CONSENT_TEXT : null,
  };
}
