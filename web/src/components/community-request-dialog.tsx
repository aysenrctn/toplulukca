"use client";

import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { institution } from "@/config/institution";
import type { Category } from "@/lib/types";
import { useDialogFocus, useEscape } from "./session";
import { Icon, buttonClass, categoryTint, cx } from "./ui";

/*
  Topluluk açma talebi penceresi: platform ekibinin onay vermeden önce bilmesi gerekenler, üç adımda.
  Cevapları açan sayfa tutar; pencere yanlışlıkla kapanırsa yazılanlar kaybolmaz.
  Form henüz bir sunucuya bağlı değil (backend planında talep ucu yok); uç gelince istek `onSend`den önce atılacak.
*/
export const EMPTY_REQUEST = {
  community: "",
  category: "",
  about: "",
  plans: "",
  members: "",
  link: "",
  school: institution.name,
  unit: "",
  official: "",
  founded: "",
  advisor: "",
  advisorName: "",
  advisorEmail: "",
  fullName: "",
  role: "",
  email: "",
  phone: "",
  note: "",
  confirm: "",
};
export type RequestValues = typeof EMPTY_REQUEST;
type Name = keyof RequestValues;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const THIS_YEAR = new Date().getFullYear();

const ROLES = ["Başkan", "Başkan yardımcısı", "Yönetim kurulu üyesi", "Kurucu üye", "Danışman", "Diğer"];
const OFFICIAL = [
  { value: "yes", label: "Evet, kayıtlı" },
  { value: "pending", label: "Başvurduk, bekliyoruz" },
  { value: "no", label: "Henüz değil" },
];
const ADVISOR = [
  { value: "yes", label: "Evet, var" },
  { value: "no", label: "Henüz yok" },
];

const checkEmail = (v: string) => {
  if (!v) return "E-posta adresini yaz.";
  return EMAIL.test(v) ? "" : "Bu e-posta adresi eksik görünüyor. Örnek: ad@ornek.com";
};

// Burada olmayan alanlar isteğe bağlıdır.
const RULES: Partial<Record<Name, (v: string) => string>> = {
  community: (v) => (v ? "" : "Topluluğunun adını yaz."),
  category: (v) => (v ? "" : "Bir ilgi alanı seç."),
  about: (v) => (v ? "" : "Topluluğunun ne yaptığını bir iki cümleyle yaz."),
  plans: (v) => (v ? "" : "Planladığınız en az bir etkinliği yaz."),
  members: (v) => (/^[1-9]\d{0,4}$/.test(v) ? "" : "Üye sayısını rakamla yaz. Örnek: 34"),
  school: (v) => (v ? "" : "Okulunun adını yaz."),
  official: (v) => (v ? "" : "Okuldaki kayıt durumunu seç."),
  founded: (v) =>
    /^\d{4}$/.test(v) && +v >= 1900 && +v <= THIS_YEAR ? "" : `Kuruluş yılını dört haneli yaz. Örnek: ${THIS_YEAR - 3}`,
  advisor: (v) => (v ? "" : "Danışmanınız olup olmadığını seç."),
  advisorName: (v) => (v ? "" : "Danışmanın adını ve soyadını yaz."),
  advisorEmail: checkEmail,
  fullName: (v) => (v.length < 2 ? "Adını ve soyadını yaz." : ""),
  role: (v) => (v ? "" : "Topluluktaki görevini seç."),
  email: checkEmail,
  confirm: (v) => (v ? "" : "Talebi göndermek için bunu onaylaman gerekiyor."),
};

// `fields`: adımdaki zorunlu alanlar, penceredeki sırayla (ilk hatalı alana gidilir).
const STEPS: { title: string; text: string; fields: Name[] }[] = [
  {
    title: "Topluluğun",
    text: "Önce topluluğunu tanıyalım.",
    fields: ["community", "category", "about", "plans", "members"],
  },
  {
    title: "Okulun",
    text: "Topluluğun okulla bağını doğrulamak için soruyoruz.",
    fields: ["school", "official", "founded", "advisor", "advisorName", "advisorEmail"],
  },
  {
    title: "Sen",
    text: "Talep onaylanırsa topluluğun ilk yöneticisi sen olursun.",
    fields: ["fullName", "role", "email", "confirm"],
  },
];

