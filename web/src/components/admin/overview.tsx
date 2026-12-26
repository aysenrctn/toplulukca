"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MEMBER_LIST, shortDate } from "@/lib/admin";
import type { AdminEvent, Application, Permission } from "@/lib/admin-types";
import { dayOf, formatDate, timeOf } from "@/lib/format";
import { applicationsPath, loadApplications } from "@/lib/manage";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";
import { cx, type IconName } from "../ui";
import { registeredText } from "./events";
import { useCommunity, useOverview, usePanel, useSlug } from "./store";
import { Avatar, LoadFailed, PageHead, Panel, Ring, Skeletons, Split, Table, Tile, btn, rowLink, td } from "./ui";

/*
  Tasarım incelemesinin özeti (örnek veri): üstte üç kutu, hızlı erişim, yaklaşan etkinlikler; sağda bekleyenler ve bugün.
  İzni olmayan yöneticiye o kısım hiç gösterilmez.
*/
export function Overview() {
  const { community, base, can } = useCommunity();
  const pending = community.applications
    .filter((a) => a.status === "PENDING")
    .sort((a, b) => a.appliedAt.localeCompare(b.appliedAt));
  const upcoming = community.events
    .filter((e) => e.date >= TODAY && e.status !== "CANCELLED")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  const next = upcoming.find((e) => e.status === "PUBLISHED");
  const today = upcoming.find((e) => e.status === "PUBLISHED" && e.date === TODAY);
  const lastNews = community.announcements
    .filter((a) => a.status === "PUBLISHED")
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0];

  const shortcuts: { href: string; label: string; icon: IconName; needs: Permission[] }[] = [
    { href: `${base}/etkinlikler/yeni`, label: "Yeni etkinlik", icon: "calendar", needs: ["EVENTS"] },
    { href: `${base}/duyurular/yeni`, label: "Yeni duyuru", icon: "megaphone", needs: ["ANNOUNCEMENTS"] },
    { href: `${base}/belgeler`, label: "Liste indir", icon: "download", needs: ["MEMBERS", "EVENTS"] },
    { href: `${base}/sayfa`, label: "Sayfayı düzenle", icon: "page", needs: ["COMMUNITY"] },
  ];
  const shown = shortcuts.filter((s) => s.needs.some(can));

  const side = (
    <>
      {can("EVENTS") && today && <Today event={today} base={base} />}
      {can("MEMBERS") && pending.length > 0 && (
        <PendingPanel list={pending.slice(0, 4)} base={base} />
      )}
      {can("ANNOUNCEMENTS") && lastNews && (
        <Panel title="Son duyuru">
          <Link href={`${base}/duyurular/${lastNews.id}`} className={rowLink}>
            {lastNews.title}
          </Link>
          <p className="mt-1.5 line-clamp-3 text-sm text-ink-2">{lastNews.content}</p>
          <p className="mt-2 text-sm text-muted">{shortDate(lastNews.publishedAt)}</p>
        </Panel>
      )}
    </>
  );

  return (
    <>
      <PageHead title="Özet" />
      <Split side={side}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
          {(can("MEMBERS") || can("EVENTS")) && (
            <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {can("MEMBERS") && (
                <>
                  <Card
                    href={`${base}/basvurular`}
                    icon="inbox"
                    label="Bekleyen başvuru"
                    value={String(pending.length)}
                    note={pending.length ? `En eskisi ${shortDate(pending[0].appliedAt)}` : "Hepsi cevaplandı"}
                    main={pending.length > 0}
                  />
                  <Card
                    href={`${base}/uyeler`}
                    icon="users"
                    label="Üye"
                    value={String(community.members.length)}
                    note={`${community.admins.length} yönetici`}
                  />
                </>
              )}
              {can("EVENTS") && next && (
                <Card
                  href={`${base}/etkinlikler/${next.id}`}
                  icon="calendar"
                  label="Sıradaki etkinlik"
                  value={next.title}
                  small
                  note={`${shortDate(next.date)} ${next.start}, ${registeredText(next)} kayıtlı`}
                  aside={next.capacity ? <Ring part={next.registrations.length} whole={next.capacity} /> : undefined}
                  wide={can("MEMBERS")}
                />
              )}
            </ul>
          )}

          {shown.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold tracking-normal">Hızlı erişim</h2>
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {shown.map((s) => (
                  <li key={s.href}>
                    <Link
                      href={s.href}
                      className="flex h-full flex-col items-start gap-3 rounded-2xl bg-surface p-4 font-medium transition-colors hover:bg-soft"
                    >
                      <Tile icon={s.icon} />
                      {s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {can("EVENTS") && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold tracking-normal">Yaklaşan etkinlikler</h2>
                <Link
                  href={`${base}/etkinlikler`}
                  className="text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
                >
                  Hepsi
                </Link>
              </div>
              {upcoming.length ? (
                <Table label="Yaklaşan etkinlikler" head={["Etkinlik", "Tarih", "Kayıtlı"]}>
                  {upcoming.map((e) => (
                    <tr key={e.id}>
                      <td className={cx(td, "min-w-56")}>
                        <Link href={`${base}/etkinlikler/${e.id}`} className={rowLink}>
                          {e.title}
                        </Link>
                        {e.status === "DRAFT" && <span className="text-muted"> (taslak)</span>}
                      </td>
                      <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                        {shortDate(e.date)} {e.start}
                      </td>
                      <td className={cx(td, "whitespace-nowrap tabular-nums")}>{registeredText(e)}</td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <p className="rounded-2xl bg-surface p-6 text-ink-2">Yaklaşan etkinlik yok.</p>
              )}
            </section>
          )}
          {!shown.length && !can("MEMBERS") && <p className="text-ink-2">Menüden iznin olan bölümlere geçebilirsin.</p>}
        </div>
      </Split>
    </>
  );
}

/*
  Gerçek panelin özeti. Yanıtta yalnızca izin olan bölümler dolu gelir.
  Etkinliklerin sayfası bağlanana kadar (KAN-37) satırlar bağlantı değildir.
*/
export function LiveOverview() {
  const { base, can } = usePanel();
  const slug = useSlug();
  const { data, error, retry } = useOverview();
  const pending = useLoad(can("MEMBERS") ? applicationsPath(slug, "PENDING", 4) : null, loadApplications).data;
  const waiting = data?.applications;
  const seesMembers = MEMBER_LIST.some(can);
  return (
    <>
      <PageHead title="Özet" />
      {error ? (
        <LoadFailed error={error} onRetry={retry} />
      ) : !data ? (
        <Skeletons label="Özet yükleniyor" />
      ) : (
        <Split side={!!pending?.items.length && <PendingPanel list={pending.items} base={base} />}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
            {(waiting || seesMembers) && (
              <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {waiting && (
                  <Card
                    href={`${base}/basvurular`}
                    icon="inbox"
                    label="Bekleyen başvuru"
                    value={String(waiting.pendingCount)}
                    note={
                      waiting.oldestPendingAppliedAt
                        ? `En eskisi ${shortDate(dayOf(waiting.oldestPendingAppliedAt))}`
                        : "Bekleyen yok"
                    }
                    main={waiting.pendingCount > 0}
                  />
                )}
                {seesMembers && (
                  <Card href={`${base}/uyeler`} icon="users" label="Üye" value={String(data.memberCount)} note="Yöneticiler dahil" />
                )}
              </ul>
            )}
            {data.upcomingEvents && (
              <section>
                <h2 className="mb-3 text-lg font-semibold tracking-normal">Yaklaşan etkinlikler</h2>
                {data.upcomingEvents.length ? (
                  <Table label="Yaklaşan etkinlikler" head={["Etkinlik", "Tarih"]}>
                    {data.upcomingEvents.map((e) => (
                      <tr key={e.slug}>
                        <td className={cx(td, "min-w-56 font-medium")}>
                          {e.title}
                          {e.status === "DRAFT" && <span className="font-normal text-muted"> (taslak)</span>}
                        </td>
                        <td className={cx(td, "whitespace-nowrap tabular-nums")}>
                          {shortDate(dayOf(e.startsAt))} {timeOf(e.startsAt)}
                        </td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <p className="rounded-2xl bg-surface p-6 text-ink-2">Yaklaşan etkinlik yok.</p>
                )}
              </section>
            )}
            {!waiting && !seesMembers && !data.upcomingEvents && (
              <p className="text-ink-2">Menüden iznin olan bölümlere geçebilirsin.</p>
            )}
          </div>
        </Split>
      )}
    </>
  );
}

function PendingPanel({ list, base }: { list: Application[]; base: string }) {
  return (
    <Panel
      title="Bekleyen başvurular"
      action={
        <Link
          href={`${base}/basvurular`}
          className="text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          Hepsi
        </Link>
      }
    >
      <ul className="divide-y divide-line-2">
        {list.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
            <Avatar name={a.fullName} />
            <span className="min-w-0 flex-1 truncate font-medium">{a.fullName}</span>
            <span className="text-sm text-muted">{shortDate(a.appliedAt)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Today({ event, base }: { event: AdminEvent; base: string }) {
  return (
    <Panel title="Bugün">
      <p className="font-medium">{event.title}</p>
      <p className="mt-1 text-sm text-ink-2">
        {formatDate(event.date).weekday} {event.start}-{event.end}, {event.location}
      </p>
      <Link href={`${base}/etkinlikler/${event.id}/kayitlar`} className={cx(btn(), "mt-4 w-full")}>
        Yoklama al
      </Link>
    </Panel>
  );
}

/* Üst kutular: hepsi ilgili bölüme götürür. `main` olan, ilgilenilmesi gereken iştir. */
function Card({
  href,
  icon,
  label,
  value,
  note,
  main,
  small,
  wide,
  aside,
}: {
  href: string;
  icon: IconName;
  label: string;
  value: string;
  note: string;
  main?: boolean;
  small?: boolean;
  wide?: boolean;
  aside?: ReactNode;
}) {
  return (
    <li className={cx(wide && "sm:max-2xl:col-span-2")}>
      <Link
        href={href}
        className={cx(
          "flex h-full items-center gap-4 rounded-2xl p-5 transition-colors",
          main ? "bg-berry text-on-accent hover:bg-berry-dark" : "bg-surface hover:bg-soft",
        )}
      >
        <Tile icon={icon} on={main} />
        <span className="min-w-0 flex-1">
          <span className={cx("block text-sm", !main && "text-ink-2")}>{label}</span>
          <span
            className={cx(
              "block font-semibold",
              small ? "text-lg leading-snug" : "text-3xl leading-tight tabular-nums",
            )}
          >
            {value}
          </span>
          <span className={cx("mt-0.5 block text-sm", !main && "text-muted")}>{note}</span>
        </span>
        {aside}
      </Link>
    </li>
  );
}
