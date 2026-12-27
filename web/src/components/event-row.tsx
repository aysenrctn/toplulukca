import Link from "next/link";
import { ClubMark, EventPill, FEW_LEFT, Icon, Pill, buttonClass, cx } from "./ui";
import type { ListedEvent } from "@/lib/types";
import { duration, placeText } from "@/lib/events";

export function EventRow({ event }: { event: ListedEvent }) {
  const { club, phase, left } = event;
  const cancelled = phase === "cancelled";
  const canRegister = phase === "open" && event.registration === "none" && left !== 0;
  const pill =
    phase === "past" ? (
      <Pill>Sona erdi</Pill>
    ) : phase === "ongoing" ? (
      <Pill tone={event.registration === "registered" ? "ok" : "plain"}>
        {event.registration === "registered" ? "Kayıtlısın, şu an sürüyor" : "Şu an sürüyor"}
      </Pill>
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
        cancelled && "bg-soft",
      )}
    >
      <div className="w-14 shrink-0 pt-0.5 sm:w-16">
        <p className={cx("font-display text-xl font-semibold tabular-nums", cancelled ? "text-muted line-through" : phase === "past" ? "text-muted" : "text-berry")}>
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
            className={cx("transition-colors hover:text-berry", cancelled && "text-muted line-through")}
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center break-words gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="pin" />
            {placeText(event)}
          </span>
          {/* Az yer kaldıysa rozet söyler */}
          {canRegister && left !== undefined && left > FEW_LEFT && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Icon name="users" />
              {left} yer kaldı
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
