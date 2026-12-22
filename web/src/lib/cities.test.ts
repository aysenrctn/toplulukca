import { describe, expect, it } from "vitest";
import { CITIES } from "./cities";

describe("CITIES", () => {
  it("81 farklı il, Türkçe alfabe sırasında", () => {
    expect(new Set(CITIES).size).toBe(81);
    expect([...CITIES].sort((a, b) => a.localeCompare(b, "tr"))).toEqual(CITIES);
  });
});
