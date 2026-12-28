import type { Metadata } from "next";
import type { CommunityResponse } from "./communities";
import type { EventResponse } from "./event-api";
import { dayOf, formatDate, timeOf } from "./format";

/*
  Paylaşılan bağlantının başlığı ve açıklaması (sayfa başlığı ve Open Graph).
  Yalnızca sunucuda, generateMetadata içinden çağrılır; tarayıcıdaki istekler api.ts'ten geçer.
*/

/** Sayfa kendi openGraph'ını verince kökteki bütünüyle değişir; ortak alanlar buradan eklenir. */
export const openGraphBase = { type: "website", locale: "tr_TR", siteName: "Toplulukça" } as const;

const DESCRIPTION_MAX_LENGTH = 200;
const TIMEOUT_MS = 3000;

/** Tek satıra indirir, uzunsa kelime sınırında keser */
export function shorten(text: string, max = DESCRIPTION_MAX_LENGTH): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  // Boşluksuz uzun metinde kelime sınırı yoktur; yarım kalan emoji bırakılmaz.
  return `${(cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut).replace(/[\uD800-\uDBFF]$|[\s,;:.]+$/, "")}…`;
}

const pageInfo = (title: string, text: string): Metadata => {
  const description = shorten(text);
  return { title, description, openGraph: { ...openGraphBase, title, description } };
};

export function eventInfo(e: EventResponse): Metadata {
  // Yanıt ziyaretçiye göredir, üyelere özel yeri zaten taşımaz; önizleme herkese gittiği için burada da yazılmaz.
  const place = e.locationType === "ONLINE" ? "Çevrim içi" : e.registrationRule === "OPEN" ? e.locationText : null;
  const facts = [`${formatDate(dayOf(e.startsAt)).long}, ${timeOf(e.startsAt)}`, place, e.community.name].filter(Boolean);
  return pageInfo(e.title, `${e.status === "CANCELLED" ? "İptal edildi. " : ""}${facts.join(" · ")}. ${e.description}`);
}

export const communityInfo = (c: CommunityResponse): Metadata => pageInfo(c.name, c.shortDescription);

/** Ziyaretçi olarak okur: kişinin cookie'si gönderilmez. Okunamazsa null; sayfa genel başlıkla açılır. */
async function readAsVisitor<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${process.env.API_ORIGIN}/api/v1${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function loadEventInfo(slug: string): Promise<Metadata> {
  const event = await readAsVisitor<EventResponse>(`/events/${encodeURIComponent(slug)}`);
  return event ? eventInfo(event) : { title: "Etkinlik" };
}

export async function loadCommunityInfo(slug: string): Promise<Metadata> {
  const community = await readAsVisitor<CommunityResponse>(`/communities/${encodeURIComponent(slug)}`);
  return community ? communityInfo(community) : { title: "Topluluk" };
}
