import type { AdminEvent, Permission, ProgramStep } from "./admin-types";
import { formatDate } from "./format";

export const PERMISSIONS: { key: Permission; label: string; does: string }[] = [
  { key: "MEMBERS", label: "Üyeler", does: "Başvuruları karara bağlar, üye listesini görür" },
  { key: "EVENTS", label: "Etkinlikler", does: "Etkinlik açar, kayıtları görür, yoklama alır" },
  { key: "ANNOUNCEMENTS", label: "Duyurular", does: "Duyuru yazar ve yayından kaldırır" },
  { key: "COMMUNITY", label: "Topluluk sayfası", does: "Sayfa bilgilerini ve başvuru sorularını değiştirir" },
  { key: "ADMINS", label: "Yöneticiler", does: "Yönetici yapar, izin verir" },
];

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
export type EventDraft = Omit<AdminEvent, "id" | "status" | "registrations" | "cancelReason" | "program"> & {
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

/* Boş satır kaydedilmez; formda da kaldırılır */
export const dropBlankSteps = (steps: DraftStep[], start: string) => steps.filter((s) => !isBlankStep(s, steps, start));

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

/* Backend'in kuralları (plan 7.7); sunucu da aynısını denetler. `today` örnek verinin bugünüdür. */
export function validateEvent(e: EventDraft, registered: number, today: string) {
  const errors: Partial<Record<keyof EventDraft, string>> = {};
  if (!e.title.trim()) errors.title = "Etkinliğin adını yaz.";
  if (!e.description.trim()) errors.description = "Etkinliği bir iki cümleyle anlat.";
  if (!e.date) errors.date = "Tarih seç.";
  // Bugünse başlangıç saatinin geçip geçmediğine sunucu kendi saatiyle bakar.
  else if (e.date < today) errors.date = "Geçmiş bir tarih seçilemez.";
  if (!e.start) errors.start = "Başlangıç saatini yaz.";
  if (!e.end) errors.end = "Bitiş saatini yaz.";
  else if (e.start && e.end <= e.start) errors.end = "Bitiş, başlangıçtan sonra olmalı.";
  if (!e.location.trim()) errors.location = e.locationType === "ONLINE" ? "Katılım bağlantısını yaz." : "Yeri yaz.";
  else if (e.locationType === "ONLINE" && !/^https?:\/\/\S+$/.test(e.location.trim()))
    errors.location = "Bağlantı https:// ile başlamalı.";
  if (e.capacity !== null && (!Number.isInteger(e.capacity) || e.capacity < 1)) errors.capacity = "Kontenjanı rakamla yaz ya da boş bırak.";
  else if (e.capacity !== null && e.capacity < registered)
    errors.capacity = `${registered} kişi kayıtlı; kontenjan bunun altına inemez.`;
  if (e.registrationDeadline && e.date && e.registrationDeadline > e.date)
    errors.registrationDeadline = "Son kayıt günü etkinlikten sonra olamaz.";
  return errors;
}
