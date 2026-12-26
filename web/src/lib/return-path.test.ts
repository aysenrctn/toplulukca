import { describe, expect, it } from "vitest";
import { safeReturnPath, withReturn } from "./return-path";

describe("safeReturnPath", () => {
  it("sitenin kendi sayfalarını kabul eder", () => {
    expect(safeReturnPath("/k/satranc")).toBe("/k/satranc");
    expect(safeReturnPath("/topluluklar?q=yaz%C4%B1l%C4%B1m")).toBe("/topluluklar?q=yaz%C4%B1l%C4%B1m");
  });

  it("başka siteye giden adresleri reddeder", () => {
    for (const v of [
      "https://kotu.example",
      "//kotu.example",
      "/\\kotu.example",
      "/\t/kotu.example",
      "/.//kotu.example",
      "javascript:alert(1)",
      "k/satranc",
    ])
      expect(safeReturnPath(v), v).toBeNull();
  });

  it("giriş sayfalarını, ana sayfayı ve metin olmayanı atlar", () => {
    for (const v of ["/", "/giris", "/kayit?donus=/k/a", "/sifre-sifirla", null, undefined, ["/k/a"]])
      expect(safeReturnPath(v)).toBeNull();
  });
});

describe("withReturn", () => {
  it("yolu kodlayarak ekler, gerek yoksa adresi değiştirmez", () => {
    expect(withReturn("/giris", "/e/git-atolyesi")).toBe("/giris?donus=%2Fe%2Fgit-atolyesi");
    expect(withReturn("/giris", "/")).toBe("/giris");
    expect(withReturn("/giris", "//kotu.example")).toBe("/giris");
  });
});
