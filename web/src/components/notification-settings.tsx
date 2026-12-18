"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useSession } from "./session";
import { ButtonLink, Icon, cx } from "./ui";
import { WaveHero } from "./wave";

/*
  Bildirim ayarları. Site içi bildirimler her zaman açıktır; kullanıcı yalnızca e-posta kanalını
  kapatabilir (users.email_notifications_enabled, PATCH /me { emailNotificationsEnabled }).
  Tasarım örneği: değişiklik henüz sunucuya kaydedilmez.
*/

// Bildirim e-postası giden durumlar (plan 7.9; yönetici izinleri kararı 16 Aralık 2026)
const EMAIL_CASES = [
  "Topluluğa başvurun kabul edildiğinde ya da reddedildiğinde",
  "Kayıtlı olduğun etkinlik iptal edildiğinde",
  "Kayıtlı olduğun etkinliğin tarihi, saati ya da yeri değiştiğinde",
  "Yöneticisi olduğun toplulukta yönetici izinleri değiştiğinde",
];

export function NotificationSettings({ email }: { email: string }) {
  const { loggedIn, emailVerified } = useSession();

  return (
    <main>
      <WaveHero compact>
        <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Bildirim ayarları</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-2">
          Site içi bildirimler her zaman açık. Hangi durumlarda e-posta da gelsin, buradan seçersin.
        </p>
      </WaveHero>

      <div className="mx-auto max-w-6xl px-5 pb-24">
        <div className="max-w-2xl">
          {loggedIn ? <EmailSetting email={email} verified={emailVerified} /> : <LoginFirst />}
        </div>
      </div>
    </main>
  );
}

function LoginFirst() {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-semibold">Bildirim ayarların için giriş yap</h2>
      <p className="mt-2 text-ink-2">Ayarlar hesabına kayıtlı; giriş yapınca burada görünür.</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href="/giris" variant="primary">
          Giriş yap
        </ButtonLink>
        <ButtonLink href="/kayit" variant="ghost">
          Hesap aç
        </ButtonLink>
      </div>
    </section>
  );
}

function EmailSetting({ email, verified }: { email: string; verified: boolean }) {
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const labelId = useId();
  const descId = useId();

  const toggle = () => {
    setEnabled((v) => !v);
    setSaving(true);
    // Örnek gecikme: gerçek istek (PATCH /me) gelince kaldırılacak; hata olursa anahtar eski hâline döner.
    setTimeout(() => {
      setSaving(false);
      setNotSaved(true);
    }, 600);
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
            <span className="break-all">{email}</span> adresine gönderilir.
          </p>
        </div>
        <Switch checked={enabled} disabled={saving} onChange={toggle} labelledBy={labelId} describedBy={descId} />
      </div>

      {!verified && (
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
        <p className="mt-5 text-sm text-muted">
          Şifre sıfırlama ve e-posta doğrulama e-postaları bu ayardan etkilenmez; onları sen istediğinde gönderiyoruz.
        </p>
      </div>

      <p role="status" className="border-t border-line-2 px-6 py-4 text-sm text-muted sm:px-8">
        {saving
          ? "Kaydediliyor…"
          : notSaved
            ? "Kaydedilmedi: bu sayfa henüz sunucuya bağlı değil. Backend hazır olunca seçimin hesabına kaydedilecek."
            : "Önizleme: bu sayfa henüz sunucuya bağlı değil."}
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
      disabled={disabled}
      onClick={onChange}
      className={cx(
        "relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors disabled:cursor-wait",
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
