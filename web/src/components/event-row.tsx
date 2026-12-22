"use client";

import Link from "next/link";
import { useSession } from "./session";
import { ClubMark, EventPill, Icon, Pill, buttonClass, cx } from "./ui";
import type { Club, Event } from "@/lib/types";
import { eventPhase } from "@/lib/events";
import { spotsLeft } from "@/lib/format";
import { TODAY } from "@/mocks/today";

function duration(e: Event) {
  const [sh, sm] = e.start.split(":").map(Number);
  const [eh, em] = e.end.split(":").map(Number);
  const min = eh * 60 + em - (sh * 60 + sm);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} sa`, m && `${m} dk`].filter(Boolean).join(" ");
}

export function EventRow({ event, club }: { event: Event; club: Club }) {
  const { loggedIn } = useSession();
  // Konum üye olmayana sunucudan hiç gelmez (place yok); ziyaretçi önizlemesinde de gizlenir.
  const placeVisible =
    event.place !== undefined && (!event.membersOnly || (loggedIn && (club.membership === "member" || club.membership === "admin")));
  const left = spotsLeft(event);
  const phase = eventPhase(event, TODAY);
  const past = event.date < TODAY;
  const canRegister = phase === "open" && event.registration === "none" && left !== 0;
  const pill =
    phase === "past" ? (
      <Pill>Sona erdi</Pill>
    ) : phase === "closed" && event.registration === "none" ? (
      <Pill>Kayıt kapandı</Pill>
    ) : (
      <EventPill event={event} />
    );

  const action = canRegister && (
    // Kayıt etkinlik sayfasındaki kartta yapılır; bu düğme yalnızca oraya götürür, adı da öyle.
    <Link href={`/e/${event.slug}`} className={buttonClass("outline", "sm")}>
      İncele
    </Link>
  );

  return (
    <article
      className={cx(
        "group flex gap-4 rounded-2xl border border-line bg-surface p-4 sm:gap-5 sm:p-5",
        event.cancelled && "bg-soft",
      )}
    >
      <div className="w-14 shrink-0 pt-0.5 sm:w-16">
        <p className={cx("font-display text-xl font-semibold tabular-nums", event.cancelled ? "text-muted line-through" : past ? "text-muted" : "text-berry")}>
          {event.start}
        </p>
        <p className="text-sm text-muted">{duration(event)}</p>
      </div>

      <div className="min-w-0 flex-1">
        <Link href={`/k/${club.slug}`} className="flex items-center gap-2 text-sm text-ink-2 hover:underline">
          <ClubMark club={club} size="sm" />
          {club.short}
        </Link>
        <h3 className="mt-2 text-lg leading-snug font-semibold">
          <Link
            href={`/e/${event.slug}`}
            className={cx("transition-colors hover:text-berry", event.cancelled && "text-muted line-through")}
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="pin" />
            {placeVisible ? event.place : "Konum üyelere açık"}
          </span>
          {event.capacity && !event.cancelled && (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="users" />
              <span className="tabular-nums">
                {event.registered}/{event.capacity}
              </span>
              <span className="sr-only"> kişi kayıtlı</span>
            </span>
          )}
        </p>

        <div className="mt-3 flex items-center justify-between gap-3 sm:hidden">
          {pill}
          {action}
        </div>
      </div>

      <div className="hidden shrink-0 flex-col items-end justify-between gap-3 sm:flex">
        {pill}
        {action}
      </div>
    </article>
  );
}