// İpucu ve hata alana aria-describedby ile bağlanır.
const HINTS: Partial<Record<Name, string>> = {
  plans: "Kesinleşmemiş olabilir, birkaç örnek yeter.",
  members: "Kurucular dahil.",
  advisorEmail: "Doğrulama için yazabiliriz, önceden haber ver.",
  email: "Varsa okul e-postanı yaz, doğrulaması kolay olur.",
};
const describedBy = (name: Name, error?: string) =>
  error ? `${name}-hata` : HINTS[name] ? `${name}-ipucu` : undefined;

/* Yalnızca ilgili cevap verilince sorulanlar */
function isAsked(name: Name, v: RequestValues) {
  if (name === "founded") return v.official === "yes";
  if (name === "advisorName" || name === "advisorEmail") return v.advisor === "yes";
  return true;
}

/* Cevabı değişince sorulmaz olan alanların değeri gönderilmez (ör. danışman "yok" yapılınca adı ve e-postası) */
export const askedOnly = (v: RequestValues) =>
  Object.fromEntries(
    (Object.keys(v) as Name[]).map((name) => [name, isAsked(name, v) ? v[name] : ""]),
  ) as RequestValues;

const errorOf = (name: Name, v: RequestValues) => (isAsked(name, v) && RULES[name]?.(v[name].trim())) || "";

