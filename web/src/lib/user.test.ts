import { describe, expect, it } from "vitest";
import { afterRefresh, initialsOf } from "./user";

describe("initialsOf", () => {
  it("ilk ve son kelimenin baş harfini alır", () => {
    expect(initialsOf("Elif Nur Kaya")).toBe("EK");
    expect(initialsOf("  Deniz ")).toBe("D");
    expect(initialsOf("")).toBe("");
  });

  it("Türkçe büyük harf kullanır", () => {
    expect(initialsOf("ilker ışık")).toBe("İI");
  });
});

describe("afterRefresh", () => {
  const [member, visitor, error, loading] = ["member", "visitor", "error", "loading"].map((status) => ({ status }));

  it("sunucuya ulaşılamazsa açık oturum korunur", () => {
    expect(afterRefresh(member, error)).toBe(member);
  });

  it("oturum kapandıysa ya da kişi zaten bilinmiyorsa yeni sonuç geçerlidir", () => {
    expect(afterRefresh(member, visitor)).toBe(visitor);
    expect(afterRefresh(loading, error)).toBe(error);
    expect(afterRefresh(error, member)).toBe(member);
  });
});
