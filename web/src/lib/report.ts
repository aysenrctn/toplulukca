import { institution } from "@/config/institution";

/*
  "Bildir" bağlantısı (KAN-60). Pilotta form yok: iletişim adresine hazır bir e-posta taslağı açar.
  Gelen bildirimin nasıl ele alınacağı docs/kullanim-kosullari.md dosyasındadır.
*/

export type Reported = {
  kind: "Topluluk" | "Etkinlik" | "Duyuru";
  title: string;
  /** Sayfanın yolu. Duyurunun kendi sayfası yoktur, topluluğunki verilir. */
  path: string;
};

export function reportUrl({ kind, title, path }: Reported, origin: string): string {
  const body = ["Merhaba,", "", "Şu içeriği bildirmek istiyorum:", `${kind}: ${title}`, origin + path, "", "Nedeni: ", ""];
  const subject = `Bildirim: ${title}`;
  return `mailto:${institution.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.join("\r\n"))}`;
}