export function CommunityRequestDialog({
  values,
  setValues,
  onClose,
  onSend,
}: {
  values: RequestValues;
  setValues: Dispatch<SetStateAction<RequestValues>>;
  onClose: () => void;
  onSend: () => void;
}) {
  useEscape(onClose);
  useScrollLock();
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box);
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<Name, string>>>({});
  const last = step === STEPS.length - 1;
  // Adımın değiştiği an: çift tıklamanın ikinci tıklaması yeni adımı göndermesin.
  const steppedAt = useRef(0);

  const set = (name: Name, value: string) => {
    setValues((s) => ({ ...s, [name]: value }));
    // Düzeltilen alanın hatası hemen kalkar
    if (errors[name]) setErrors((s) => ({ ...s, [name]: "" }));
  };

  const goTo = (next: number) => {
    steppedAt.current = performance.now();
    setStep(next);
    setErrors({});
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (performance.now() - steppedAt.current < 400) return;
    const { fields } = STEPS[step];
    const next = Object.fromEntries(fields.map((n) => [n, errorOf(n, values)]));
    setErrors(next);
    const firstBad = fields.find((n) => next[n]);
    if (firstBad) form.current?.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus();
    else if (last) onSend();
    else goTo(step + 1);
  };

  const bind = (name: Name) => ({
    id: name,
    name,
    value: values[name],
    required: !!RULES[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      set(name, e.target.value),
    // Boş alan "Devam et"e basılınca uyarılır; alan terk edilince yalnızca yazılmış olan denetlenir.
    onBlur: () => {
      if (values[name].trim()) setErrors((s) => ({ ...s, [name]: errorOf(name, values) }));
    },
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(name, errors[name]),
    className: cx(input, errors[name] ? "border-no" : "border-field"),
  });

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-ink/25 backdrop-blur-md sm:place-items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        // Varsayılan davranış odağı arkadaki sayfaya taşır; odak açan düğmeye dönmeli.
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal
        aria-labelledby="talep-baslik"
        className="flex max-h-[94svh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-surface sm:max-h-[calc(100svh-2rem)] sm:rounded-3xl"
      >
        <div className="px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id="talep-baslik" className="text-2xl leading-tight font-semibold">
              Topluluk açma talebi
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Pencereyi kapat"
              className="-mt-2 -mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-line-2"
            >
              <Icon name="close" className="size-5" />
            </button>
          </div>
          <ol className="mt-4 grid grid-cols-3 gap-2">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                aria-current={i === step ? "step" : undefined}
                className={cx(
                  "border-t-4 pt-2 text-sm font-medium transition-colors",
                  i <= step ? "border-berry" : "border-line",
                  i === step ? "text-ink" : "text-muted",
                )}
              >
                {i + 1}. {s.title}
              </li>
            ))}
          </ol>
        </div>

        <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit} className="flex min-h-0 flex-col">
          <StepBody key={step} takeFocus={step > 0} text={STEPS[step].text}>
            {step === 0 && (
              <>
                <Field name="community" label="Topluluğun adı" error={errors.community}>
                  <input {...bind("community")} maxLength={120} />
                </Field>
                <Field name="category" label="İlgi alanı" error={errors.category}>
                  <Select {...bind("category")} options={Object.keys(categoryTint) as Category[]} />
                </Field>
                <Field name="about" label="Topluluğun ne yapıyor?" error={errors.about} wide>
                  <textarea {...bind("about")} rows={2} maxLength={1000} />
                </Field>
                <Field name="plans" label="Bu dönem hangi etkinlikleri planlıyorsunuz?" error={errors.plans} wide>
                  <textarea {...bind("plans")} rows={2} maxLength={1000} />
                </Field>
                <Field name="members" label="Yaklaşık kaç üyeniz var?" error={errors.members}>
                  <input {...bind("members")} inputMode="numeric" maxLength={5} />
                </Field>
                <Field name="link" label="Web sitesi ya da sosyal medya">
                  <input {...bind("link")} maxLength={200} />
                </Field>
              </>
            )}

            {step === 1 && (
              <>
                <Field name="school" label="Okul" error={errors.school}>
                  <input {...bind("school")} autoComplete="organization" maxLength={160} />
                </Field>
                <Field name="unit" label="Fakülte ya da bölüm">
                  <input {...bind("unit")} maxLength={160} />
                </Field>
                <Choice
                  name="official"
                  legend="Topluluk okulda resmî olarak kayıtlı mı?"
                  options={OFFICIAL}
                  value={values.official}
                  error={errors.official}
                  onChange={(v) => set("official", v)}
                />
                {isAsked("founded", values) && (
                  <Field name="founded" label="Kuruluş yılı" error={errors.founded}>
                    <input {...bind("founded")} inputMode="numeric" maxLength={4} />
                  </Field>
                )}
                <Choice
                  name="advisor"
                  legend="Danışman öğretim elemanınız var mı?"
                  options={ADVISOR}
                  value={values.advisor}
                  error={errors.advisor}
                  onChange={(v) => set("advisor", v)}
                />
                {isAsked("advisorName", values) && (
                  <>
                    <Field name="advisorName" label="Danışmanın adı soyadı" error={errors.advisorName}>
                      <input {...bind("advisorName")} maxLength={120} />
                    </Field>
                    <Field name="advisorEmail" label="Danışmanın e-postası" error={errors.advisorEmail}>
                      <input {...bind("advisorEmail")} type="email" maxLength={254} />
                    </Field>
                  </>
                )}
              </>
            )}

            {last && (
              <>
                <Field name="fullName" label="Adın soyadın" error={errors.fullName}>
                  <input {...bind("fullName")} autoComplete="name" maxLength={120} />
                </Field>
                <Field name="role" label="Topluluktaki görevin" error={errors.role}>
                  <Select {...bind("role")} options={ROLES} />
                </Field>
                <Field name="email" label="E-posta" error={errors.email}>
                  <input {...bind("email")} type="email" autoComplete="email" maxLength={254} />
                </Field>
                <Field name="phone" label="Telefon">
                  <input {...bind("phone")} type="tel" autoComplete="tel" maxLength={20} />
                </Field>
                <Field name="note" label="Eklemek istediğin bir şey" wide>
                  <textarea {...bind("note")} rows={2} maxLength={1000} />
                </Field>
                <div className="sm:col-span-2">
                  <label className="flex min-h-11 items-start gap-3 py-2">
                    <input
                      type="checkbox"
                      name="confirm"
                      required
                      checked={values.confirm === "yes"}
                      onChange={(e) => set("confirm", e.target.checked ? "yes" : "")}
                      aria-invalid={!!errors.confirm}
                      aria-describedby={describedBy("confirm", errors.confirm)}
                      className="mt-0.5 size-5 shrink-0 accent-berry"
                    />
                    Bu topluluğu temsil etmeye yetkiliyim ve verdiğim bilgiler doğru.
                  </label>
                  <ErrorText name="confirm" error={errors.confirm} />
                  <p className="mt-2 text-sm text-muted">
                    Bilgilerin yalnızca bu talebi değerlendirmek için kullanılır. Önizleme: bu form henüz sunucuya
                    bağlı değil.
                  </p>
                </div>
              </>
            )}
          </StepBody>

          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-8">
            <button
              type="button"
              onClick={() => (step === 0 ? onClose() : goTo(step - 1))}
              className={cx(buttonClass("ghost"), "-ml-5")}
            >
              {step === 0 ? "Vazgeç" : "Geri"}
            </button>
            <button type="submit" className={buttonClass("primary")}>
              {last ? "Talebi gönder" : "Devam et"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/*
  Adımın kaydırılabilir gövdesi. Adım değişince odak başa gelir, ekran okuyucu yeni adımı okur.
  En az yükseklik adımlar arasında pencerenin boyu oynamasın diyedir; kısa ekranda küçülür, yoksa düğmeler kesilir.
*/
function StepBody({ takeFocus, text, children }: { takeFocus: boolean; text: string; children: ReactNode }) {
  const lead = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (takeFocus) lead.current?.focus();
  }, [takeFocus]);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:min-h-[min(30rem,calc(100svh-15rem))] sm:px-8">
      <p ref={lead} tabIndex={-1} className="text-ink-2 outline-none">
        {text}
      </p>
      <div className="mt-5 grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/* Pencere açıkken arkadaki sayfa kaymaz; kaydırma çubuğunun yeri korunur ki sayfa oynamasın. */
