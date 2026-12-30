"use client";

import { useState } from "react";
import { EventRow } from "./event-row";
import { Skeleton, buttonClass, cx } from "./ui";
import type { ListedEvent } from "@/lib/types";
import { formatDate } from "@/lib/format";

/* Haftanın bütün etkinlikleri gün gün; üstteki günlerden birine basınca yalnızca o gün kalır. */
export function WeekPlanner({
  days,
  events,
  today,
}: {
  days: string[];
  events: ListedEvent[];
  today: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const byDay = (d: string) => events.filter((e) => e.date === d).sort((a, b) => a.start.localeCompare(b.start));
  const busy = days.filter((d) => byDay(d).length > 0);
  // İçinde bulunulan haftada geçmiş günler sona iner: önce gidilebilecek etkinlikler.
  const ordered = days.includes(today) ? [...busy.filter((d) => d >= today), ...busy.filter((d) => d < today)] : busy;
  const shown = selected ? [selected] : ordered;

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
              onClick={() => setSelected(isSel ? null : d)}
              className={cx(
                "flex min-w-0 flex-col items-center rounded-2xl border px-0.5 pt-2.5 pb-3 transition-[background-color,border-color,transform] active:scale-[0.97]",
                isSel
                  ? "border-ink bg-ink text-on-accent"
                  : isToday
                    ? "border-berry bg-surface"
                    : "border-line bg-surface hover:border-ink-2",
                isPast && !isSel && "text-muted",
              )}
            >
              <span
                className={cx(
                  "text-xs font-medium",
                  isSel ? "text-on-accent/80" : isToday ? "text-berry" : "text-muted",
                )}
              >
                {/* 360 px'ten dar ekranda "Bugün" kutuya sığmaz: gün adı görünür, ekran okuyucu yine "Bugün" der. */}
                {isToday && <span className="max-[359px]:sr-only">Bugün</span>}
                <span aria-hidden={isToday} className={cx(isToday && "min-[360px]:hidden")}>
                  {f.weekdayShort}
                </span>
              </span>
              <span className="font-display text-2xl leading-tight font-medium tabular-nums">{f.day}</span>
              <span className="sr-only">
                {f.weekday}, {dayEvents.length ? `${dayEvents.length} etkinlik` : "etkinlik yok"}
              </span>
              <span aria-hidden className="mt-1.5 flex h-2 gap-1">
                {dayEvents.slice(0, 3).map((e) => (
                  <span
                    key={e.slug}
                    className={cx("size-2 rounded-full", e.phase === "cancelled" ? "bg-line" : isSel ? "bg-pink" : "bg-berry")}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <button type="button" onClick={() => setSelected(null)} className={cx(buttonClass("outline", "sm"), "mt-4")}>
          Bütün haftayı göster
        </button>
      )}

      {shown.map((d) => {
        const f = formatDate(d);
        const list = byDay(d);
        return (
          <section key={d} className="mt-8">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={cx("text-xl font-semibold", d < today && "text-muted")}>
                {f.day} {f.month} {f.weekday}
                {d === today && ", bugün"}
              </h2>
              <p className="text-sm text-muted">{list.length ? `${list.length} etkinlik` : "Etkinlik yok"}</p>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {list.map((e) => (
                <EventRow key={e.slug} event={e} />
              ))}
              {!list.length && <Empty title="Bu gün kampüste topluluk etkinliği yok" />}
            </div>
          </section>
        );
      })}
      {!shown.length && (
        <div className="mt-8">
          <Empty title="Bu hafta kampüste topluluk etkinliği yok" />
        </div>
      )}
    </div>
  );
}

export function WeekSkeleton() {
  return (
    <div role="status" aria-label="Etkinlikler yükleniyor">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="mt-8 h-7 w-44" />
      <Skeleton className="mt-4 h-28 w-full rounded-2xl" />
      <Skeleton className="mt-3 h-28 w-full rounded-2xl" />
    </div>
  );
}

function Empty({ title }: { title: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">Başka günlere ve haftalara bakabilir ya da toplulukları gezebilirsin.</p>
    </div>
  );
}
