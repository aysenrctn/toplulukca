import { notFound } from "next/navigation";
import { LiveEventPage, SampleEventPage } from "@/components/event-page";
import { PerAccount } from "@/components/per-account";
import { PREVIEW } from "@/config/preview";
import { events, getClub, getEvent } from "@/mocks/data";
import { eventForViewer } from "@/mocks/viewer";

// Next en az bir örnek adres ister; diğer etkinlikler ilk açılışta oluşur.
export function generateStaticParams() {
  return events.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  return { title: (PREVIEW && getEvent(slug)?.title) || "Etkinlik" };
}

export default async function EventPage({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  if (!PREVIEW)
    return (
      <PerAccount>
        <LiveEventPage slug={slug} />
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
