"use client";

import { Fragment, useState, type ReactNode } from "react";
import { useSession } from "./session";

/*
  Kişiye özel veri gösteren sayfayı sarar. Hesap değişince (çıkış ya da başka kişinin girişi) içindeki her şey baştan
  okunur; önceki kişinin kaydı, üyeliği ve bağlantıları bellekte de kalmaz. Next ayrılınan sayfayı gizli tuttuğu için
  gerekir. Oturum okunurken ya da okunamadığında kim olduğu bilinmez, ekrandaki korunur.
*/
export function PerAccount({ children }: { children: ReactNode }) {
  const { status, user } = useSession();
  const [owner, setOwner] = useState<string | null>(null);
  const [visit, setVisit] = useState(0);
  const current = user?.email ?? (status === "visitor" ? null : owner);
  if (current !== owner) {
    setOwner(current);
    if (owner) setVisit(visit + 1);
  }
  return <Fragment key={visit}>{children}</Fragment>;
}
