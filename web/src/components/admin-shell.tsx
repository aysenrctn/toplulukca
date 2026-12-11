"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { useSession } from "./session";
import { ClubMark, buttonClass, cx } from "./ui";
import type { Application, Club } from "@/lib/types";

/* Başvurular çerçevede tutulur: karar verildikçe sekmedeki bekleyen sayısı da güncellenir. */
type ApplicationsState = [Application[], Dispatch<SetStateAction<Application[]>>];
const ApplicationsContext = createContext<ApplicationsState>([[], () => {}]);

export function useClubApplications() {
  return useContext(ApplicationsContext);
}

/*
  Kulüp yönetim paneli çerçevesi. Yöneticilik kulüp bazındadır (US-11): adres
  hangi kulübü gösteriyorsa veriler o kulübündür. Oturum taklittir; giriş yapılmamışsa
  içerik yerine giriş istenir. Yönetici olunmayan kulüp adresi 404 verir (sayfa düzeyinde).
*/
export function AdminShell({
  club,
  applications,
  children,
}: {
  club: Club;
  applications: Application[];
  children: ReactNode;
}) {
  const { loggedIn } = useSession();
  const state = useState(applications);
  const pending = state[0].filter((a) => a.status === "pending").length;
  const path = usePathname();
  const base = `/yonetim/${club.slug}`;
  const links = [
    { href: `${base}/basvurular`, label: "Başvurular", count: pending },
    { href: `${base}/basvuru-sorulari`, label: "Başvuru soruları" },
  ];

  return (
    <main className="mx-auto max-w-6xl px-5 pt-8 pb-24">
      <nav aria-label="Konum" className="text-sm text-muted">
        <Link href={`/k/${club.slug}`} className="underline underline-offset-2 hover:text-ink-2">
          {club.name}
        </Link>
        <span aria-hidden> / </span>
        <span aria-current="page">Yönetim</span>
      </nav>

      <div className="mt-4 flex items-center gap-4">
        <ClubMark club={club} size="lg" />
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-semibold sm:text-[32px]">{club.short} yönetimi</h1>
          <p className="mt-1 text-sm text-muted">Bu sayfayı yalnızca kulübün yöneticileri görür.</p>
        </div>
      </div>

      {!loggedIn ? (
        <div className="mt-10 max-w-md rounded-2xl border border-line p-6">
          <h2 className="text-lg font-semibold">Yönetim paneli için giriş yap</h2>
          <p className="mt-2 text-sm text-ink-2">
            Başvuruları ve kulüp ayarlarını yalnızca kulübün yöneticileri görebilir.
          </p>
          <Link href="/giris" className={cx(buttonClass("primary"), "mt-5")}>
            Giriş yap
          </Link>
          <p className="mt-3 text-xs text-muted">Önizleme: sağ alttaki düğmeyle giriş yapmış görünüme geçebilirsin.</p>
        </div>
      ) : (
        <>
          <nav aria-label="Yönetim bölümleri" className="mt-8 flex gap-6 overflow-x-auto border-b border-line">
            {links.map((l) => {
              const active = path === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "-mb-px flex h-11 shrink-0 items-center border-b-2 text-[15px] font-medium transition-colors",
                    active ? "border-berry text-ink" : "border-transparent text-muted hover:text-ink-2",
                  )}
                >
                  {l.label}
                  {l.count !== undefined && <span className="ml-1.5 text-muted tabular-nums">{l.count}</span>}
                </Link>
              );
            })}
          </nav>
          <ApplicationsContext value={state}>
            <div className="pt-6">{children}</div>
          </ApplicationsContext>
        </>
      )}
    </main>
  );
}
