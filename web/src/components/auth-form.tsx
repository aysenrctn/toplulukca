"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "./auth-shell";
import { useSession } from "./session";
import { buttonClass, cx } from "./ui";

/*
  Tasarım örneği: gönderince sahte oturum açılır. API gelince gerçek istek atılacak.
  Doğrulama alan terk edilince yapılır; hata alanın altında görünür.
*/
type Mode = "login" | "signup" | "reset" | "newPassword";
type FieldName = "name" | "email" | "password" | "confirm";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Backend sınırı: şifre 8–128 karakter.
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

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
    lead: "Kulüplere başvurmak ve etkinliklere kayıt olmak için.",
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
  const { setLoggedIn } = useSession();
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
      if (mode === "reset" || mode === "newPassword") {
        setNotSent(true);
        return;
      }
      setLoggedIn(true);
      router.push("/");
    }, 600);
  };

  const c = copy[mode];

  return (
    <AuthShell>
      <h1 className="text-[34px] leading-tight font-semibold">{c.title}</h1>
      <p className="mt-2 text-ink-2">{c.lead}</p>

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
        {mode === "login" && (
          <p className="-mt-2 text-end text-sm">
            <Link href="/sifre-sifirla" className="font-semibold text-ink-2 underline underline-offset-2">
              Şifremi unuttum
            </Link>
          </p>
        )}
        <button
          type="submit"
          disabled={sending}
          aria-busy={sending}
          className={cx(buttonClass("primary", "lg"), "w-full")}
        >
          {sending ? "Gönderiliyor…" : c.submit}
        </button>
        <p role="status" className="text-xs text-muted">
          {notSent
            ? mode === "newPassword"
              ? "Kaydedilmedi: bu form henüz sunucuya bağlı değil. Backend hazır olunca yeni şifren bu bağlantıyla kaydedilecek."
              : "Gönderilmedi: bu form henüz sunucuya bağlı değil. Backend hazır olunca bu adrese yeni şifre bağlantısı gidecek."
            : mode === "reset" || mode === "newPassword"
              ? "Önizleme: bu form henüz sunucuya bağlı değil."
              : "Önizleme: bu form henüz sunucuya bağlı değil; giriş yalnızca bu tarayıcıda taklit edilir."}
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-ink-2">
        {mode === "signup" ? (
          <>
            Zaten hesabın var mı?{" "}
            <Link href="/giris" className="font-semibold text-berry underline underline-offset-2">
              Giriş yap
            </Link>
          </>
        ) : mode === "login" ? (
          <>
            Hesabın yok mu?{" "}
            <Link href="/kayit" className="font-semibold text-berry underline underline-offset-2">
              Hesap aç
            </Link>
          </>
        ) : (
          <Link href="/giris" className="font-semibold text-ink-2 underline underline-offset-2">
            Girişe dön
          </Link>
        )}
      </p>
    </AuthShell>
  );
}

function Field({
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
  name: FieldName;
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
            "h-12 w-full rounded-xl border px-3.5 text-base transition-[color,background-color,border-color]",
            error ? "border-no" : "border-field",
            isPassword && "pr-24",
          )}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            className="absolute top-1/2 right-1.5 h-9 -translate-y-1/2 rounded-lg px-3 text-sm font-semibold text-ink-2 hover:bg-line-2"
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
        <p id={`${name}-ipucu`} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
