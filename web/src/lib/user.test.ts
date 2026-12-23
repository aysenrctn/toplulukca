import { describe, expect, it } from "vitest";
import { initialsOf } from "./user";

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
