"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MembersArea } from "./login-first";
import { LoadError } from "./load-state";
import { useSession } from "./session";
import { ButtonLink, ClubMark, DateLeaf, Icon, MembershipPill, Pill, Skeleton, buttonClass, cx } from "./ui";
import { ActionError, useAction } from "./use-action";
import { WaveHero } from "./wave";
import { isApiError } from "@/lib/api-errors";
import { loadMyMemberships, withdrawApplication } from "@/lib/communities";
import type { Club, Event, MyMembership } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { cancelWarning, splitByDate } from "@/lib/events";
import { dayOf, formatDate, sentOn } from "@/lib/format";
import { TODAY } from "@/mocks/today";

type Registration = Pick<
  Event,
  "slug" | "title" | "date" | "start" | "end" | "place" | "cancelled" | "registrationDeadline"
> & {
  club: Pick<Club, "short" | "initials" | "tint">;
};

type Memberships = {
  /** Okunana kadar boş */
  list?: MyMembership[];
  error?: unknown;
  retry: () => void;
  /** Sonucu anlatan cümleyi döner; başarısızsa ApiError fırlatır */
  withdraw: (item: MyMembership) => Promise<string>;
};

/*
  Hesabım: öğrencinin kayıtları, başvuruları ve toplulukları tek sayfada.
  Başvurular ve üyelikler tarayıcıda oturumla okunur (GET /me/memberships); kişiye özel veri statik HTML'e girmez.
  `sample` yalnızca tasarım incelemesinde verilir (config/preview.ts): iptal ve geri çekme sunucuya gitmez.
*/
export function AccountView({ sample }: { sample?: { registrations: Registration[]; memberships: MyMembership[] } }) {
  const { user } = useSession();
  return (
    <main>
      <WaveHero compact>
        <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Hesabım</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-2">
          {user ? (
            <>
              {user.name}, <span className="break-all">{user.email}</span>
            </>
          ) : (
            "Etkinlik kayıtların, başvuruların ve toplulukların."
          )}
        </p>
      </WaveHero>

      <div className="mx-auto max-w-6xl px-5 pb-24">
        <MembersArea
          title="Hesabını görmek için giriş yap"
          text="Kayıtlı olduğun etkinlikler, başvuruların ve toplulukların burada listelenir."
        >
          {/* Doğrulanmamış hesap başvuru ve kayıt yapamaz (karar #11), listeleri boştur. */}
          {({ email, emailVerified }) =>
            sample ? (
              <SampleAccount
                key={String(emailVerified)}
                registrations={emailVerified ? sample.registrations : []}
                memberships={emailVerified ? sample.memberships : []}
              />
            ) : (
              <LiveAccount key={email} owner={email} />
            )
          }
        </MembersArea>
      </div>
    </main>
  );
}

/* `owner`: başka hesapla girilince önceki kişinin listesi gösterilmez */
function LiveAccount({ owner }: { owner: string }) {
  const { data, error, retry, reload, update } = useLoad(owner, loadMyMemberships);
  const withdraw = async ({ slug, short }: MyMembership) => {
    let gone = false;
    try {
      await withdrawApplication(slug);
    } catch (e) {
      // Sayfa açıkken başvuru karara bağlanmış ya da başka sekmede geri çekilmiş.
      if (!isApiError(e, "NOT_FOUND")) throw e;
      gone = true;
    }
    // Yeniden okunur: daha önce reddedilmiş kişinin satırı kalkmaz, "olumsuz"a döner (plan 7.5).
    await reload().catch(() => update((all) => all.filter((m) => m.slug !== slug)));
    return gone ? `${short} başvurun artık beklemiyor. Listeyi güncelledik.` : `${short} başvurunu geri çektin.`;
  };
  return <Account today={dayOf(new Date())} memberships={{ list: data, error, retry, withdraw }} />;
}

function SampleAccount({ registrations, memberships }: { registrations: Registration[]; memberships: MyMembership[] }) {
  const [list, setList] = useState(memberships);
  const withdraw = async (item: MyMembership) => {
    setList((all) => all.filter((m) => m.slug !== item.slug));
    return `${item.short} başvurun bu sayfada geri çekildi. Önizleme: sunucuya gönderilmedi.`;
  };
  return <Account today={TODAY} registrations={registrations} memberships={{ list, retry: () => {}, withdraw }} />;
}

