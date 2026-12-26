"use client";

import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { errorText } from "@/lib/api-errors";
import { loadManaged } from "@/lib/manage";
import { useLoad } from "@/lib/use-load";
import { useSession } from "../session";
import { cx } from "../ui";
import { ManageFrame, PanelBox, PanelGate, PanelLoading } from "./frame";
import { ManagedContext, ReloadManagedContext, useManaged, useSlug } from "./store";
import { btn } from "./ui";

/* Gerçek panel: kişinin yönettiği topluluklar tarayıcıda oturumla okunur, statik HTML'e girmez. */
export function LiveManageProvider({ children }: { children: ReactNode }) {
  return (
    <PanelGate>
      <Managed>{children}</Managed>
    </PanelGate>
  );
}

function Managed({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { data, error, retry, reload } = useLoad(user?.email ?? null, loadManaged, { keep: true });
  if (error && !data)
    return (
      <PanelBox alert title="Panel şu anda açılamıyor" text={errorText(error)}>
        <button type="button" onClick={retry} className={btn("main")}>
          Tekrar dene
        </button>
      </PanelBox>
    );
  if (!data) return <PanelLoading />;
  if (!data.length)
    return (
      <PanelBox title="Yönettiğin topluluk yok" text="Panel, bir topluluğun yöneticisi olunca açılır.">
        <Link href="/topluluklar" className={cx(btn("main"))}>
          Topluluklara bak
        </Link>
      </PanelBox>
    );
  return (
    <ReloadManagedContext value={reload}>
      <ManagedContext value={data}>{children}</ManagedContext>
    </ReloadManagedContext>
  );
}

/* Yönetmediği topluluk: backend de 404 döner, topluluğun var olduğu bile söylenmez. */
export function LivePanel({ children }: { children: ReactNode }) {
  const slug = useSlug();
  if (!useManaged().some((c) => c.slug === slug)) notFound();
  return <ManageFrame>{children}</ManageFrame>;
}

/* Yönettiği ilk topluluk açılır; diğerlerine üstteki seçiciden geçilir */
export function FirstManaged() {
  const [first] = useManaged();
  const router = useRouter();
  useEffect(() => router.replace(`/yonetim/${first.slug}`), [router, first.slug]);
  return <PanelLoading />;
}
