import { describe, expect, it } from "vitest";
import { addDays, formatDate, formatRange, spotsLeft, weekOf } from "./format";
import type { Event } from "./types";

describe("formatDate", () => {
  it("günü, ayı ve haftanın gününü Türkçe verir", () => {
    expect(formatDate("2026-12-10")).toEqual({
      day: 10,
      month: "Aralık",
      monthShort: "Ara",
      weekday: "Perşembe",
      weekdayShort: "Per",
      long: "10 Aralık Perşembe",
    });
  });

  it("artık yılın 29 Şubat'ını doğru gün olarak okur", () => {
    expect(formatDate("2028-02-29").long).toBe("29 Şubat Salı");
  });
});

describe("weekOf", () => {
  it("haftayı pazartesiden pazara verir", () => {
    const week = weekOf("2026-12-10");
    expect(week[0]).toBe("2026-12-07");
    expect(week[6]).toBe("2026-12-13");
    expect(week).toHaveLength(7);
  });

  it("pazar günü kendi haftasının sonudur, sonrakinin başı değil", () => {
    expect(weekOf("2026-12-13")[0]).toBe("2026-12-07");
  });

  it("ay ve yıl sınırını geçer", () => {
    expect(weekOf("2027-01-01")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("addDays", () => {
  it("yıl sınırında ileri ve geri gider", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});

describe("formatRange", () => {
  it("aynı ayda ay adı bir kez yazılır", () => {
    expect(formatRange("2026-12-07", "2026-12-13")).toBe("7-13 Aralık");
  });

  it("ay değişince iki ay da yazılır", () => {
    expect(formatRange("2026-11-30", "2026-12-06")).toBe("30 Kasım-6 Aralık");
  });
});

describe("spotsLeft", () => {
  const event = (capacity: number | undefined, registered: number) => ({ capacity, registered }) as Event;

  it("kalan yeri verir, eksiye düşmez", () => {
    expect(spotsLeft(event(30, 27))).toBe(3);
    expect(spotsLeft(event(30, 31))).toBe(0);
  });

  it("kontenjansız etkinlikte sayı yok", () => {
    expect(spotsLeft(event(undefined, 12))).toBeUndefined();
  });
});
