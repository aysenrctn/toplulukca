"use client";

import Link from "next/link";
import { useNeedsVerification } from "./session";
import { Icon, buttonClass, cx } from "./ui";

/*
  E-posta adresini doğrulamamış kullanıcıya her sayfada, üst menünün altında görünen uyarı (karar #11).
  Kapatılamaz: adres doğrulanınca kendiliğinden kalkar.
*/
export function VerifyNotice() {
  const needsVerification = useNeedsVerification();
  if (!needsVerification) return null;
  return (
    <div role="status" className="border-t border-wait/20 bg-wait-soft">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm">
        <p className="flex min-w-0 flex-1 items-start gap-2 text-ink">
          <Icon name="mail" className="mt-0.5 size-4 shrink-0 text-wait" />
          <span>
            <span className="font-semibold">E-posta adresini doğrula.</span> Doğrulayana kadar topluluklara başvuramaz
            ve etkinliklere kayıt olamazsın.
          </span>
        </p>
        <Link
          href="/eposta-dogrula"
          className="inline-flex h-9 items-center rounded-full px-3 font-semibold text-ink underline underline-offset-2 hover:bg-wait/10 max-sm:-ml-3"
        >
          Doğrulama e-postası
        </Link>
      </div>
    </div>
  );
}

/* E-postası doğrulanmamış kullanıcı başvuru ve kayıt yapamaz (karar #11; backend 403 EMAIL_NOT_VERIFIED) */
export function VerifyFirst({ action, compact }: { action: string; compact?: boolean }) {
  if (compact)
    return (
      <Link href="/eposta-dogrula" className={buttonClass("outline", "md")}>
        E-postanı doğrula
      </Link>
    );
  return (
    <div>
      <button type="button" aria-disabled className={cx(buttonClass("outline", "lg"), "w-full")}>
        Önce e-postanı doğrula
      </button>
      <p className="mt-2.5 text-sm text-ink-2">
        {action} için e-posta adresini doğrulaman gerekiyor.{" "}
        <Link href="/eposta-dogrula" className="font-semibold text-ink underline underline-offset-2">
          Doğrulama e-postası
        </Link>
      </p>
    </div>
  );
}
