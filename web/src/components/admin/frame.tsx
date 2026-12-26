"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { COMMUNITY_REQUESTS } from "@/config/pilot";
import { PREVIEW } from "@/config/preview";
import { MEMBER_LIST } from "@/lib/admin";
import type { Permission } from "@/lib/admin-types";
import { clubInitials } from "@/lib/communities";
import { withReturn } from "@/lib/return-path";
import { useSession } from "../session";
import { LogoArt } from "../logo";
import { Icon, Skeleton, cx, type IconName } from "../ui";
import { OverviewProvider, useManaged, usePanel, usePlatform } from "./store";
import { Empty, PageHead, btn } from "./ui";

type NavItem = { href: string; label: string; icon: IconName; count?: number };
type RailItem = { href: string; label: string; mark?: string; icon?: IconName; on?: boolean };

export function PanelLoading() {
  return (
    <div className="admin grid place-items-center px-5 text-[0.9375rem]">
      <main role="status" aria-label="Panel yükleniyor" className="w-full max-w-md">
        <Skeleton className="h-56 w-full" />
      </main>
    </div>
  );
}

/* Panelin yerine çıkan kutu: giriş, bağlantı hatası, yönetilen topluluk yok */
export function PanelBox({
  title,
  text,
  alert,
  children,
}: {
  title: string;
  text: string;
  alert?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="admin grid place-items-center px-5 text-[0.9375rem]">
      <main role={alert ? "alert" : undefined} className="w-full max-w-md rounded-2xl bg-surface p-8">
        <LogoArt className="h-6" />
        <h1 className="mt-7 text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-ink-2">{text}</p>
        <div className="mt-6 flex flex-wrap gap-3">{children}</div>
      </main>
    </div>
  );
}

/* Giriş yapılmadan panelin hiçbir parçası çizilmez */
export function PanelGate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { status, loggedIn, refresh, setPreview } = useSession();
  if (status === "loading") return <PanelLoading />;
  if (status === "error")
    return (
      <PanelBox
        alert
        title="Panel şu anda açılamıyor"
        text="Sunucudan yanıt alamadık. İnternet bağlantını kontrol edip tekrar dene."
      >
        <button type="button" onClick={() => void refresh()} className={btn("main")}>
          Tekrar dene
        </button>
      </PanelBox>
    );
  if (!loggedIn)
    return (
      <PanelBox title="Panel için giriş yap" text="Bu sayfaları yalnızca yetkili kişiler görebilir.">
        <Link href={withReturn("/giris", path)} className={btn("main")}>
          Giriş yap
        </Link>
        {PREVIEW && (
          <button type="button" onClick={() => setPreview("member")} className={btn()}>
            Önizleme: giriş yapmış gibi aç
          </button>
        )}
      </PanelBox>
    );
  return children;
}

