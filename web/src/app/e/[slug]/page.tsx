import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveEventPage, SampleEventPage } from "@/components/event-page";
import { PerAccount } from "@/components/per-account";
import { RequestTimeInfo } from "@/components/request-time";
import { PREVIEW } from "@/config/preview";
import { loadEventInfo } from "@/lib/page-info";
import { events, getClub, getEvent } from "@/mocks/data";
import { eventForViewer } from "@/mocks/viewer";

// Next en az bir örnek adres ister; diğer etkinlikler ilk açılışta oluşur.
export function generateStaticParams() {
  return events.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/e/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (PREVIEW) return { title: getEvent(slug)?.title || "Etkinlik" };
  // Derlemede değil istek anında okunur: bağlantı paylaşıldığında ad ve tarih güncel olur.
  await connection();
  return loadEventInfo(slug);
}

export default async function EventPage({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  if (!PREVIEW)
    return (
      <PerAccount>
        <LiveEventPage slug={slug} />
        <RequestTimeInfo />
      </PerAccount>
    );

  const event = getEvent(slug);
  if (!event) notFound();
  const { name, short, initials, tint, membership, slug: clubSlug } = getClub(event.club)!;
  return (
    <SampleEventPage
      event={eventForViewer(event)}
      club={{ slug: clubSlug, name, short, initials, tint }}
      isMember={membership === "member" || membership === "admin"}
    />
  );
}
