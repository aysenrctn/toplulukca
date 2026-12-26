"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Field } from "./auth-form";
import { MembersArea } from "./login-first";
import { useSession } from "./session";
import { Icon, buttonClass } from "./ui";
import { WaveHero } from "./wave";
import { PREVIEW } from "@/config/preview";
import { PASSWORD_MIN, nameError, passwordErrors, type PasswordValues } from "@/lib/account";
import { api } from "@/lib/api";
import { errorText, isApiError } from "@/lib/api-errors";
import type { CurrentUser } from "@/lib/types";
import { initialsOf, toCurrentUser, type UserResponse } from "@/lib/user";

/*
  Hesap bilgileri: ad (PATCH /me) ve şifre (PATCH /me/password) değiştirme, plan 7.3.
  E-posta v1'de değiştirilemez. Tasarım incelemesinde istek atılmaz, yazılar bunu söyler.
*/
const PREVIEW_NOTE = "Önizleme: sunucuya gönderilmedi.";

type Result = { ok: boolean; text: string } | null;

export function AccountDetails() {
  return (
    <main>
      <WaveHero compact>
        <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Hesap bilgileri</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-2">Adını ve şifreni buradan değiştirirsin.</p>
      </WaveHero>
      <div className="mx-auto max-w-6xl px-5 pb-24">
        <div className="max-w-2xl">
          <MembersArea title="Hesap bilgilerin için giriş yap" text="Adın ve şifren giriş yapınca buradan değiştirilir.">
            {(user) => (
              <div className="space-y-6">
                <NameForm user={user} />
                <PasswordForm email={user.email} />
              </div>
            )}
          </MembersArea>
          <p className="mt-8 text-sm">
            <Link href="/hesabim" className="font-semibold text-ink-2 underline underline-offset-2">
              Hesabıma dön
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

const card = "rounded-2xl border border-line bg-surface p-6 sm:p-8";

function NameForm({ user }: { user: CurrentUser }) {
  const { setUser, refresh } = useSession();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const problem = nameError(name);
    setError(problem);
    setResult(null);
    if (problem) return focusField(form.current, "name");
    const fullName = name.trim();
    if (fullName === user.name) return setResult({ ok: true, text: "Adın zaten böyle kayıtlı." });
    setSaving(true);
    try {
      const saved = PREVIEW
        ? { ...user, name: fullName, initials: initialsOf(fullName) }
        : toCurrentUser(await api<UserResponse>("/me", { method: "PATCH", body: { fullName } }));
      setUser(saved);
      setName(saved.name);
      setResult({ ok: true, text: PREVIEW ? `Adın bu sayfada değişti. ${PREVIEW_NOTE}` : "Adın değişti." });
    } catch (err) {
      // Oturum kapanmışsa sayfa giriş kutusuna döner.
      if (isApiError(err, "UNAUTHENTICATED")) return void refresh();
      setResult({ ok: false, text: errorText(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={card} aria-labelledby="ad-baslik">
      <h2 id="ad-baslik" className="text-xl font-semibold">
        Adın
      </h2>
      <p className="mt-1 text-sm text-ink-2">
        Başvurduğun toplulukların ve kaydolduğun etkinliklerin yöneticileri seni bu adla görür.
      </p>
      <form ref={form} noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-5">
        <Field
          name="name"
          label="Adın soyadın"
          autoComplete="name"
          value={name}
          error={error}
          onChange={setName}
          onBlur={() => setError(nameError(name))}
        />
        <div className="text-sm">
          <p className="font-semibold">E-posta</p>
          <p className="mt-0.5 break-all text-ink-2">{user.email}</p>
          <p className="mt-0.5 text-muted">E-posta adresi şimdilik değiştirilemiyor.</p>
        </div>
        <Submit busy={saving} label="Adımı kaydet" />
        <ResultNote result={result} />
      </form>
    </section>
  );
}

const EMPTY: PasswordValues = { current: "", next: "", confirm: "" };
const PASSWORD_FIELDS = ["current", "next", "confirm"] as const;

function PasswordForm({ email }: { email: string }) {
  const { refresh } = useSession();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result>(null);

  // Next ayrılınan sayfayı gizli tutar: geri dönünce yazılan şifre alanda kalmasın.
  useEffect(
    () => () => {
      setValues(EMPTY);
      setErrors(EMPTY);
      setResult(null);
    },
    [],
  );

  const field = (f: keyof PasswordValues) => ({
    name: f,
    type: "password",
    value: values[f],
    error: errors[f],
    onChange: (v: string) => setValues((s) => ({ ...s, [f]: v })),
    // Boş geçilen alan hemen hata vermez; gönderince söylenir.
    onBlur: () => setErrors((e) => ({ ...e, [f]: values[f] ? passwordErrors(values)[f] : "" })),
  });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const next = passwordErrors(values);
    setErrors(next);
    setResult(null);
    const firstBad = PASSWORD_FIELDS.find((f) => next[f]);
    if (firstBad) return focusField(form.current, firstBad);
    setSaving(true);
    try {
      if (!PREVIEW) {
        await api("/me/password", {
          method: "PATCH",
          body: { currentPassword: values.current, newPassword: values.next },
        });
      }
      setValues(EMPTY);
      setResult({
        ok: true,
        text: PREVIEW ? `Şifren değişmedi. ${PREVIEW_NOTE}` : "Şifren değişti. Diğer cihazlardaki oturumların kapandı.",
      });
    } catch (err) {
      if (isApiError(err, "UNAUTHENTICATED")) return void refresh();
      if (isApiError(err, "WRONG_CURRENT_PASSWORD")) {
        setErrors({ ...EMPTY, current: errorText(err) });
        focusField(form.current, "current");
      } else {
        setResult({ ok: false, text: errorText(err) });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={card} aria-labelledby="sifre-baslik">
      <h2 id="sifre-baslik" className="text-xl font-semibold">
        Şifren
      </h2>
      <p className="mt-1 flex gap-2.5 text-sm text-ink-2">
        <Icon name="lock" className="mt-0.5 size-4 shrink-0 text-muted" />
        Şifreni değiştirince diğer cihazlardaki oturumların kapanır, bu cihazda açık kalırsın.
      </p>
      <form ref={form} noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-5">
        {/* Şifre yöneticisi yeni şifreyi doğru hesaba kaydetsin */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <Field {...field("current")} label="Şu anki şifre" autoComplete="current-password" />
        <Field
          {...field("next")}
          label="Yeni şifre"
          autoComplete="new-password"
          hint={`En az ${PASSWORD_MIN} karakter.`}
        />
        <Field {...field("confirm")} label="Yeni şifre (tekrar)" autoComplete="new-password" />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Submit busy={saving} label="Şifremi değiştir" />
          <Link
            href="/sifre-sifirla"
            className="inline-flex h-11 items-center text-sm font-medium text-ink-2 underline underline-offset-2"
          >
            Şu anki şifremi unuttum
          </Link>
        </div>
        <ResultNote result={result} />
      </form>
    </section>
  );
}

const focusField = (form: HTMLFormElement | null, id: string) =>
  form?.querySelector<HTMLInputElement>(`#${id}`)?.focus();

/* disabled yerine aria-disabled: kaydedilirken odak düğmede kalır */
function Submit({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button type="submit" aria-disabled={busy} aria-busy={busy} className={`${buttonClass("primary")} self-start`}>
      {busy ? "Kaydediliyor…" : label}
    </button>
  );
}

/* Kutu hep sayfada durur; ekran okuyucu içine yazılanı okur */
function ResultNote({ result }: { result: Result }) {
  return (
    <p role="status" className={`text-sm font-medium empty:hidden ${result?.ok ? "text-ok" : "text-no"}`}>
      {result?.text}
    </p>
  );
}
