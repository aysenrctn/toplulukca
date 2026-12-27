"use client";

import { useState, type ReactNode } from "react";
import { toSlug } from "@/lib/admin";
import type { Application, EventRegistration, Member, PanelEvent } from "@/lib/admin-types";
import { applicationRows } from "@/lib/applications";
import { downloadCsv } from "@/lib/csv";
import { dayOf, fullDate } from "@/lib/format";
import { loadAllApplications, loadAllMembers } from "@/lib/manage";
import { eventPath, loadEvents, loadRegistrations } from "@/lib/manage-events";
import { useLoad } from "@/lib/use-load";
import { TODAY } from "@/mocks/today";
import { Icon, cx, type IconName } from "../ui";
import { ActionError, useAction } from "../use-action";
import { samplePanelEvent, useCommunity, usePanel } from "./store";
import { LoadFailed, PageHead, Panel, Skeletons, Split, Tile, btn } from "./ui";

/* Dosyalar tarayıcıda oluşturulur; sunucunun CSV ucu P1 (plan 7.8). */
export function downloadMembers(slug: string, members: Member[], today: string) {
  downloadCsv(`${slug}-uyeler-${today}`, [
    ["Ad", "Rol", "Katılma tarihi"],
    ...[...members]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"))
      .map((m) => [m.fullName, m.role === "ADMIN" ? "Yönetici" : "Üye", fullDate(m.joinedAt)]),
  ]);
}

function downloadApplications(slug: string, applications: Application[], today: string) {
  downloadCsv(`${slug}-basvurular-${today}`, applicationRows(applications));
}

export function downloadRegistrations(
  slug: string,
  e: Pick<PanelEvent, "title" | "date">,
  registrations: EventRegistration[],
) {
  downloadCsv(`${slug}-${toSlug(e.title)}-${e.date}`, [
    ["Ad", "Katılım"],
    ...[...registrations]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"))
      .map((r) => [r.fullName, r.attended === null ? "İşaretlenmedi" : r.attended ? "Geldi" : "Gelmedi"]),
  ]);
}

/* Gerçek panel: liste, "İndir"e basınca sunucudan baştan sona okunur. */
export function LiveDocuments() {
  const { community, can } = usePanel();
  const { slug } = community;
  const today = dayOf(new Date());
  return (
    <DocumentsPage>
      {can("MEMBERS") && (
        <Panel title="Topluluk listeleri">
          <ul className="divide-y divide-line-2">
            <Row
              icon="users"
              name="Üye listesi"
              detail="Ad, rol, katılma tarihi"
              onDownload={async () => downloadMembers(slug, await loadAllMembers(slug), today)}
            />
            <Row
              icon="inbox"
              name="Başvurular"
              detail="Ad, tarih, karar"
              onDownload={async () => downloadApplications(slug, await loadAllApplications(slug), today)}
            />
          </ul>
        </Panel>
      )}
      {can("EVENTS") && <LiveEventLists slug={slug} />}
    </DocumentsPage>
  );
}

function LiveEventLists({ slug }: { slug: string }) {
  const { data, error, retry } = useLoad(slug, loadEvents);
  return (
    <EventLists
      events={data}
      failed={error ? <LoadFailed error={error} onRetry={retry} /> : undefined}
      onDownload={async (e) => downloadRegistrations(slug, e, await loadRegistrations(eventPath(slug, e.id)))}
    />
  );
}

function EventLists({
  events,
  failed,
  onDownload,
}: {
  /** Okunana kadar boş */
  events?: PanelEvent[];
  failed?: ReactNode;
  onDownload: (e: PanelEvent) => Promise<void>;
}) {
  const list = events?.filter((e) => e.registered > 0).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Panel title="Etkinlik katılım listeleri">
      {failed ??
        (!list ? (
          <Skeletons label="Etkinlikler yükleniyor" />
        ) : list.length ? (
          <ul className="divide-y divide-line-2">
            {list.map((e) => (
              <Row
                key={e.id}
                icon="calendar"
                name={e.title}
                detail={`${fullDate(e.date)}, ${e.registered} kayıtlı${e.status === "CANCELLED" ? ", iptal edildi" : ""}`}
                onDownload={() => onDownload(e)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-ink-2">Kaydı olan etkinlik yok.</p>
        ))}
    </Panel>
  );
}

function DocumentsPage({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHead title="Belgeler" />
      <Split
        side={
          <Panel title="Dosyalar hakkında">
            <p className="text-ink-2">
              Listeler CSV olarak iner; Excel ve Google E-Tablolar açar. Her dosya indirdiğin andaki bilgileri içerir.
            </p>
            <p className="mt-3 text-ink-2">
              Dosyalarda kişilerin adı geçer. Yalnızca topluluk işleri için kullan, işin bitince sil.
            </p>
          </Panel>
        }
      >
        <div className="grid gap-6">{children}</div>
      </Split>
    </>
  );
}

/* Tasarım incelemesi: örnek veri */
export function Documents() {
  const { community, can } = useCommunity();
  const { slug, members, applications } = community;

  return (
    <DocumentsPage>
      {can("MEMBERS") && (
        <Panel title="Topluluk listeleri">
          <ul className="divide-y divide-line-2">
            <Row
              icon="users"
              name="Üye listesi"
              detail={`${members.length} üye: ad, rol, katılma tarihi`}
              onDownload={async () => downloadMembers(slug, members, TODAY)}
            />
            <Row
              icon="inbox"
              name="Başvurular"
              detail={`${applications.length} başvuru: ad, tarih, karar`}
              onDownload={async () => downloadApplications(slug, applications, TODAY)}
            />
          </ul>
        </Panel>
      )}
      {can("EVENTS") && (
        <EventLists
          events={community.events.map(samplePanelEvent)}
          onDownload={async (e) =>
            downloadRegistrations(slug, e, community.events.find(({ id }) => id === e.id)!.registrations)
          }
        />
      )}
    </DocumentsPage>
  );
}

function Row({
  icon,
  name,
  detail,
  onDownload,
}: {
  icon: IconName;
  name: string;
  detail: string;
  onDownload: () => Promise<void>;
}) {
  const [done, setDone] = useState(false);
  const { busy, error, start } = useAction(async () => {
    setDone(false);
    await onDownload();
    setDone(true);
  });
  return (
    <li className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
      <Tile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{name}</span>
        <span className="block text-sm text-muted">{detail}</span>
        <span role="status" className="block text-sm text-ink-2">
          {busy ? "Hazırlanıyor…" : done ? "İndirildi." : null}
        </span>
        <ActionError error={error} />
      </span>
      <button
        type="button"
        onClick={start}
        aria-disabled={busy}
        aria-busy={busy}
        className={cx(btn(), "gap-2 max-sm:w-11 max-sm:px-0")}
      >
        <Icon name="download" />
        <span className="max-sm:sr-only">İndir</span>
        <span className="sr-only">: {name}</span>
      </button>
    </li>
  );
}
