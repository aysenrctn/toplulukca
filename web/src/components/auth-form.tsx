"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "./auth-shell";
import { useSession } from "./session";
import { Icon, buttonClass, cx } from "./ui";
import { PREVIEW } from "@/config/preview";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/account";

/*
  Henüz sunucuya bağlı değil: tasarım incelemesinde (config/preview.ts) sahte oturum açılır, diğer durumda form bunu söyler.
  Doğrulama alan terk edilince yapılır; hata alanın altında görünür.
*/
type Mode = "login" | "signup" | "reset" | "newPassword";
type FieldName = "name" | "email" | "password" | "confirm";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(field: FieldName, value: string, mode: Mode, password = "") {
  const v = value.trim();
  if (field === "confirm") {
    if (!value) return "Şifreni bir kez daha yaz.";
    return value === password ? "" : "İki şifre aynı değil.";
  }
  if (field === "name") return v.length < 2 ? "Adını ve soyadını yaz." : "";
  if (field === "email") {
    if (!v) return "E-posta adresini yaz.";
    return EMAIL.test(v) ? "" : "Bu e-posta adresi eksik görünüyor. Örnek: ad@ornek.com";
  }
  if (!value) return "Şifreni yaz.";
  if (mode === "signup" || mode === "newPassword") {
    if (value.length < PASSWORD_MIN) return `Şifre en az ${PASSWORD_MIN} karakter olmalı.`;
    if (value.length > PASSWORD_MAX) return `Şifre en fazla ${PASSWORD_MAX} karakter olabilir.`;
  }
  return "";
}

const copy = {
  login: {
    title: "Giriş yap",
    lead: "Başvurularını ve kayıtlarını görmek için giriş yap.",
    submit: "Giriş yap",
  },
  signup: {
    title: "Hesap aç",
    lead: "Topluluklara başvurmak ve etkinliklere kayıt olmak için.",
    submit: "Hesabımı aç",
  },
  reset: {
    title: "Şifreni sıfırla",
    lead: "Hesabının e-posta adresini yaz, sana yeni şifre belirleme bağlantısı gönderelim.",
    submit: "Bağlantı gönder",
  },
  newPassword: {
    title: "Yeni şifre belirle",
    lead: "Bu bağlantı bir kez kullanılabilir. Yeni şifreni kaydedince giriş yapabilirsin.",
    submit: "Şifremi kaydet",
  },
};

