import type { Admin, PanelEvent, Permission, ProgramStep } from "./admin-types";
import { formatDate } from "./format";

export const PERMISSIONS: { key: Permission; label: string; does: string }[] = [
  { key: "MEMBERS", label: "Üyeler", does: "Başvuruları karara bağlar, üye listesini görür" },
  { key: "EVENTS", label: "Etkinlikler", does: "Etkinlik açar, kayıtları görür, yoklama alır" },
  { key: "ANNOUNCEMENTS", label: "Duyurular", does: "Duyuru yazar ve yayından kaldırır" },
  { key: "COMMUNITY", label: "Topluluk sayfası", does: "Sayfa bilgilerini ve başvuru sorularını değiştirir" },
  { key: "ADMINS", label: "Yöneticiler", does: "Yönetici yapar, izin verir, üye listesini görür" },
];

/** Üye listesi: yönetici ekleyen de üyeyi bu listeden seçer (plan 3.4) */
export const MEMBER_LIST: Permission[] = ["MEMBERS", "ADMINS"];

/*
  Son yönetici kuralı (plan 3.4). Backend reddeder; arayüz düğmeye basılmadan nedenini ve ne yapılacağını söyler.
  - LAST_ADMIN_CANNOT_LEAVE: topluluğun tek yöneticisi ayrılamaz, yöneticilikten çıkamaz.
  - LAST_ADMIN_MANAGER: yönetici atama (ADMINS) izni yalnızca bu kişideyse bu izni bırakamaz,
    yöneticilikten çıkamaz, topluluktan ayrılamaz.
*/
export type LastAdminBlock = "LAST_ADMIN_CANNOT_LEAVE" | "LAST_ADMIN_MANAGER";

export function lastAdminBlock(admins: Admin[], me: string): LastAdminBlock | null {
  if (!admins.some((a) => a.id === me)) return null;
  if (admins.length === 1) return "LAST_ADMIN_CANNOT_LEAVE";
  const managers = admins.filter((a) => a.grants.some((g) => g.permission === "ADMINS"));
  return managers.length === 1 && managers[0].id === me ? "LAST_ADMIN_MANAGER" : null;
}

/*
  API bağlanınca bu iki kod gelirse metin koddan değil, taze yönetici listesiyle lastAdminBlock()'tan seçilir:
  backend tek yöneticinin yöneticilikten çıkmasında ve ADMINS iznini bırakmasında da LAST_ADMIN_MANAGER döner,
  LAST_ADMIN_CANNOT_LEAVE yalnızca topluluktan ayrılırken gelir.
*/
// leave: topluluktan ayrılma, stepDown: yöneticilikten çıkma, keep: yönetici atama iznini bırakma
export const LAST_ADMIN_TEXT: Record<LastAdminBlock, { leave: string; stepDown: string; keep: string }> = {
  LAST_ADMIN_CANNOT_LEAVE: {
    leave: "Bu topluluğun tek yöneticisisin. Ayrılmadan önce başka bir üyeyi yönetici yap.",
    stepDown: "Bu topluluğun tek yöneticisisin. Yöneticilikten çıkmadan önce başka bir üyeyi yönetici yap.",
    keep: "Bu topluluğun tek yöneticisisin. Bu izni bırakmadan önce başka bir üyeyi yönetici yap ve bu izni ona da ver.",
  },
  LAST_ADMIN_MANAGER: {
    leave: "Yönetici atama izni yalnızca sende. Ayrılmadan önce bu izni başka bir yöneticiye ver.",
    stepDown: "Yönetici atama izni yalnızca sende. Yöneticilikten çıkmadan önce bu izni başka bir yöneticiye ver.",
    keep: "Yönetici atama izni yalnızca sende. Bırakmadan önce bu izni başka bir yöneticiye ver.",
  },
};

export const MAX_QUESTIONS = 5;
export const QUESTION_MAX_LENGTH = 200;
export const SHORT_DESCRIPTION_MAX_LENGTH = 160;

