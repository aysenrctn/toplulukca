"use client";

import { toSlug } from "@/lib/admin";
import type { AdminEvent, ManagedCommunity } from "@/lib/admin-types";
import { applicationRows } from "@/lib/applications";
import { downloadCsv } from "@/lib/csv";
import { fullDate } from "@/lib/format";
import { TODAY } from "@/mocks/today";
import { Icon, cx, type IconName } from "../ui";
import { useCommunity } from "./store";
import { PageHead, Panel, Split, Tile, btn, useNotice } from "./ui";

/* Listeler ekrandaki veriden, tarayıcıda oluşturulur. API gelince sunucunun CSV ucu kullanılacak (plan 7.8, P1). */
export function downloadMembers(c: ManagedCommunity) {
  downloadCsv(`${c.slug}-uyeler-${TODAY}`, [
    ["Ad", "Rol", "Katılma tarihi"],
    ...[...c.members]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"))
      .map((m) => [m.fullName, m.role === "ADMIN" ? "Yönetici" : "Üye", fullDate(m.joinedAt)]),
  ]);
}

function downloadApplications(c: ManagedCommunity) {
  downloadCsv(`${c.slug}-basvurular-${TODAY}`, applicationRows(c.applications));
}

export function downloadRegistrations(slug: string, e: AdminEvent) {
  downloadCsv(`${slug}-${toSlug(e.title)}-${e.date}`, [
    ["Ad", "Katılım"],
    ...[...e.registrations]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"))
      .map((r) => [r.fullName, r.attended === null ? "İşaretlenmedi" : r.attended ? "Geldi" : "Gelmedi"]),
  ]);
}

export function Documents() {
  const { community, can } = useCommunity();
  const [notice, setNotice] = useNotice();
  const events = community.events
    .filter((e) => e.registrations.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <PageHead title="Belgeler" />
      {notice}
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
        <div className="grid gap-6">
          {can("MEMBERS") && (
            <Panel title="Topluluk listeleri">
              <ul className="divide-y divide-line-2">
                <Row
                  icon="users"
                  name="Üye listesi"
                  detail={`${community.members.length} üye: ad, rol, katılma tarihi`}
                  onDownload={() => {
                    downloadMembers(community);
                    setNotice("Üye listesi indirildi.");
                  }}
                />
                <Row
                  icon="inbox"
                  name="Başvurular"
                  detail={`${community.applications.length} başvuru: ad, tarih, karar`}
                  onDownload={() => {
                    downloadApplications(community);
                    setNotice("Başvurular indirildi.");
                  }}
                />
              </ul>
            </Panel>
          )}
          {can("EVENTS") && (
            <Panel title="Etkinlik katılım listeleri">
              {events.length ? (
                <ul className="divide-y divide-line-2">
                  {events.map((e) => (
                    <Row
                      key={e.id}
                      icon="calendar"
                      name={e.title}
                      detail={`${fullDate(e.date)}, ${e.registrations.length} kayıtlı`}
                      onDownload={() => {
                        downloadRegistrations(community.slug, e);
                        setNotice(`${e.title} katılım listesi indirildi.`);
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-ink-2">Kaydı olan etkinlik yok.</p>
              )}
            </Panel>
          )}
        </div>
      </Split>
    </>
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
  onDownload: () => void;
}) {
  return (
    <li className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
      <Tile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{name}</span>
        <span className="block text-sm text-muted">{detail}</span>
      </span>
      <button type="button" onClick={onDownload} className={cx(btn(), "gap-2 max-sm:w-11 max-sm:px-0")}>
        <Icon name="download" />
        <span className="max-sm:sr-only">İndir</span>
        <span className="sr-only">: {name}</span>
      </button>
    </li>
  );
}
