import { describe, expect, it } from "vitest";
import { buildIcs } from "./ics";
import type { Event } from "./types";

const base: Event = {
  id: "ev-17",
  slug: "robot-kol-atolyesi",
  title: "Robot kol atölyesi",
  club: "robotik",
  date: "2026-12-16",
  start: "19:00",
  end: "21:30",
  place: "Mühendislik Fakültesi, Lab 2",
  registered: 14,
  description: ["Servo motorlarla küçük bir kol kuracağız."],
  registration: "none",
};

const lines = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");
const field = (ics: string, name: string) => lines(ics).find((l) => l.startsWith(`${name}:`));

describe("buildIcs", () => {
  it("İstanbul saatini UTC'ye çevirir (UTC+3)", () => {
    const ics = buildIcs(base, "Robotik");
    expect(field(ics, "DTSTART")).toBe("DTSTART:20261216T160000Z");
    expect(field(ics, "DTEND")).toBe("DTEND:20261216T183000Z");
  });

  it("03:00'ten önceki saat UTC'de bir önceki güne düşer", () => {
    const ics = buildIcs({ ...base, start: "01:30", end: "02:00" }, "Robotik");
    expect(field(ics, "DTSTART")).toBe("DTSTART:20261215T223000Z");
  });

  it("satırlar CRLF ile biter", () => {
    const ics = buildIcs(base, "Robotik");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
  });

  it("kimlik slug'dan değil etkinlik kimliğinden gelir", () => {
    expect(field(buildIcs(base, "Robotik"), "UID")).toBe("UID:ev-17@toplulukca");
  });

  it("virgül, noktalı virgül, ters bölü ve satır sonunu kaçışlar", () => {
    const ics = buildIcs({ ...base, place: "A Blok; Kat 2, Salon\\1" }, "Robotik");
    expect(field(ics, "LOCATION")).toBe("LOCATION:A Blok\\; Kat 2\\, Salon\\\\1");
    expect(field(ics, "DESCRIPTION")).toContain("Robotik\\nServo motorlarla");
  });

  it("üyelere özel etkinlikte yer yazılmaz", () => {
    const ics = buildIcs({ ...base, membersOnly: true }, "Robotik");
    expect(field(ics, "LOCATION")).toBeUndefined();
  });

  it("iptal edilen etkinlik iptal olarak işaretlenir", () => {
    expect(field(buildIcs(base, "Robotik"), "STATUS")).toBeUndefined();
    expect(field(buildIcs({ ...base, cancelled: true }, "Robotik"), "STATUS")).toBe("STATUS:CANCELLED");
  });

  it("uzun satırı 75 baytta katlar, Türkçe harfi bölmez", () => {
    const title = "Çağdaş Türk şiiri üzerine söyleşi ve imza günü: Işığın ve gölgenin öyküsü, öğrencilerle buluşma";
    const ics = buildIcs({ ...base, title }, "Edebiyat");
    const enc = new TextEncoder();
    for (const line of ics.split("\r\n")) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.split("\r\n").some((l) => l.startsWith(" "))).toBe(true);
    expect(field(ics, "SUMMARY")).toBe(`SUMMARY:${title.replace(/,/g, "\\,")}`);
  });
});
