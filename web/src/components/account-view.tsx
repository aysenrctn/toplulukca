"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoginFirst } from "./login-first";
import { useSession } from "./session";
import { ButtonLink, ClubMark, DateLeaf, Icon, MembershipPill, Pill, buttonClass, cx } from "./ui";
import { WaveHero } from "./wave";
import type { Club, CurrentUser, Event } from "@/lib/types";
import { splitByDate } from "@/lib/events";
import { formatDate } from "@/lib/format";
import { TODAY } from "@/mocks/today";

type Registration = Pick<Event, "slug" | "title" | "date" | "start" | "end" | "place" | "cancelled"> & {
  club: Pick<Club, "short" | "initials" | "tint">;
};
type MembershipItem = Pick<Club, "slug" | "short" | "initials" | "tint" | "membership" | "appliedAt">;

/*
  Hesabım: öğrencinin kayıtları, başvuruları ve toplulukları tek sayfada.
  Tasarım örneği: iptal ve geri çekme yalnızca bu sayfada görünür, sunucuya gitmez.
*/
export function AccountView({
  user,
  registrations,
  memberships,
}: {
  user: CurrentUser;
  registrations: Registration[];
  memberships: MembershipItem[];
}) {
  const { loggedIn, emailVerified } = useSession();
  return (
    <main>
      <WaveHero compact>
        <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Hesabım</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-2">
          {loggedIn ? (
            <>
              {user.name}, <span className="break-all">{user.email}</span>
            </>
          ) : (
            "Etkinlik kayıtların, başvuruların ve toplulukların."
          )}
        </p>
      </WaveHero>

      <div className="mx-auto max-w-6xl px-5 pb-24">
        {loggedIn ? (
          // Doğrulanmamış hesap başvuru ve kayıt yapamaz (karar #11), listeleri boştur.
          <Account
            key={String(emailVerified)}
            registrations={emailVerified ? registrations : []}
            memberships={emailVerified ? memberships : []}
          />
        ) : (
          <LoginFirst
            title="Hesabını görmek için giriş yap"
            text="Kayıtlı olduğun etkinlikler, başvuruların ve toplulukların burada listelenir."
          />
        )}
      </div>
    </main>
  );
}

function Account({ registrations, memberships }: { registrations: Registration[]; memberships: MembershipItem[] }) {
  const [regs, setRegs] = useState(registrations);
  const [items, setItems] = useState(memberships);
  const [notice, setNotice] = useState("");
  const noticeBox = useRef<HTMLParagraphElement>(null);
  // Satır listeden kalkınca odak kaybolmasın diye sonucu söyleyen yazıya geçer.
  useEffect(() => {
    if (notice) noticeBox.current?.focus();
  }, [notice]);

  const { upcoming, past } = splitByDate(regs, TODAY);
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
            {upcoming.length ? (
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
                    key={m.slug}
                    item={m}
                    onWithdraw={() => {
                      setItems((all) => all.filter((x) => x.slug !== m.slug));
                      setNotice(`${m.short} başvurun bu sayfada geri çekildi. Önizleme: sunucuya gönderilmedi.`);
                    }}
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
            {joined.length ? (
              <ul className="divide-y divide-line-2 rounded-2xl border border-line">
                {joined.map((m) => (
                  <li key={m.slug}>
                    <Link href={`/k/${m.slug}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-soft">
                      <ClubMark club={m} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.short}</span>
                      <MembershipPill status={m.membership} />
                    </Link>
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
              <SettingLink href="/bildirim-ayarlari" icon="bell">
                Bildirim ayarları
              </SettingLink>
              <SettingLink href="/sifre-sifirla" icon="lock">
                Şifreni sıfırla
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
            detail="Yerin başka birine açılır. Kontenjan dolarsa yeniden kayıt olamazsın."
            onYes={onCancel}
          />
        )}
      </div>
    </li>
  );
}

function ApplicationRow({ item: m, onWithdraw }: { item: MembershipItem; onWithdraw: () => void }) {
  const sent = m.appliedAt && formatDate(m.appliedAt);
  const pending = m.membership === "pending";
  return (
    <li className="flex items-start gap-4 p-4 sm:p-5">
      <span className="flex w-12 shrink-0 justify-center">
        <ClubMark club={m} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 className="min-w-0 text-lg leading-snug font-semibold">
            <Link href={`/k/${m.slug}`} className="transition-colors hover:text-berry">
              {m.short}
            </Link>
          </h3>
          <MembershipPill status={m.membership} />
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {sent && `${sent.day} ${sent.month} tarihinde gönderdin. `}
          {pending ? "Sonuç çıkınca bildirim alacaksın." : "İstersen topluluğun sayfasından yeniden başvurabilirsin."}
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
  onYes: () => void;
}) {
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
        <button type="button" onClick={onYes} className={buttonClass("dark")}>
          {action}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => {
            refocus.current = true;
            setAsking(false);
          }}
          className={buttonClass("ghost")}
        >
          Vazgeç
        </button>
      </div>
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

function SettingLink({ href, icon, children }: { href: string; icon: "bell" | "lock"; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-soft">
        <Icon name={icon} className="size-5 text-muted" />
        {children}
      </Link>
    </li>
  );
}
