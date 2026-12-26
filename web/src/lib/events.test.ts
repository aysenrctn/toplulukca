import { describe, expect, it } from "vitest";
import { cancelWarning, eventPhase, splitByDate, timeRange } from "./events";

const TODAY = "2026-12-10";

describe("eventPhase", () => {
  it("bugünkü ve sonraki etkinlik açıktır, dünkü sona ermiştir", () => {
    expect(eventPhase({ date: TODAY }, TODAY)).toBe("open");
    expect(eventPhase({ date: "2026-12-11" }, TODAY)).toBe("open");
    expect(eventPhase({ date: "2026-12-09" }, TODAY)).toBe("past");
  });

  it("son kayıt günü o günün sonuna kadar açıktır", () => {
    expect(eventPhase({ date: "2026-12-16", registrationDeadline: TODAY }, TODAY)).toBe("open");
    expect(eventPhase({ date: "2026-12-16", registrationDeadline: "2026-12-09" }, TODAY)).toBe("closed");
  });

  it("iptal, tarihten ve kayıt gününden önce gelir", () => {
    expect(eventPhase({ date: "2026-12-01", registrationDeadline: "2026-11-30", cancelled: true }, TODAY)).toBe("cancelled");
  });

  it("geçmiş etkinlikte kayıt gününe bakılmaz", () => {
    expect(eventPhase({ date: "2026-12-01", registrationDeadline: "2026-11-30" }, TODAY)).toBe("past");
  });
});

describe("cancelWarning", () => {
  it("son kayıt günü geçtiyse yeniden kayıt olunamayacağını, geçmediyse kontenjanı söyler", () => {
    expect(cancelWarning(true)).toMatch(/^Kayıtlar kapandı/);
    expect(cancelWarning(false)).toMatch(/Kontenjan dolarsa/);
  });
});

describe("splitByDate", () => {
  const e = (date: string, start = "10:00") => ({ date, start });

  it("yaklaşanı en yakından, geçmişi en yeniden sıralar", () => {
    const { upcoming, past } = splitByDate(
      [e("2026-12-17"), e("2026-11-26"), e(TODAY, "16:00"), e("2026-12-09"), e(TODAY, "09:00")],
      TODAY,
    );
    expect(upcoming).toEqual([e(TODAY, "09:00"), e(TODAY, "16:00"), e("2026-12-17")]);
    expect(past).toEqual([e("2026-12-09"), e("2026-11-26")]);
  });
});

describe("timeRange", () => {
  it("başka gün biten etkinlikte bitiş günü de yazılır", () => {
    expect(timeRange({ start: "15:30", end: "17:30" })).toBe("15:30-17:30");
    expect(timeRange({ start: "22:00", end: "02:00", endDate: "2026-12-11" })).toBe("22:00-11 Aralık 02:00");
  });
});