function Account({
  today,
  registrations,
  memberships,
}: {
  today: string;
  /** Yoksa etkinlik kayıtları henüz sunucuya bağlı değildir (KAN-37) */
  registrations?: Registration[];
  memberships: Memberships;
}) {
  const [regs, setRegs] = useState(registrations ?? []);
  const items = memberships.list ?? [];
  const [notice, setNotice] = useState("");
  const noticeBox = useRef<HTMLParagraphElement>(null);
  // Satır listeden kalkınca odak kaybolmasın diye sonucu söyleyen yazıya geçer.
  useEffect(() => {
    if (notice) noticeBox.current?.focus();
  }, [notice]);

  const { upcoming, past } = splitByDate(regs, today);
  const applications = items.filter((m) => m.membership === "pending" || m.membership === "rejected");
  const joined = items.filter((m) => m.membership === "member" || m.membership === "admin");

  return (
    <>
      {notice && (
        <p ref={noticeBox} tabIndex={-1} role="status" className="mb-8 rounded-xl bg-soft px-4 py-3 text-sm text-ink-2">
          {notice}
        </p>
      )}
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-12">
          <Section title="Yaklaşan etkinliklerin">
            {!registrations ? (
              <p className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-ink-2">
                Önizleme: etkinlik kayıtların henüz bu sayfaya bağlanmadı.
              </p>
            ) : upcoming.length ? (
              <List>
                {upcoming.map((e) => (
                  <RegistrationRow
                    key={e.slug}
                    event={e}
                    onCancel={() => {
                      setRegs((all) => all.filter((x) => x.slug !== e.slug));
                      setNotice(`${e.title} kaydın bu sayfada kaldırıldı. Önizleme: sunucuya gönderilmedi.`);
                    }}
                  />
                ))}
              </List>
            ) : (
              <Empty href="/bu-hafta" link="Bu haftanın etkinliklerine bak">
                Yaklaşan bir etkinliğe kayıtlı değilsin.
              </Empty>
            )}
          </Section>

          {applications.length > 0 && (
            <Section title="Başvuruların">
              <List>
                {applications.map((m) => (
                  <ApplicationRow
                    // Durum değişince (ör. geri çekilen başvuru "olumsuz"a dönünce) onay kutusu kapanır
                    key={`${m.slug}-${m.membership}`}
                    item={m}
                    today={today}
                    onWithdraw={async () => setNotice(await memberships.withdraw(m))}
                  />
                ))}
              </List>
            </Section>
          )}

          {past.length > 0 && (
            <Section title="Geçmiş etkinliklerin">
              <List>
                {past.map((e) => (
                  <RegistrationRow key={e.slug} event={e} past />
                ))}
              </List>
            </Section>
          )}
        </div>

        <aside className="min-w-0 space-y-10">
          <Section title="Toplulukların" small>
            {memberships.error ? (
              <LoadError title="Toplulukların ve başvuruların yüklenemedi" error={memberships.error} onRetry={memberships.retry} />
            ) : !memberships.list ? (
              <div role="status" aria-label="Toplulukların ve başvuruların yükleniyor">
                <Skeleton className="h-28 w-full rounded-2xl" />
              </div>
            ) : joined.length ? (
              <ul className="divide-y divide-line-2 rounded-2xl border border-line">
                {joined.map((m) => (
                  <li key={m.slug}>
                    <JoinedRow item={m} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty href="/topluluklar" link="Topluluklara bak">
                Henüz bir topluluğa üye değilsin.
              </Empty>
            )}
          </Section>

          <Section title="Ayarlar" small>
            <ul className="divide-y divide-line-2 rounded-2xl border border-line">
              <SettingLink href="/hesap-bilgileri" icon="user">
                Ad ve şifre
              </SettingLink>
              <SettingLink href="/bildirim-ayarlari" icon="bell">
                Bildirim ayarları
              </SettingLink>
            </ul>
          </Section>
        </aside>
      </div>
    </>
  );
}

function RegistrationRow({ event: e, past, onCancel }: { event: Registration; past?: boolean; onCancel?: () => void }) {
  return (
    <li className="flex items-start gap-4 p-4 sm:p-5">
      <DateLeaf iso={e.date} muted={past || e.cancelled} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 className="min-w-0 text-lg leading-snug font-semibold">
            <Link
              href={`/e/${e.slug}`}
              className={cx("transition-colors hover:text-berry", e.cancelled && "text-muted line-through")}
            >
              {e.title}
            </Link>
          </h3>
          {e.cancelled ? <Pill tone="no">İptal edildi</Pill> : past ? <Pill>Sona erdi</Pill> : <Pill tone="ok">Kayıtlısın</Pill>}
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {e.date === TODAY ? "Bugün" : formatDate(e.date).weekday} {e.start}-{e.end}
          {!past && !e.cancelled && e.place && `, ${e.place}`}
        </p>
        <p className="mt-0.5 text-sm text-muted">{e.club.short}</p>
        {onCancel && !e.cancelled && (
          <AskFirst
            action="Kaydımı iptal et"
            about={e.title}
            question="Kaydın iptal edilsin mi?"
            detail={cancelWarning(e, TODAY)}
            onYes={onCancel}
          />
        )}
      </div>
    </li>
  );
}

function JoinedRow({ item: m }: { item: MyMembership }) {
  const row = "flex items-center gap-3 px-4 py-3";
  const content = (
    <>
      <ClubMark club={m} size="sm" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.short}</span>
      {m.inactive ? <Pill>Pasif</Pill> : <MembershipPill status={m.membership} />}
    </>
  );
  if (m.inactive) return <div className={row}>{content}</div>;
  return (
    <Link href={`/k/${m.slug}`} className={cx(row, "transition-colors hover:bg-soft")}>
      {content}
    </Link>
  );
}

function ApplicationRow({
  item: m,
  today,
  onWithdraw,
}: {
  item: MyMembership;
  today: string;
  onWithdraw: () => Promise<void>;
}) {
  const pending = m.membership === "pending";
  return (
    <li className="flex items-start gap-4 p-4 sm:p-5">
      <span className="flex w-12 shrink-0 justify-center">
        <ClubMark club={m} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 className="min-w-0 text-lg leading-snug font-semibold">
            {m.inactive ? (
              m.short
            ) : (
              <Link href={`/k/${m.slug}`} className="transition-colors hover:text-berry">
                {m.short}
              </Link>
            )}
          </h3>
          <MembershipPill status={m.membership} />
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {m.appliedAt && `${sentOn(m.appliedAt, today)} gönderdin. `}
          {m.inactive
            ? "Topluluk şu anda pasif, sayfası kapalı."
            : pending
              ? "Sonuç çıkınca bildirim alacaksın."
              : "İstersen topluluğun sayfasından yeniden başvurabilirsin."}
        </p>
        {pending && (
          <AskFirst
            action="Başvuruyu geri çek"
            about={m.short}
            question="Başvurun geri çekilsin mi?"
            detail="Cevapların silinir. İstersen sonra yeniden başvurabilirsin."
            onYes={onWithdraw}
          />
        )}
      </div>
    </li>
  );
}

/* Altı çizili işlem ve yerinde onayı; vazgeçince odak işleme döner */
function AskFirst({
  action,
  about,
  question,
  detail,
  onYes,
}: {
  action: string;
  about: string;
  question: string;
  detail: string;
  onYes: () => void | Promise<void>;
}) {
  const { busy, error, start, clearError } = useAction(async () => onYes());
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!asking && refocus.current) opener.current?.focus();
    refocus.current = false;
  }, [asking]);

  if (!asking)
    return (
      <button
        ref={opener}
        type="button"
        onClick={() => setAsking(true)}
        className="mt-1 -mb-2 h-11 text-sm font-medium text-ink-2 underline underline-offset-2 transition-colors hover:text-ink"
      >
        {action}
        <span className="sr-only">: {about}</span>
      </button>
    );
  return (
    <div role="group" aria-label={`${question} ${about}`} className="mt-4 border-t border-line-2 pt-4">
      <p className="font-semibold">{question}</p>
      <p className="mt-1 text-sm text-ink-2">{detail}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={start} aria-disabled={busy} aria-busy={busy} className={buttonClass("dark")}>
          {busy ? "Gönderiliyor…" : action}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => {
            refocus.current = true;
            clearError();
            setAsking(false);
          }}
          className={buttonClass("ghost")}
        >
          Vazgeç
        </button>
      </div>
      <ActionError error={error} />
    </div>
  );
}

function Section({ title, small, children }: { title: string; small?: boolean; children: ReactNode }) {
  return (
    <section>
      <h2 className={cx("font-semibold", small ? "text-lg" : "text-2xl")}>{title}</h2>
      <div className={small ? "mt-3" : "mt-4"}>{children}</div>
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line-2 rounded-2xl border border-line bg-surface">{children}</ul>;
}

function Empty({ href, link, children }: { href: string; link: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-8 text-center">
      <p className="text-ink-2">{children}</p>
      <ButtonLink href={href} variant="outline" className="mt-4">
        {link}
      </ButtonLink>
    </div>
  );
}

function SettingLink({ href, icon, children }: { href: string; icon: "bell" | "user"; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-soft">
        <Icon name={icon} className="size-5 text-muted" />
        {children}
      </Link>
    </li>
  );
}
