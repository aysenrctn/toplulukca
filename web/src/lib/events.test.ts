import { describe, expect, it } from "vitest";
import { cancelWarning, eventPhase, splitByDate } from "./events";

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
    expect(cancelWarning({ date: "2026-12-16", registrationDeadline: "2026-12-09" }, TODAY)).toMatch(/^Kayıtlar kapandı/);
    expect(cancelWarning({ date: "2026-12-16", registrationDeadline: TODAY }, TODAY)).toMatch(/Kontenjan dolarsa/);
    expect(cancelWarning({ date: "2026-12-16" }, TODAY)).toMatch(/Kontenjan dolarsa/);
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
