import { describe, expect, it } from "vitest";
import { cleanProgram, lastAdminBlock, toSlug, validateProgram, type DraftStep } from "./admin";
import type { Admin, Permission } from "./admin-types";

const admin = (id: string, ...permissions: Permission[]): Admin => ({
  id,
  fullName: id,
  grants: permissions.map((permission) => ({ permission, grantedBy: null })),
});

describe("lastAdminBlock", () => {
  it("yönetici olmayana engel yok", () => {
    expect(lastAdminBlock([admin("a", "ADMINS")], "b")).toBeNull();
  });

  it("tek yönetici ayrılamaz", () => {
    expect(lastAdminBlock([admin("a", "ADMINS")], "a")).toBe("LAST_ADMIN_CANNOT_LEAVE");
  });

  it("tek yönetici izinsiz olsa da ayrılamaz", () => {
    expect(lastAdminBlock([admin("a")], "a")).toBe("LAST_ADMIN_CANNOT_LEAVE");
  });

  it("yönetici atama izni yalnızca kendindeyse engellenir", () => {
    const admins = [admin("a", "ADMINS", "EVENTS"), admin("b", "EVENTS")];
    expect(lastAdminBlock(admins, "a")).toBe("LAST_ADMIN_MANAGER");
  });

  it("izin yalnızca başkasındaysa kendisi serbest", () => {
    const admins = [admin("a", "ADMINS"), admin("b", "EVENTS")];
    expect(lastAdminBlock(admins, "b")).toBeNull();
  });

  it("izin kimsede yoksa engel yok", () => {
    const admins = [admin("a", "EVENTS"), admin("b", "MEMBERS")];
    expect(lastAdminBlock(admins, "a")).toBeNull();
  });

  it("izin iki kişideyse ikisi de serbest", () => {
    const admins = [admin("a", "ADMINS"), admin("b", "ADMINS")];
    expect(lastAdminBlock(admins, "a")).toBeNull();
    expect(lastAdminBlock(admins, "b")).toBeNull();
  });
});

const START = "19:00";
let n = 0;
const step = (time: string, text: string): DraftStep => ({ key: `s${++n}`, time, text });

describe("validateProgram", () => {
  it("dolu ve artan adımlar geçer", () => {
    expect(validateProgram([step("19:00", "Açılış"), step("19:30", "Sunum")], START)).toEqual({});
  });

  it("hiç dokunulmamış hazır ilk satır boş sayılır", () => {
    expect(validateProgram([step(START, "")], START)).toEqual({});
  });

  it("saati ve metni boş satır atlanır", () => {
    expect(validateProgram([step("19:00", "Açılış"), step("", "  ")], START)).toEqual({});
  });

  it("eksik saat ve eksik metin satırına hata yazılır", () => {
    const noTime = step("", "Sunum");
    const noText = step("20:00", "");
    const errors = validateProgram([step("19:00", "Açılış"), noTime, noText], START);
    expect(errors[noTime.key]).toEqual({ time: "Saati yaz." });
    expect(errors[noText.key]).toEqual({ text: "Bu adımda ne olacağını yaz." });
  });

  it("eşit ya da geriye giden saat kabul edilmez", () => {
    const same = step("19:00", "Tanışma");
    const back = step("18:30", "Kapanış");
    const errors = validateProgram([step("19:00", "Açılış"), same, back], START);
    expect(errors[same.key]?.time).toBe("Önceki adımdan sonra olmalı.");
    expect(errors[back.key]?.time).toBe("Önceki adımdan sonra olmalı.");
  });

  it("sıra, aradaki boş satır atlanarak bir önceki dolu adıma göre denetlenir", () => {
    const after = step("19:15", "Sunum");
    expect(validateProgram([step("19:00", "Açılış"), step("", ""), after], START)).toEqual({});
  });
});

describe("cleanProgram", () => {
  it("boş satırları atar, metni kırpar, key'i göndermez", () => {
    expect(cleanProgram([step("19:00", "  Açılış "), step("", "")], START)).toEqual([{ time: "19:00", text: "Açılış" }]);
  });

  it("dokunulmamış tek satırdan boş program çıkar", () => {
    expect(cleanProgram([step(START, "")], START)).toEqual([]);
  });
});

describe("toSlug", () => {
  it("Türkçe harfleri çevirir, sondaki topluluk/kulüp sözcüğünü atar", () => {
    expect(toSlug("Robotik Topluluğu")).toBe("robotik");
    expect(toSlug("Satranç Kulübü")).toBe("satranc");
    expect(toSlug("Işık & Gölge Fotoğraf")).toBe("isik-golge-fotograf");
  });
});
