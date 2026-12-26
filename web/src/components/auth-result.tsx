"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon, cx, type IconName } from "./ui";

/* Durumun ikonu: kendi kutusunda, metnin rengiyle (tasarım sistemi › Biçim) */
export function StateMark({ icon, tone }: { icon: IconName; tone: "plain" | "ok" | "no" }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-14 place-items-center rounded-2xl",
        tone === "ok" ? "bg-ok-soft text-ok" : tone === "no" ? "bg-no-soft text-no" : "bg-blush text-berry",
      )}
    >
      <Icon name={icon} className="size-6" />
    </span>
  );
}

/*
  Formun ya da düğmenin yerini alan sonuç ekranı (bağlantı gönderildi, doğrulandı, geçersiz…).
  Basılan düğme kalktığı için odak başlığa geçer; ekran okuyucu da sonucu böyle duyar.
*/
export function AuthResult({
  icon,
  tone,
  title,
  children,
}: {
  icon: IconName;
  tone: "plain" | "ok" | "no";
  title: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <>
      <StateMark icon={icon} tone={tone} />
      <h1 ref={heading} tabIndex={-1} className="mt-6 text-3xl leading-tight font-semibold outline-none">
        {title}
      </h1>
      {children}
    </>
  );
}
