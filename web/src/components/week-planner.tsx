"use client";

import { useState } from "react";
import { EventRow } from "./event-row";
import { cx } from "./ui";
import type { Club, Event } from "@/lib/types";
import { formatDate } from "@/lib/format";

export function WeekPlanner({
  days,
  events,
  clubs,
  today,
}: {
  days: string[];
  events: Event[];
  clubs: Club[];
  today: string;
}) {
  const clubOf = (slug: string) => clubs.find((c) => c.slug === slug)!;
  // Bugün bu haftadaysa bugün, değilse haftanın ilk etkinlikli günü (yoksa pazartesi) seçili başlar.
  const [selected, setSelected] = useState(
    () => (days.includes(today) ? today : (days.find((d) => events.some((e) => e.date === d)) ?? days[0])),
  );
  const byDay = (d: string) => events.filter((e) => e.date === d).sort((a, b) => a.start.localeCompare(b.start));
  const list = byDay(selected);
  const sel = formatDate(selected);

  return (
    <div>
      <div role="group" aria-label="Haftanın günleri" className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((d) => {
          const f = formatDate(d);
          const dayEvents = byDay(d);
          const isSel = d === selected;
          const isToday = d === today;
          const isPast = d < today;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={isSel}
              onClick={() => setSelected(d)}
              className={cx(
                "flex min-w-0 flex-col items-center rounded-2xl border px-0.5 pt-2.5 pb-3 transition-[background-color,border-color,transform] active:scale-[0.97]",
                isSel ? "border-ink bg-ink text-on-accent" : "border-line bg-surface hover:border-ink-2",
                isPast && !isSel && "text-muted",
              )}
            >
              <span className={cx("text-xs font-medium", isSel ? "text-on-accent/80" : "text-muted")}>
                {isToday ? "Bugün" : f.weekdayShort}
              </span>
              <span className="font-display text-2xl leading-tight font-medium tabular-nums">{f.day}</span>
              <span className="sr-only">
                {f.weekday}, {dayEvents.length ? `${dayEvents.length} etkinlik` : "etkinlik yok"}
              </span>
              <span aria-hidden className="mt-1.5 flex h-2 gap-1">
                {dayEvents.slice(0, 3).map((e) => (
                  <span
                    key={e.slug}
                    className={cx(
                      "size-2 rounded-full",
                      e.cancelled ? "bg-line" : isSel ? "bg-pink" : "bg-berry",
                    )}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">
          {sel.day} {sel.month} {sel.weekday}
        </h2>
        <p className="text-sm text-muted">
          {list.length ? `${list.length} etkinlik` : "Etkinlik yok"}
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {list.map((e, i) => (
          <div key={e.slug} className="stagger" style={{ "--i": i } as React.CSSProperties}>
            <EventRow event={e} club={clubOf(e.club)} />
          </div>
        ))}
        {!list.length && (
          <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
            <p className="font-semibold">Bu gün kampüste kulüp etkinliği yok</p>
            <p className="mt-1 text-sm text-muted">Haftanın diğer günlerine bakabilir ya da kulüpleri gezebilirsin.</p>
          </div>
        )}
      </div>
    </div>
  );
}
