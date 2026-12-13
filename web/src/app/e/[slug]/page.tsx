import { notFound } from "next/navigation";
import { EventView } from "@/components/event-view";
import { events, getClub, getEvent } from "@/mocks/data";
import { eventForViewer } from "@/mocks/viewer";

export function generateStaticParams() {
  return events.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  return { title: getEvent(slug)?.title ?? "Etkinlik" };
}

export default async function EventPage({ params }: PageProps<"/e/[slug]">) {
  const { slug } = await params;
  const event = getEvent(slug);
  if (!event) notFound();
  return <EventView event={eventForViewer(event)} club={getClub(event.club)!} />;
}
