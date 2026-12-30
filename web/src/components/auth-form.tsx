"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { AuthResult } from "./auth-result";
import { AuthShell } from "./auth-shell";
import { useSession } from "./session";
import { ButtonLink, Icon, buttonClass, cx } from "./ui";
import { PREVIEW } from "@/config/preview";
import { PRIVACY_VISIBLE } from "@/config/privacy";
import { TERMS_VISIBLE } from "@/config/terms";
import { PASSWORD_MAX, PASSWORD_MIN, nameError } from "@/lib/account";
import { api } from "@/lib/api";
import { authErrors, isDeadLink } from "@/lib/auth-errors";
import { RETURN_PARAM, safeReturnPath, withReturn } from "@/lib/return-path";
import type { UserResponse } from "@/lib/user";

/*
  Giriş, kayıt ve şifre sıfırlama. Tasarım incelemesinde (config/preview.ts) istek atılmaz, sahte oturum açılır.
  Doğrulama alan terk edilince yapılır; hata alanın altında görünür.
*/
type Mode = "login" | "signup" | "reset" | "newPassword";
type FieldName = "name" | "email" | "password" | "confirm";

const EMPTY: Record<FieldName, string> = { name: "", email: "", password: "", confirm: "" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(field: FieldName, value: string, mode: Mode, password = "") {
  const v = value.trim();
  if (field === "confirm") {
    if (!value) return "Şifreni bir kez daha yaz.";
    return value === password ? "" : "İki şifre aynı değil.";
  }
  if (field === "name") return nameError(value);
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
  const { signIn, refresh, setPreview } = useSession();
  const fields: FieldName[] =
    mode === "signup"
      ? ["name", "email", "password"]
      : mode === "login"
        ? ["email", "password"]
        : mode === "newPassword"
          ? ["password", "confirm"]
          : ["email"];

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [sending, setSending] = useState(false);
  // Belirli bir alana ait olmayan hata (ör. yanlış şifre, bağlantı yok)
  const [formError, setFormError] = useState("");
  // Şifre sıfırlamada formun yerine geçen sonuç ekranı
  const [result, setResult] = useState<ResetResult | null>(null);
  const form = useRef<HTMLFormElement>(null);
  // Sıfırlama token'ı bellekte tutulur, yalnızca yeni şifreyle birlikte istek gövdesinde gönderilir.
  const resetToken = useRef(token);

  // Plan 7.13: token tarayıcı geçmişinde kalmasın diye adres çubuğundan hemen silinir.
  useEffect(() => {
    if (token && window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, [token]);

  // Next ayrılınan sayfayı gizli tutar: geri dönünce yazılan şifre ve eski hatalar kalmasın.
  useEffect(
    () => () => {
      setValues((s) => ({ ...s, password: "", confirm: "" }));
      setErrors({});
      setFormError("");
    },
    [],
  );

  const check = (f: FieldName) => setErrors((e) => ({ ...e, [f]: validate(f, values[f], mode, values.password) }));

  const focusField = (f: FieldName) => form.current?.querySelector<HTMLInputElement>(`#${f}`)?.focus();

  const leave = () => {
    setValues(EMPTY);
    setSending(false);
    const from = new URLSearchParams(window.location.search).get(RETURN_PARAM);
    // Yeni hesabın adresi doğrulanmamıştır (karar #11): önce "gelen kutuna bak" ekranı, oradan kaldığı sayfa.
    router.push(mode === "signup" ? withReturn("/eposta-dogrula", from) : (safeReturnPath(from) ?? "/"));
  };

  const send = async () => {
    const { password } = values;
    const email = values.email.trim();
    const post = <T,>(path: string, body: object) => api<T>(path, { method: "POST", body });
    try {
      if (mode === "signup") {
        signIn(await post<UserResponse>("/auth/register", { fullName: values.name.trim(), email, password }));
        leave();
      } else if (mode === "login") {
        signIn(await post<UserResponse>("/auth/login", { email, password }));
        leave();
      } else if (mode === "reset") {
        await post("/auth/forgot-password", { email });
        setSending(false);
        setResult("sent");
      } else {
        await post("/auth/reset-password", { token: resetToken.current, password });
        setValues(EMPTY);
        setSending(false);
        setResult("saved");
        // Şifre değişince bütün oturumlar düşer; bu tarayıcıdaki de.
        void refresh();
      }
    } catch (error) {
      setSending(false);
      if (isDeadLink(error)) {
        setResult("deadLink");
        return;
      }
      const found = authErrors(error);
      setErrors(found.fields);
      setFormError(found.form);
      const bad = fields.find((f) => f !== "confirm" && found.fields[f]);
      if (bad) focusField(bad);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const next = Object.fromEntries(fields.map((f) => [f, validate(f, values[f], mode, values.password)]));
    setErrors(next);
    setFormError("");
    const firstBad = fields.find((f) => next[f]);
    if (firstBad) {
      focusField(firstBad);
      return;
    }
    // Yeni şifre isteği token olmadan gönderilmez.
    if (mode === "newPassword" && !resetToken.current) return;
    setSending(true);
    if (!PREVIEW) {
      void send();
      return;
    }
    // Tasarım incelemesi: istek atılmaz (Hallmark 70: sahte "gönderildi" de gösterilmez)
    if (mode === "reset" || mode === "newPassword") {
      setSending(false);
      setFormError("Gönderilmedi: tasarım incelemesinde istek atılmaz.");
      return;
    }
    setPreview(mode === "signup" ? "unverified" : "member");
    leave();
  };

  const c = copy[mode];

  if (result)
    return (
      <AuthShell>
        <ResetOutcome result={result} email={values.email.trim()} onRetry={() => setResult(null)} />
      </AuthShell>
    );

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
        {/* Onay kutusu konmaz: bilgilendirme rıza değildir. Metin yayımlanana kadar canlıda not görünür (config/privacy.ts). */}
        {mode === "signup" && (
          <p className="text-sm text-muted">
            {PRIVACY_VISIBLE ? (
              <Link href="/kvkk" className="font-medium text-ink-2 underline underline-offset-2">
                Kişisel verilerini nasıl işlediğimizi oku
              </Link>
            ) : (
              "Kişisel verilerini nasıl işlediğimizi anlatan metnin bağlantısı yayından önce buraya eklenecek."
            )}
          </p>
        )}
        {/* KVKK bilgilendirmesinden ayrı durur: koşullar kabul edilir, bilgilendirme yalnızca okunur. */}
        {mode === "signup" && TERMS_VISIBLE && (
          <p className="text-sm text-muted">
            Hesap açtığında{" "}
            <Link href="/kullanim-kosullari" className="font-medium text-ink-2 underline underline-offset-2">
              kullanım koşullarını
            </Link>{" "}
            kabul etmiş olursun.
          </p>
        )}
        <p role="alert" className="text-sm font-medium text-no empty:hidden">
          {formError}
        </p>
        {PREVIEW && (
          <p className="text-sm text-muted">Önizleme: istek atılmaz, giriş yalnızca bu tarayıcıda taklit edilir.</p>
        )}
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

type ResetResult = "sent" | "saved" | "deadLink";

function ResetOutcome({ result, email, onRetry }: { result: ResetResult; email: string; onRetry: () => void }) {
  if (result === "saved")
    return (
      <AuthResult icon="check" tone="ok" title="Yeni şifren kaydedildi">
        <p className="mt-2 text-ink-2">
          Güvenliğin için bütün cihazlardaki oturumların kapatıldı. Yeni şifrenle giriş yapabilirsin.
        </p>
        <ButtonLink href="/giris" variant="primary" size="lg" className="mt-8 w-full">
          Giriş yap
        </ButtonLink>
      </AuthResult>
    );

  if (result === "deadLink")
    return (
      <AuthResult icon="close" tone="no" title="Bu bağlantı artık geçerli değil">
        <p className="mt-2 text-ink-2">
          Süresi dolmuş, daha önce kullanılmış ya da yerine yeni bir bağlantı istenmiş olabilir.
        </p>
        <ButtonLink href="/sifre-sifirla" variant="primary" size="lg" className="mt-8 w-full">
          Yeni bağlantı iste
        </ButtonLink>
      </AuthResult>
    );

  // Adresin kayıtlı olup olmadığı söylenmez: backend de her iki durumda aynı yanıtı verir.
  return (
    <AuthResult icon="mail" tone="plain" title="Gelen kutuna bak">
      <p className="mt-2 text-ink-2">
        <span className="font-semibold break-all text-ink">{email}</span> adresiyle açılmış bir hesap varsa yeni şifre
        bağlantısını gönderdik. Bağlantı 1 saat geçerli.
      </p>
      <p className="mt-4 text-sm text-ink-2">
        Birkaç dakika içinde gelmezse istenmeyen klasörüne bak ya da adresi doğru yazdığını kontrol et.
      </p>
      <ButtonLink href="/giris" variant="primary" size="lg" className="mt-8 w-full">
        Girişe dön
      </ButtonLink>
      <button type="button" onClick={onRetry} className={cx(buttonClass("ghost"), "mt-2 w-full")}>
        Adresi değiştir ya da yeniden gönder
      </button>
    </AuthResult>
  );
}

const TABS = [
  { mode: "login", href: "/giris" },
  { mode: "signup", href: "/kayit" },
] as const;

const TAB = "block border-b-2 pb-2 text-center font-display text-2xl font-semibold tracking-[-0.01em]";

function TabLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cx(TAB, "border-line text-muted transition-colors hover:border-field hover:text-ink")}>
      {label}
    </Link>
  );
}

function ReturnTabLink({ href, label }: { href: string; label: string }) {
  return <TabLink href={withReturn(href, useSearchParams().get(RETURN_PARAM))} label={label} />;
}

/* Giriş ve kayıt arasında geçiş: açık olan sayfanın başlığıdır, diğeri bağlantı */
function AuthTabs({ mode }: { mode: "login" | "signup" }) {
  return (
    <div className="grid grid-cols-2 gap-6">
      {TABS.map((t) =>
        t.mode === mode ? (
          <h1 key={t.mode} className={cx(TAB, "border-berry text-ink")}>
            {copy[t.mode].title}
          </h1>
        ) : (
          // Adresteki ?donus= yalnızca tarayıcıda bilinir; o ana kadar bağlantı onsuz çalışır.
          <Suspense key={t.mode} fallback={<TabLink href={t.href} label={copy[t.mode].title} />}>
            <ReturnTabLink href={t.href} label={copy[t.mode].title} />
          </Suspense>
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
