import { describe, expect, it } from "vitest";
import { nameError, passwordErrors } from "./account";

describe("nameError", () => {
  it("backend ile aynı sınırları uygular (2–100, baştaki ve sondaki boşluk sayılmaz)", () => {
    expect(nameError("  A  ")).not.toBe("");
    expect(nameError("Al")).toBe("");
    expect(nameError(` ${"a".repeat(100)} `)).toBe("");
    expect(nameError("a".repeat(101))).not.toBe("");
  });
});

describe("passwordErrors", () => {
  const ok = { current: "eski", next: "yeni-sifre", confirm: "yeni-sifre" };

  it("geçerli değerlerde hata yok; mevcut şifre kısa olabilir", () => {
    expect(passwordErrors(ok)).toEqual({ current: "", next: "", confirm: "" });
  });

  it("boş alanların hepsini söyler", () => {
    const errors = passwordErrors({ current: "", next: "", confirm: "" });
    expect(Object.values(errors).every(Boolean)).toBe(true);
  });

  it("yeni şifre 8–128 karakter olmalı", () => {
    const next = (n: number) => passwordErrors({ ...ok, next: "a".repeat(n), confirm: "a".repeat(n) }).next;
    expect([7, 8, 128, 129].map((n) => next(n) === "")).toEqual([false, true, true, false]);
  });

  it("tekrar, yeni şifreyle aynı olmalı; boşluklar kırpılmaz", () => {
    expect(passwordErrors({ ...ok, confirm: "yeni-sifre " }).confirm).toBe("İki şifre aynı değil.");
  });
});