export const shortDate = (iso: string) => {
  const d = formatDate(iso);
  return `${d.day} ${d.month}`;
};

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Adres: küçük harf, Türkçe karaktersiz, kısa çizgili */
export const toSlug = (name: string) =>
  name
    .toLocaleLowerCase("tr")
    .replace(/[ışğüöçâîû]/g, (c) => ({ ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" })[c]!)
    .replace(/ (toplulugu|kulubu)$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/* Formdaki program satırı: `key` yalnızca satırı silerken doğru kutunun gitmesi içindir, kaydedilmez */
export type DraftStep = ProgramStep & { key: string };
export type EventDraft = Omit<PanelEvent, "id" | "status" | "registered" | "phase" | "cancelReason" | "program" | "endDate"> & {
  endDate: string;
  program: DraftStep[];
};

// #28 kararı (18 Aralık): bring ≤ 200, program ≤ 20 adım, adım ≤ 120, saatler artan sırada
export const BRING_MAX_LENGTH = 200;
export const PROGRAM_MAX_STEPS = 20;
export const STEP_MAX_LENGTH = 120;

/*
  Boş satır: metni boş ve saati de boş. "Adım ekle"ye basıp vazgeçilen hazır satır da boş sayılır:
  tek satırsa ve saati etkinliğin başlangıcıysa (ilk adım o saatle hazır gelir).
*/
const isBlankStep = (s: DraftStep, steps: DraftStep[], start: string) =>
  !s.text.trim() && (!s.time || (steps.length === 1 && s.time === start));

/* Boş satır kaydedilmez */
const dropBlankSteps = (steps: DraftStep[], start: string) => steps.filter((s) => !isBlankStep(s, steps, start));

/* Backend'e giden biçim */
export const cleanProgram = (steps: DraftStep[], start: string): ProgramStep[] =>
  dropBlankSteps(steps, start).map((s) => ({ time: s.time, text: s.text.trim() }));

/* Satır başına hata; boş satırlar atlanır, sıra boş olmayan bir önceki adıma göre denetlenir */
export function validateProgram(steps: DraftStep[], start: string) {
  const errors: Record<string, { time?: string; text?: string }> = {};
  let previous = "";
  for (const s of steps) {
    const text = s.text.trim();
    if (isBlankStep(s, steps, start)) continue;
    const e: { time?: string; text?: string } = {};
    if (!s.time) e.time = "Saati yaz.";
    else if (previous && s.time <= previous) e.time = "Önceki adımdan sonra olmalı.";
    if (!text) e.text = "Bu adımda ne olacağını yaz.";
    if (e.time || e.text) errors[s.key] = e;
    if (s.time) previous = s.time;
  }
  return errors;
}

/* Boş satırlar ve baştaki, sondaki boşluklar sayılmadan iki form aynı mı? */
const essence = ({ program, ...rest }: EventDraft) =>
  JSON.stringify([
    cleanProgram(program, rest.start),
    ...Object.entries(rest)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => (typeof v === "string" ? v.trim() : v)),
  ]);
export const sameEvent = (a: EventDraft, b: EventDraft) => essence(a) === essence(b);

export type Now = { date: string; time: string };

/* Backend'in kuralları (plan 7.7); sunucu da aynısını kendi saatiyle denetler. `now` Türkiye saatidir. */
export function validateEvent(e: EventDraft, registered: number, now: Now, publishing: boolean) {
  const errors: Partial<Record<keyof EventDraft, string>> = {};
  if (!e.title.trim()) errors.title = "Etkinliğin adını yaz.";
  if (!e.description.trim()) errors.description = "Etkinliği bir iki cümleyle anlat.";
  if (!e.date) errors.date = "Tarih seç.";
  else if (e.date < now.date) errors.date = "Geçmiş bir tarih seçilemez.";
  if (!e.start) errors.start = "Başlangıç saatini yaz.";
  else if (e.date === now.date && e.start <= now.time) errors.start = "Bu saat geçti.";
  const endDate = e.endDate || e.date;
  if (endDate < e.date) errors.endDate = "Bitiş, başlangıçtan önce olamaz.";
  if (!e.end) errors.end = "Bitiş saatini yaz.";
  else if (e.start && endDate === e.date && e.end <= e.start)
    errors.end = "Bitiş, başlangıçtan sonra olmalı. Ertesi gün bitiyorsa bitiş tarihini değiştir.";
  if (!e.location.trim()) errors.location = e.locationType === "ONLINE" ? "Katılım bağlantısını yaz." : "Yeri yaz.";
  else if (e.locationType === "ONLINE" && !/^https:\/\/\S+$/.test(e.location.trim()))
    errors.location = "Bağlantı https:// ile başlamalı.";
  if (e.capacity !== null && (!Number.isInteger(e.capacity) || e.capacity < 1)) errors.capacity = "Kontenjanı rakamla yaz ya da boş bırak.";
  else if (e.capacity !== null && e.capacity < registered)
    errors.capacity = `${registered} kişi kayıtlı; kontenjan bunun altına inemez.`;
  if (e.registrationDeadline && e.date && e.registrationDeadline > e.date)
    errors.registrationDeadline = "Son kayıt günü etkinlikten sonra olamaz.";
  // Yayındaki etkinliğin kaydı kapanmış olabilir; kaydı baştan kapalı etkinlik yayımlanamaz.
  else if (publishing && e.registrationDeadline && e.registrationDeadline < now.date)
    errors.registrationDeadline = "Bu gün geçti. Yayımlamadan önce düzelt ya da boş bırak.";
  return errors;
}
