"use client";

import { toSlug } from "@/lib/admin";
import type { AdminEvent, ManagedCommunity } from "@/lib/admin-types";
import { downloadCsv } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { TODAY } from "@/mocks/today";
import { Icon, cx, type IconName } from "../ui";
import { useCommunity } from "./store";
import { PageHead, Panel, Split, Tile, btn, useNotice } from "./ui";

const full = (iso: string) => {
  const d = formatDate(iso);
  return `${d.day} ${d.month} ${iso.slice(0, 4)}`;
};
const DECISION = { PENDING: "Bekliyor", APPROVED: "Kabul edildi", REJECTED: "Reddedildi" };

/* Listeler ekrandaki veriden, tarayıcıda oluşturulur. API gelince sunucunun CSV ucu kullanılacak (plan 7.8, P1). */
export function downloadMembers(c: ManagedCommunity) {
  downloadCsv(`${c.slug}-uyeler-${TODAY}`, [
    ["Ad", "Rol", "Katılma tarihi"],
    ...[...c.members]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"))
      .map((m) => [m.fullName, m.role === "ADMIN" ? "Yönetici" : "Üye", full(m.joinedAt)]),
  ]);
}

function downloadApplications(c: ManagedCommunity) {
  // Sorular zamanla değişebilir: her farklı soru bir sütundur.
  const questions = [...new Set(c.applications.flatMap((a) => a.answers.map((x) => x.question)))];
  downloadCsv(`${c.slug}-basvurular-${TODAY}`, [
    ["Ad", "Başvuru tarihi", "Durum", "Karar tarihi", ...questions],
    ...c.applications.map((a) => [
      a.fullName,
      full(a.appliedAt),
      DECISION[a.status],
      a.decidedAt ? full(a.decidedAt) : "",
      ...questions.map((q) => a.answers.find((x) => x.question === q)?.answer ?? ""),
    ]),
  ]);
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
                  name="Başvurular ve cevapları"
                  detail={`${community.applications.length} başvuru: ad, tarih, karar, cevaplar`}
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
                      detail={`${full(e.date)}, ${e.registrations.length} kayıtlı`}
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