export function AuthForm({ mode, token }: { mode: Mode; token?: string }) {
  const router = useRouter();
  const { setPreview } = useSession();
  const fields: FieldName[] =
    mode === "signup"
      ? ["name", "email", "password"]
      : mode === "login"
        ? ["email", "password"]
        : mode === "newPassword"
          ? ["password", "confirm"]
          : ["email"];

  const [values, setValues] = useState<Record<FieldName, string>>({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  // Form henüz bir sunucuya bağlı değil (Hallmark 70: sahte "gönderildi" yok)
  const [notSent, setNotSent] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // Sıfırlama token'ı bellekte tutulur; API gelince yeni şifreyle birlikte gönderilecek.
  const resetToken = useRef(token);

  // Plan 7.13: token tarayıcı geçmişinde kalmasın diye adres çubuğundan hemen silinir.
  useEffect(() => {
    if (token && window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, [token]);

  const check = (f: FieldName) => setErrors((e) => ({ ...e, [f]: validate(f, values[f], mode, values.password) }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const next = Object.fromEntries(fields.map((f) => [f, validate(f, values[f], mode, values.password)]));
    setErrors(next);
    const firstBad = fields.find((f) => next[f]);
    if (firstBad) {
      form.current?.querySelector<HTMLInputElement>(`#${firstBad}`)?.focus();
      return;
    }
    // Yeni şifre isteği token olmadan gönderilmez (API gelince body'ye eklenecek).
    if (mode === "newPassword" && !resetToken.current) return;
    setSending(true);
    // Örnek gecikme: gerçek istek gelince kaldırılacak
    setTimeout(() => {
      setSending(false);
      if (!PREVIEW || mode === "reset" || mode === "newPassword") {
        setNotSent(true);
        return;
      }
      // Yeni hesabın adresi doğrulanmamıştır (karar #11): kayıttan sonra "gelen kutuna bak" ekranı açılır.
      setPreview(mode === "signup" ? "unverified" : "member");
      if (mode === "signup") {
        router.push("/eposta-dogrula");
        return;
      }
      router.push("/");
    }, 600);
  };

  const c = copy[mode];

  return (
    <AuthShell>
      {mode === "login" || mode === "signup" ? (
        <AuthTabs mode={mode} />
      ) : (
        <h1 className="text-3xl leading-tight font-semibold">{c.title}</h1>
      )}
      <p className={cx("text-ink-2", mode === "login" || mode === "signup" ? "mt-5" : "mt-2")}>{c.lead}</p>

      <form ref={form} noValidate data-endpoint="" className="mt-8 flex flex-col gap-5" onSubmit={onSubmit}>
        {fields.includes("name") && (
          <Field
            name="name"
            label="Adın soyadın"
            autoComplete="name"
            value={values.name}
            error={errors.name}
            onChange={(v) => setValues((s) => ({ ...s, name: v }))}
            onBlur={() => check("name")}
          />
        )}
        {fields.includes("email") && (
          <Field
            name="email"
            label="E-posta"
            type="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
            hint={mode === "signup" ? "Okul e-postan olması gerekmez." : undefined}
            onChange={(v) => setValues((s) => ({ ...s, email: v }))}
            onBlur={() => check("email")}
          />
        )}
        {fields.includes("password") && (
          <Field
            name="password"
            label={mode === "newPassword" ? "Yeni şifre" : "Şifre"}
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={values.password}
            error={errors.password}
            hint={mode === "login" ? undefined : `En az ${PASSWORD_MIN} karakter.`}
            onChange={(v) => setValues((s) => ({ ...s, password: v }))}
            onBlur={() => check("password")}
          />
        )}
        {fields.includes("confirm") && (
          <Field
            name="confirm"
            label="Yeni şifre (tekrar)"
            type="password"
            autoComplete="new-password"
            value={values.confirm}
            error={errors.confirm}
            onChange={(v) => setValues((s) => ({ ...s, confirm: v }))}
            onBlur={() => check("confirm")}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {mode === "login" && (
            <Link
              href="/sifre-sifirla"
              className="inline-flex h-11 items-center text-sm font-medium text-ink-2 underline underline-offset-2"
            >
              Şifremi unuttum
            </Link>
          )}
          {/* disabled yerine aria-disabled: gönderilirken odak düğmede kalır */}
          <button
            type="submit"
            aria-disabled={sending}
            aria-busy={sending}
            className={cx(buttonClass("primary", "lg"), mode === "login" ? "min-w-36" : "w-full")}
          >
            {sending ? "Gönderiliyor…" : c.submit}
          </button>
        </div>
        {/* KVKK metninin sayfası açılınca bu not bağlantıya döner. Onay kutusu konmaz: bilgilendirme rıza değildir. */}
        {mode === "signup" && (
          <p className="text-sm text-muted">
            Kişisel verilerini nasıl işlediğimizi anlatan metnin bağlantısı yayından önce buraya eklenecek.
          </p>
        )}
        <p role="status" className="text-sm text-muted">
          {notSent
            ? mode === "newPassword"
              ? "Kaydedilmedi: bu form henüz sunucuya bağlı değil. Backend hazır olunca yeni şifren bu bağlantıyla kaydedilecek."
              : mode === "reset"
                ? "Gönderilmedi: bu form henüz sunucuya bağlı değil. Backend hazır olunca bu adrese yeni şifre bağlantısı gidecek."
                : "Gönderilmedi: bu form henüz sunucuya bağlı değil."
            : !PREVIEW || mode === "reset" || mode === "newPassword"
              ? "Önizleme: bu form henüz sunucuya bağlı değil."
              : "Önizleme: bu form henüz sunucuya bağlı değil; giriş yalnızca bu tarayıcıda taklit edilir."}
        </p>
      </form>

      {(mode === "reset" || mode === "newPassword") && (
        <p className="mt-6 text-center text-sm">
          <Link href="/giris" className="font-semibold text-ink-2 underline underline-offset-2">
            Girişe dön
          </Link>
        </p>
      )}
    </AuthShell>
  );
}

const TABS = [
  { mode: "login", href: "/giris" },
  { mode: "signup", href: "/kayit" },
] as const;

/* Giriş ve kayıt arasında geçiş: açık olan sayfanın başlığıdır, diğeri bağlantı */
function AuthTabs({ mode }: { mode: "login" | "signup" }) {
  const tab = "block border-b-2 pb-2 text-center font-display text-2xl font-semibold tracking-[-0.01em]";
  return (
    <div className="grid grid-cols-2 gap-6">
      {TABS.map((t) =>
        t.mode === mode ? (
          <h1 key={t.mode} className={cx(tab, "border-berry text-ink")}>
            {copy[t.mode].title}
          </h1>
        ) : (
          <Link
            key={t.mode}
            href={t.href}
            className={cx(tab, "border-line text-muted transition-colors hover:border-field hover:text-ink")}
          >
            {copy[t.mode].title}
          </Link>
        ),
      )}
    </div>
  );
}

/* Giriş, kayıt ve hesap bilgileri formlarının alanı; `name` aynı zamanda alanın id'sidir */
export function Field({
  name,
  label,
  hint,
  error,
  type = "text",
  value,
  onChange,
  onBlur,
  autoComplete,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const describedBy = error ? `${name}-hata` : hint ? `${name}-ipucu` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
        <span aria-hidden className="ml-0.5 text-berry">
          *
        </span>
      </label>
      <div className="relative">
        <Icon
          name={isPassword ? "lock" : type === "email" ? "mail" : "user"}
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
        />
        <input
          id={name}
          name={name}
          required
          type={isPassword && visible ? "text" : type}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cx(
            "h-12 w-full rounded-full border bg-surface pr-4 pl-12 text-base transition-[color,background-color,border-color]",
            error ? "border-no" : "border-field",
            isPassword && "pr-24",
          )}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            className="absolute top-1/2 right-0.5 h-11 -translate-y-1/2 rounded-full px-4 text-sm font-semibold text-ink-2 hover:bg-line-2"
          >
            {visible ? "Gizle" : "Göster"}
          </button>
        )}
      </div>
      {error && (
        <p id={`${name}-hata`} className="text-sm font-medium text-no">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${name}-ipucu`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
