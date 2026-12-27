"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { MembersArea } from "./login-first";
import { useSession } from "./session";
import { Icon, cx } from "./ui";
import { WaveHero } from "./wave";
import { PREVIEW } from "@/config/preview";
import { api } from "@/lib/api";
import { errorText } from "@/lib/api-errors";
import type { CurrentUser } from "@/lib/types";
import { toCurrentUser, type UserResponse } from "@/lib/user";

/*
  Bildirim ayarları. Site içi bildirimler her zaman açıktır; kullanıcı yalnızca e-posta kanalını
  kapatabilir (users.email_notifications_enabled, PATCH /me { emailNotificationsEnabled }).
  Tasarım incelemesinde (config/preview.ts) istek atılmaz.
*/

// Bildirim e-postası giden durumlar (plan 7.9; yönetici izinleri kararı 16 Aralık 2026)
const EMAIL_CASES = [
  "Topluluğa başvurun kabul edildiğinde ya da reddedildiğinde",
  "Kayıtlı olduğun etkinlik iptal edildiğinde",
  "Kayıtlı olduğun etkinliğin tarihi, saati ya da yeri değiştiğinde",
  "Yöneticisi olduğun toplulukta yönetici izinleri değiştiğinde",
];

export function NotificationSettings() {
  return (
    <main>
      <WaveHero compact>
        <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Bildirim ayarları</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-2">
          Site içi bildirimler her zaman açık. E-posta da gelsin mi, buradan seçersin.
        </p>
      </WaveHero>

      {/* Başlıkla aynı hizada; sağda ayarın neyi kapsadığını anlatan kısa not */}
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-24 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <div className="min-w-0">
          <MembersArea title="Bildirim ayarların için giriş yap" text="Ayarlar hesabına kayıtlı; giriş yapınca burada görünür.">
            {(user) => <EmailSetting user={user} />}
          </MembersArea>
        </div>
        <SettingsNote />
      </div>
    </main>
  );
}

function SettingsNote() {
  return (
    <aside className="rounded-2xl bg-soft p-6 text-sm text-ink-2 lg:self-start">
      <h2 className="text-base font-semibold text-ink">Bilmen gerekenler</h2>
      <ul className="mt-3 space-y-3">
        <li className="flex gap-2.5">
          <Icon name="bell" className="mt-0.5 size-4 shrink-0 text-muted" />
          Site içi bildirimler her zaman açık; e-postayı kapatsan da zil simgesinde görürsün.
        </li>
        <li className="flex gap-2.5">
          <Icon name="lock" className="mt-0.5 size-4 shrink-0 text-muted" />
          Şifre sıfırlama ve e-posta doğrulama e-postaları bu ayardan etkilenmez; onları sen istediğinde gönderiyoruz.
        </li>
      </ul>
    </aside>
  );
}

function EmailSetting({ user }: { user: CurrentUser }) {
  const { setUser } = useSession();
  // Kaydedilirken seçilen değer; yanıt gelince hesaptaki değer geçerli olur, hatada anahtar kendiliğinden geri döner.
  const [next, setNext] = useState<boolean | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  // Next ayrılınan sayfayı gizli tutar; dönünce eski sonuç yazısı durmasın.
  useEffect(() => () => setResult(null), []);
  const saving = next !== null;
  const enabled = next ?? user.emailNotifications;
  const labelId = useId();
  const descId = useId();

  const toggle = async () => {
    const wanted = !user.emailNotifications;
    setNext(wanted);
    setResult(null);
    try {
      setUser(
        PREVIEW
          ? { ...user, emailNotifications: wanted }
          : toCurrentUser(await api<UserResponse>("/me", { method: "PATCH", body: { emailNotificationsEnabled: wanted } })),
      );
      const done = wanted ? "E-posta bildirimleri açıldı." : "E-posta bildirimleri kapatıldı.";
      setResult({ ok: true, text: PREVIEW ? `${done} Önizleme: sunucuya gönderilmedi.` : done });
    } catch (error) {
      setResult({ ok: false, text: `Kaydedilmedi. ${errorText(error)}` });
    } finally {
      setNext(null);
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <div className="flex items-start gap-4 p-6 sm:p-8">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-blush text-berry">
          <Icon name="mail" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={labelId} className="text-xl font-semibold">
            E-posta bildirimleri
          </h2>
          <p id={descId} className="mt-1 text-sm text-ink-2">
            <span className="break-all">{user.email}</span> adresine {enabled ? "gönderilir" : "gönderilmez"}.
          </p>
        </div>
        <Switch checked={enabled} disabled={saving} onChange={() => void toggle()} labelledBy={labelId} describedBy={descId} />
      </div>

      {!user.emailVerified && (
        <div className="mx-6 mb-6 rounded-xl bg-wait-soft px-4 py-3 text-sm sm:mx-8">
          <p className="font-semibold text-ink">Adresin doğrulanmadığı için şu an e-posta gönderemiyoruz.</p>
          <p className="mt-1 text-ink-2">
            Doğrulayınca bu ayara göre e-posta almaya başlarsın.{" "}
            <Link href="/eposta-dogrula" className="font-semibold text-ink underline underline-offset-2">
              Doğrulama e-postası
            </Link>
          </p>
        </div>
      )}

      <div className="border-t border-line-2 px-6 py-5 sm:px-8">
        <p className={cx("text-sm font-semibold", !enabled && "text-ink-2")}>
          {enabled ? "Şu durumlarda e-posta gönderiyoruz:" : "Bu durumlarda yalnızca site içi bildirim alırsın:"}
        </p>
        <ul className="mt-3 space-y-2 text-sm text-ink-2">
          {EMAIL_CASES.map((c) => (
            <li key={c} className="flex gap-2.5">
              <Icon name={enabled ? "check" : "bell"} className={cx("mt-0.5 size-4 shrink-0", enabled ? "text-ok" : "text-muted")} />
              {c}
            </li>
          ))}
        </ul>
      </div>

      <p
        role="status"
        className={cx(
          "border-t border-line-2 px-6 py-4 text-sm sm:px-8",
          result && !result.ok ? "font-medium text-no" : "text-ink-2",
        )}
      >
        {saving ? "Kaydediliyor…" : (result?.text ?? "Değiştirdiğinde hemen kaydedilir.")}
      </p>
    </section>
  );
}

/* Açma/kapama anahtarı: adı başlıktan (aria-labelledby), durumu aria-checked ile okunur */
function Switch({
  checked,
  disabled,
  onChange,
  labelledBy,
  describedBy,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  labelledBy: string;
  describedBy: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // disabled yerine aria-disabled: kaydedilirken odak anahtarda kalır
      aria-disabled={disabled}
      onClick={disabled ? undefined : onChange}
      className={cx(
        "relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors aria-disabled:cursor-wait",
        checked ? "border-berry bg-berry" : "border-field bg-line-2",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "size-6 rounded-full bg-surface shadow-sm transition-transform",
          checked ? "translate-x-7" : "translate-x-1",
        )}
      />
    </button>
  );
}