function useScrollLock() {
  useEffect(() => {
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    root.style.paddingRight = `${gap}px`;
    return () => {
      root.style.overflow = "";
      root.style.paddingRight = "";
    };
  }, []);
}

const input =
  "min-h-12 w-full resize-none rounded-xl border bg-surface px-4 py-3 text-base font-normal transition-[border-color]";

function Field({
  name,
  label,
  error,
  wide,
  children,
}: {
  name: Name;
  label: string;
  error?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", wide && "sm:col-span-2")}>
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
        {!RULES[name] && <span className="font-normal text-muted"> (isteğe bağlı)</span>}
      </label>
      {children}
      <ErrorText name={name} error={error} />
      {HINTS[name] && !error && (
        <p id={`${name}-ipucu`} className="text-sm text-muted">
          {HINTS[name]}
        </p>
      )}
    </div>
  );
}

function ErrorText({ name, error }: { name: Name; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${name}-hata`} className="text-sm font-medium text-no">
      {error}
    </p>
  );
}

function Select({ options, ...props }: React.ComponentProps<"select"> & { options: string[] }) {
  return (
    <select {...props}>
      <option value="" disabled>
        Seç
      </option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

function Choice({
  name,
  legend,
  options,
  value,
  error,
  onChange,
}: {
  name: Name;
  legend: string;
  options: { value: string; label: string }[];
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="min-w-0 sm:col-span-2" aria-describedby={error ? `${name}-hata` : undefined}>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2 max-sm:flex-col">
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-4 transition-[background-color,border-color]",
              value === o.value ? "border-berry bg-blush" : error ? "border-no" : "border-field hover:border-ink-2",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              required
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="size-4.5 shrink-0 accent-berry"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && <div className="h-1.5" />}
      <ErrorText name={name} error={error} />
    </fieldset>
  );
}
