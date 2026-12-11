import type { ApplicationQuestion } from "./types";

/*
  Başvuru soruları için sınırlar. Backend planı 13.1'de "netleşecek" olarak duruyor;
  bunlar frontend önerisidir, karar gelince buradan değişir.
*/
export const MAX_QUESTIONS = 3;
export const QUESTION_MAX_LENGTH = 150;
export const ANSWER_MAX_LENGTH = 500;

export function validateAnswer(question: ApplicationQuestion, value: string) {
  const v = value.trim();
  if (question.required && !v) return "Bu soru zorunlu. Kısa bir cevap yeterli.";
  if (value.length > ANSWER_MAX_LENGTH) return `Cevap en fazla ${ANSWER_MAX_LENGTH} karakter olabilir.`;
  return "";
}

export function validateQuestionText(value: string) {
  const v = value.trim();
  if (!v) return "Soruyu yaz ya da bu soruyu kaldır.";
  if (v.length < 5) return "Soru çok kısa. Adayın ne yazacağını anlayacağı bir cümle kur.";
  if (value.length > QUESTION_MAX_LENGTH) return `Soru en fazla ${QUESTION_MAX_LENGTH} karakter olabilir.`;
  return "";
}
