import { describe, expect, it } from "vitest";
import { ANSWER_MAX_LENGTH, applicationBody, validateAnswer, validateAnswers } from "./applications";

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
