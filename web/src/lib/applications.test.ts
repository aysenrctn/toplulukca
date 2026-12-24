import { describe, expect, it } from "vitest";
import { ANSWER_MAX_LENGTH, applicationBody, applicationRows, validateAnswer, validateAnswers } from "./applications";

const questions = [
  { id: "q1", text: "Hangi bölümdesin?" },
  { id: "q2", text: "Daha önce bir proje yaptın mı?" },
];

describe("validateAnswer", () => {
  it("boş ya da yalnızca boşluktan oluşan cevap kabul edilmez", () => {
    expect(validateAnswer("")).not.toBe("");
    expect(validateAnswer("   \n ")).not.toBe("");
  });

  it("sınır kırpılmış cevaba uygulanır", () => {
    expect(validateAnswer("a".repeat(ANSWER_MAX_LENGTH))).toBe("");
    expect(validateAnswer(`  ${"a".repeat(ANSWER_MAX_LENGTH)}  `)).toBe("");
    expect(validateAnswer("a".repeat(ANSWER_MAX_LENGTH + 1))).toBe(`Cevap en fazla ${ANSWER_MAX_LENGTH} karakter olabilir.`);
  });
});

describe("validateAnswers", () => {
  it("yalnızca hatalı soruları döner", () => {
    const errors = validateAnswers(questions, { q1: "İşletme" });
    expect(Object.keys(errors)).toEqual(["q2"]);
  });

  it("sorusu olmayan toplulukta hata yok", () => {
    expect(validateAnswers([], {})).toEqual({});
  });
});

describe("applicationBody", () => {
  it("her soruya bir cevap, soru sırasıyla ve kırpılmış gider", () => {
    expect(applicationBody(questions, { q2: " Evet, bir çizgi izleyen robot. ", q1: "Makine\n" })).toEqual({
      answers: [
        { questionId: "q1", answer: "Makine" },
        { questionId: "q2", answer: "Evet, bir çizgi izleyen robot." },
      ],
    });
  });

  it("sorusu olmayan toplulukta cevap listesi boş", () => {
    expect(applicationBody([], {})).toEqual({ answers: [] });
  });
});

describe("applicationRows", () => {
  it("ad, tarih ve karar yazar; soru ve cevapları yazmaz", () => {
    const answers = [{ questionId: "q1", question: "Hangi bölümdesin?", answer: "Gizli cevap" }];
    const rows = applicationRows([
      { id: "a1", status: "APPROVED", appliedAt: "2026-12-03", decidedAt: "2026-12-05", fullName: "Deniz A.", answers },
      { id: "a2", status: "PENDING", appliedAt: "2026-12-04", fullName: "Ece B.", answers },
    ]);
    expect(rows).toEqual([
      ["Ad", "Başvuru tarihi", "Durum", "Karar tarihi"],
      ["Deniz A.", "3 Aralık 2026", "Kabul edildi", "5 Aralık 2026"],
      ["Ece B.", "4 Aralık 2026", "Bekliyor", ""],
    ]);
  });
});
