import type { Application } from "./admin-types";
import { fullDate } from "./format";
import type { ApplicationQuestion } from "./types";

/*
  Başvuru cevapları (karar #1, plan 13.1): topluluğun her sorusu zorunlu, cevap en çok 1000 karakter.
  Backend cevabı kırpıp aynı kuralı denetler (400 VALIDATION_ERROR); arayüz göndermeden önce söyler.
*/
export const ANSWER_MAX_LENGTH = 1000;

export function validateAnswer(value: string) {
  const v = value.trim();
  if (!v) return "Bu soruyu cevapla. Kısa bir cevap yeterli.";
  if (v.length > ANSWER_MAX_LENGTH) return `Cevap en fazla ${ANSWER_MAX_LENGTH} karakter olabilir.`;
  return "";
}

/* Soru başına hata; hatasız soru listeye girmez */
export function validateAnswers(questions: ApplicationQuestion[], values: Record<string, string>) {
  const errors: Record<string, string> = {};
  for (const q of questions) {
    const e = validateAnswer(values[q.id] ?? "");
    if (e) errors[q.id] = e;
  }
  return errors;
}

/* POST /communities/:slug/applications gövdesi: soruların o anki sırasıyla, kırpılmış cevaplar */
export const applicationBody = (questions: ApplicationQuestion[], values: Record<string, string>) => ({
  answers: questions.map((q) => ({ questionId: q.id, answer: (values[q.id] ?? "").trim() })),
});

const STATUS_TEXT = { PENDING: "Bekliyor", APPROVED: "Kabul edildi", REJECTED: "Reddedildi" };

/* İndirilen başvuru listesi. Cevaplar bilerek yoktur: inen dosyayı sonradan silemeyiz (KAN-40, plan 7.8). */
export function applicationRows(applications: Application[]): string[][] {
  return [
    ["Ad", "Başvuru tarihi", "Durum", "Karar tarihi"],
    ...applications.map((a) => [
      a.fullName,
      fullDate(a.appliedAt),
      STATUS_TEXT[a.status],
      a.decidedAt ? fullDate(a.decidedAt) : "",
    ]),
  ];
}