/*
  Üç sütun: en solda topluluklar arası geçiş şeridi, yanında bölümler, sağda içerik.
  `lg` altında şerit yerine üst çubuktaki seçici, bölüm listesi yerine yana kayan satır gelir.
*/
function Frame({
  sample,
  title,
  subtitle,
  rail,
  picker,
  foot,
  nav,
  label,
  children,
}: {
  /** Yapılanlar kaydedilmiyorsa altta yazar */
  sample?: boolean;
  title: string;
  subtitle: string;
  rail: RailItem[];
  picker?: ReactNode;
  foot?: ReactNode;
  nav: NavItem[];
  label: string;
  children: ReactNode;
}) {
  const path = usePathname();
  // Ayrıntı sayfasında da bölümü seçili kalır; ilk bölüm yalnızca kendi adresinde.
  const active =
    nav.findLast((n, i) => path === n.href || (i > 0 && path.startsWith(`${n.href}/`)))?.href ?? nav[0].href;

  return (
    <div className="admin text-[0.9375rem] lg:grid lg:grid-cols-[4.5rem_15rem_minmax(0,1fr)]">
      {/* Geçiş şeridi */}
      <nav
        aria-label="Paneller"
        className="sticky top-0 flex h-svh flex-col items-center gap-2 bg-rail py-5 max-lg:hidden"
      >
        {rail.map((r) => (
          <Link
            key={r.href}
            href={r.href}
            title={r.label}
            aria-label={r.label}
            aria-current={r.on ? "true" : undefined}
            className={cx(
              "relative grid h-12 w-full place-items-center text-sm font-semibold transition-colors",
              r.on ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {r.on && <span aria-hidden className="absolute inset-y-1 left-0 w-1 rounded-r bg-berry" />}
            <span className={cx("grid size-10 place-items-center rounded-xl", r.on ? "bg-line" : "bg-surface")}>
              {r.icon ? <Icon name={r.icon} className="size-5" /> : r.mark}
            </span>
          </Link>
        ))}
        <Link
          href="/"
          title="Siteye dön"
          aria-label="Siteye dön"
          className="mt-auto grid size-11 place-items-center rounded-xl text-muted transition-colors hover:text-ink"
        >
          <Icon name="exit" className="size-5" />
        </Link>
      </nav>

      {/* Bölümler */}
      <div className="flex flex-col bg-surface lg:sticky lg:top-0 lg:h-svh lg:overflow-y-auto">
        <div className="flex items-center gap-4 px-5 pt-4 lg:block lg:px-6 lg:pt-7">
          <Link href="/" aria-label="Toplulukça ana sayfa" className="shrink-0">
            <LogoArt className="h-5" />
          </Link>
          <div className="min-w-0 max-lg:hidden">
            <p className="mt-8 text-lg leading-snug font-semibold">{title}</p>
            <p className="mt-0.5 text-sm text-muted">{subtitle}</p>
          </div>
          <div className="min-w-0 lg:hidden">{picker ?? <span className="text-sm font-medium">{title}</span>}</div>
        </div>
        <nav aria-label={label} className="mt-2 max-lg:overflow-x-auto lg:mt-6 lg:px-3">
          <ul className="flex gap-1 max-lg:px-3 lg:flex-col">
            {nav.map((n) => {
              const on = active === n.href;
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={on ? "page" : undefined}
                    className={cx(
                      "flex h-11 items-center gap-3 rounded-xl px-3 whitespace-nowrap transition-colors max-lg:rounded-b-none max-lg:border-b-2",
                      on
                        ? "font-semibold max-lg:border-berry lg:bg-line-2"
                        : "text-ink-2 hover:text-ink max-lg:border-transparent lg:hover:bg-soft",
                    )}
                  >
                    <Icon name={n.icon} className={cx("size-5 shrink-0 max-lg:hidden", on && "text-berry")} />
                    {n.label}
                    {!!n.count && (
                      <span className="rounded-full bg-berry px-2 text-xs leading-5 font-semibold text-on-accent tabular-nums lg:ml-auto">
                        {n.count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {foot && <div className="mt-auto p-5 max-lg:hidden">{foot}</div>}
      </div>

      <main className="min-w-0 px-5 pt-7 pb-24 lg:px-9 lg:pt-9">
        <div className="mx-auto max-w-6xl">
          {children}
          {sample && (
            <p className="mt-10 text-sm text-muted">
              Önizleme: panel henüz sunucuya bağlı değil. Yaptıkların kaydedilmez, sayfa yenilenince başa döner.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

const platformItem = (on: boolean): RailItem => ({
  href: "/platform",
  label: "Platform yönetimi",
  icon: "building",
  on,
});

export function ManageFrame({ children }: { children: ReactNode }) {
  return (
    <PanelGate>
      <OverviewProvider>{(pending) => <Manage pending={pending}>{children}</Manage>}</OverviewProvider>
    </PanelGate>
  );
}

function Manage({ pending, children }: { pending: number | undefined; children: ReactNode }) {
  const router = useRouter();
  const { user } = useSession();
  const all = useManaged();
  const { community, base, can } = usePanel();

  // `needs` boşsa her yöneticiye açıktır; doluysa izinlerden biri yeter (plan 3.4).
  const sections: (NavItem & { needs?: Permission[] })[] = [
    { href: base, label: "Özet", icon: "grid" },
    { href: `${base}/basvurular`, label: "Başvurular", icon: "inbox", count: pending, needs: ["MEMBERS"] },
    { href: `${base}/uyeler`, label: "Üyeler", icon: "users", needs: MEMBER_LIST },
    { href: `${base}/etkinlikler`, label: "Etkinlikler", icon: "calendar", needs: ["EVENTS"] },
    { href: `${base}/duyurular`, label: "Duyurular", icon: "megaphone", needs: ["ANNOUNCEMENTS"] },
    { href: `${base}/belgeler`, label: "Belgeler", icon: "download", needs: ["MEMBERS", "EVENTS"] },
    { href: `${base}/sayfa`, label: "Topluluk sayfası", icon: "page", needs: ["COMMUNITY"] },
    { href: `${base}/yoneticiler`, label: "Yöneticiler", icon: "shield" },
  ];

  return (
    <Frame
      sample={PREVIEW}
      title={community.name}
      subtitle={community.inactive ? "Topluluk yönetimi (pasif)" : "Topluluk yönetimi"}
      label="Yönetim bölümleri"
      nav={sections.filter((s) => !s.needs || s.needs.some(can))}
      rail={[
        ...all.map((c) => ({
          href: `/yonetim/${c.slug}`,
          label: c.name,
          mark: clubInitials(c.name),
          on: c.slug === community.slug,
        })),
        // Örnek oturum platform yöneticisidir de
        ...(PREVIEW || user?.platformAdmin ? [platformItem(false)] : []),
      ]}
      picker={
        all.length > 1 && (
          <select
            aria-label="Yönettiğin topluluk"
            value={community.slug}
            onChange={(e) => router.push(`/yonetim/${e.target.value}`)}
            className="h-11 w-full rounded-lg border border-field bg-soft px-2.5 text-sm font-medium"
          >
            {all.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        )
      }
      foot={
        // Pasif topluluğun sayfası açılmaz
        !community.inactive && (
          <Link href={`/k/${community.slug}`} className={cx(btn(), "w-full")}>
            Topluluk sayfasını gör
          </Link>
        )
      }
    >
      {children}
    </Frame>
  );
}

/* Yalnızca platform yöneticisine açılır; başkasına içerik çizilmez, istek de atılmaz. Asıl denetim sunucudadır. */
function PlatformGate({ children }: { children: ReactNode }) {
  const { user } = useSession();
  // Örnek oturum platform yöneticisidir de
  if (PREVIEW || user?.platformAdmin) return children;
  return (
    <PanelBox title="Bu sayfa sana açık değil" text="Platform yönetimini yalnızca platform yöneticileri görebilir.">
      <Link href="/" className={btn("main")}>
        Ana sayfaya dön
      </Link>
    </PanelBox>
  );
}

/* `pending`: bekleyen açılma talebi; talepler pilotta kapalı (config/pilot.ts) */
export function PlatformFrame({ pending, children }: { pending?: number; children: ReactNode }) {
  return (
    <PanelGate>
      <PlatformGate>
        <Frame
          sample={PREVIEW}
          title="Platform yönetimi"
          subtitle="Bütün topluluklar"
          label="Platform bölümleri"
          rail={[{ href: "/yonetim", label: "Topluluk yönetimi", icon: "users" }, platformItem(true)]}
          nav={[
            { href: "/platform", label: "Topluluklar", icon: "grid" },
            ...(COMMUNITY_REQUESTS
              ? [{ href: "/platform/talepler", label: "Açılma talepleri", icon: "inbox" as const, count: pending }]
              : []),
            { href: "/platform/yeni", label: "Topluluk aç", icon: "plus" },
          ]}
        >
          {children}
        </Frame>
      </PlatformGate>
    </PanelGate>
  );
}

/* Tasarım incelemesi: örnek veri */
export function SamplePlatformFrame({ children }: { children: ReactNode }) {
  const pending = usePlatform().requests.filter((r) => r.status === "PENDING").length;
  return <PlatformFrame pending={pending}>{children}</PlatformFrame>;
}

/* Adresi elle yazan ama izni olmayan yönetici: bölüm menüde de yoktur. `needs` içinden biri yeter. */
export function Guard({ needs, children }: { needs: Permission | Permission[]; children: ReactNode }) {
  const { can, base } = usePanel();
  if ([needs].flat().some(can)) return children;
  return (
    <div className="max-w-2xl rounded-2xl bg-surface p-7">
      <h1 className="text-2xl font-semibold">Bu bölüm için iznin yok</h1>
      <p className="mt-2 text-ink-2">
        İzni, bu bölüme erişimi ve yönetici atama yetkisi olan bir yönetici verebilir. Kimde hangi iznin olduğunu{" "}
        <Link href={`${base}/yoneticiler`} className="text-ink underline underline-offset-4">
          Yöneticiler
        </Link>{" "}
        sayfasında görürsün.
      </p>
    </div>
  );
}

/* Gerçek panelde henüz bağlanmamış bölüm: örnek veri gösterilmez, gerçek sanılırdı */
export function NotConnected({ title }: { title: string }) {
  return (
    <>
      <PageHead title={title} />
      <Empty>Önizleme: bu bölüm henüz sunucuya bağlanmadı.</Empty>
    </>
  );
}
