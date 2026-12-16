"use client";

import { useRef, useState } from "react";
import type { Category, Tint } from "@/lib/types";
import { buttonClass, categoryTint, cx, tintBg } from "./ui";
import { WaveBand, WaveHero } from "./wave";

const AUDIENCES: { name: string; tint: Tint; text: string }[] = [
  { name: "Öğrenci kulüpleri", tint: "pink", text: "Dönem başı yüzlerce başvuruyu tek listede karara bağla." },
  { name: "Teknoloji toplulukları", tint: "lilac", text: "Atölye kontenjanı dolduğu anda kayıt kendiliğinden kapansın." },
  { name: "Gönüllü ekipler", tint: "coral", text: "Kimin gerçekten geldiğini yoklamayla takip et." },
  { name: "Yeni kurulanlar", tint: "sage", text: "Kampüse yeni gelenler seni keşfet sayfasından bulsun." },
];

type Row = { name: string; status: string; tint: Tint };

// Satırlar ÖRNEK VERİDİR: özelliğin nasıl göründüğünü anlatır, gerçek kişi ya da kayıt değildir.
const FEATURES: { title: string; short: string; long: string; rows: Row[] }[] = [
  {
    title: "Başvurular",
    short: "Tek listede kabul et ya da reddet.",
    long: "Bekleyen başvurular tarih sırasıyla gelir. Karar verdiğinde başvuran kişi hesabında ve e-postasında görür.",
    rows: [
      { name: "Deniz A.", status: "Bekliyor", tint: "butter" },
      { name: "Mert Y.", status: "Kabul edildi", tint: "sage" },
      { name: "Selin T.", status: "Bekliyor", tint: "butter" },
    ],
  },
  {
    title: "Duyurular",
    short: "Herkese ya da yalnızca üyelere.",
    long: "Her duyuru için kimin göreceğini seçersin. Yayından kaldırdığın duyuru hiçbir görünümde kalmaz.",
    rows: [
      { name: "Yürüyüşte kat kat giyin", status: "Herkese açık", tint: "sage" },
      { name: "Buluşma noktası değişti", status: "Üyelere özel", tint: "coral" },
    ],
  },
  {
    title: "Etkinlikler",
    short: "Tarih, yer ve kontenjan.",
    long: "Yüz yüze ya da çevrim içi etkinlik aç. Kontenjan dolunca kayıt kendiliğinden kapanır; iptal edersen kayıtlılar haber alır.",
    rows: [
      { name: "Git ve GitHub Atölyesi", status: "48/60", tint: "butter" },
      { name: "Kapıdağ Yürüyüşü", status: "Dolu", tint: "coral" },
      { name: "Tanışma toplantısı", status: "Geçmiş", tint: "sand" },
    ],
  },
  {
    title: "Yoklama",
    short: "Kim kaydoldu, kim geldi.",
    long: "Etkinlik günü ya da sonrasında katılanları işaretle. Kayıt ve katılım sayıları ayrı görünür.",
    rows: [
      { name: "Ayşe D.", status: "Katıldı", tint: "sage" },
      { name: "Burak Ş.", status: "Gelmedi", tint: "coral" },
      { name: "Can Ö.", status: "Katıldı", tint: "sage" },
    ],
  },
  {
    title: "Birden çok yönetici",
    short: "Yetkiyi paylaş.",
    long: "Topluluğuna başka yöneticiler ekle. Her yönetici yalnızca kendi topluluğunun verisini görür.",
    rows: [
      { name: "Elif Y.", status: "Yönetici", tint: "butter" },
      { name: "Okan E.", status: "Yönetici", tint: "butter" },
      { name: "Ece A.", status: "Üye", tint: "sand" },
    ],
  },
  {
    title: "Bildirimler",
    short: "Üyelerin haberdar kalsın.",
    long: "Başvuru kararı, iptal ve önemli tarih ya da yer değişikliği ilgili kişilere platformda ve e-postayla gider.",
    rows: [
      { name: "Başvurun kabul edildi", status: "Bugün", tint: "sage" },
      { name: "Etkinlik iptal edildi", status: "Dün", tint: "coral" },
    ],
  },
];

const START = [
  { title: "Talep gönder", text: "Topluluğunun adını ve ne yaptığını aşağıdaki formdan yaz." },
  { title: "Alanın açılır", text: "Platform ekibi topluluk alanını açar ve seni ilk yönetici olarak atar." },
  { title: "İlk etkinliğini yayımla", text: "Sayfanı tamamla, bir duyuru ve bir etkinlik paylaş, başvuruları almaya başla." },
];

const FAQ = [
  {
    q: "Toplulukça ücretli mi?",
    a: "Toplulukça açık kaynak bir proje. Pilot döneminde topluluklardan ücret alınmıyor; sonraki kullanım koşulları pilot bittiğinde paylaşılacak.",
  },
  {
    q: "Başka bir topluluğun yöneticisi bizim üyelerimizi görebilir mi?",
    a: "Hayır. Her yönetici yalnızca kendi topluluğunun başvurularını, üyelerini ve katılım listelerini görür.",
  },
  {
    q: "Üyelerin hesap açması gerekiyor mu?",
    a: "Topluluk sayfanı ve herkese açık etkinliklerini herkes hesapsız görür. Başvurmak ve etkinliğe kaydolmak için hesap gerekir.",
  },
  {
    q: "Mobil uygulama var mı?",
    a: "İlk sürüm tarayıcıda çalışır ve telefonda da rahat kullanılır. Mobil uygulama pilot sonrasında gelecek.",
  },
  {
    q: "Aidat ya da bilet ücreti alabilir miyim?",
    a: "İlk sürümde ödeme alma yok. Toplulukça şimdilik başvuru, duyuru ve etkinlik işlerine odaklanıyor.",
  },
];

const heading = "text-3xl leading-tight font-semibold sm:text-[40px]";

/* Topluluk açma tanıtımı: kimler için, neler yapılır, nasıl başlanır, talep formu */
export function OpenCommunityView() {
  return (
    <main>
      <WaveHero>
        <h1 className="max-w-3xl text-[38px] leading-[1.06] font-semibold sm:text-5xl lg:text-[62px]">
          Başvuruları, duyuruları ve etkinlikleri tablolardan kurtar
        </h1>
        <p className="mt-5 max-w-[50ch] text-lg text-ink-2 sm:text-xl">
          Toplulukça, öğrenci kulüplerinin ve gönüllü ekiplerin günlük işini tek sayfada toplar. Üyelerin de neye
          başvurduğunu ve nereye kaydolduğunu tek yerden görür.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          <a href="#talep" className={buttonClass("primary")}>
            Topluluk açma talebi gönder
          </a>
          <a href="#ozellikler" className={buttonClass("outline")}>
            Neler yapabildiğine bak
          </a>
        </div>
      </WaveHero>

      <section className="mx-auto max-w-6xl px-5">
        <h2 className={heading}>Kimler kullanabilir</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCES.map((a) => (
            <li key={a.name} className="rounded-2xl border border-line p-5.5">
              <h3 className={cx("inline-block rounded-full px-3.5 py-1 font-sans text-sm font-semibold", tintBg[a.tint])}>
                {a.name}
              </h3>
              <p className="mt-3 text-ink-2">{a.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <Features />

      <div className="mt-11">
        <WaveBand>
          <section>
            <h2 className={heading}>Nasıl başlarsın</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {START.map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-surface p-6.5">
                  <span
                    aria-hidden
                    className="grid size-11 place-items-center rounded-full bg-berry font-display text-xl font-semibold text-on-accent"
                  >
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-[22px] leading-tight font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>
        </WaveBand>
      </div>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 pt-5 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <h2 className={heading}>Sık sorulanlar</h2>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} className="group">
              <summary className="flex list-none items-center justify-between gap-4 py-4.5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg
                  viewBox="0 0 24 24"
                  className="size-5 shrink-0 fill-none stroke-berry stroke-2"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M5 12h14" />
                  <path d="M12 5v14" className="group-open:hidden" />
                </svg>
              </summary>
              <p className="max-w-prose pr-9 pb-5 text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="talep" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid gap-8 rounded-2xl border border-line px-5 py-7 sm:p-12 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
          <div>
            <h2 className="text-3xl leading-tight font-semibold sm:text-4xl">Topluluk açma talebi</h2>
            <p className="mt-3 text-[17px] text-ink-2">
              Talebini platform ekibi inceler ve sana <span className="whitespace-nowrap">e-postayla</span> döner.
            </p>
          </div>
          <RequestForm />
        </div>
      </section>
    </main>
  );
}

function Features() {
  const [selected, setSelected] = useState(0);
  const current = FEATURES[selected];
  return (
    <section id="ozellikler" className="mx-auto max-w-6xl px-5 pt-20">
      <h2 className={heading}>Neler yapabilirsin</h2>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div role="group" aria-label="Özellikler" className="grid grid-cols-2 gap-3">
          {FEATURES.map((f, i) => (
            <button
              key={f.title}
              type="button"
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
              className={cx(
                "min-w-0 rounded-2xl border px-4.5 py-4 text-start transition-[background-color,border-color]",
                i === selected ? "border-berry bg-blush" : "border-line bg-surface hover:border-ink-2",
              )}
            >
              <span className="block text-[17px] font-semibold">{f.title}</span>
              <span className="mt-1 block text-sm leading-snug text-ink-2">{f.short}</span>
            </button>
          ))}
        </div>
        <div aria-live="polite" className="min-h-85 rounded-2xl bg-pink p-5 sm:p-7.5">
          <h3 className="text-[26px] leading-tight font-semibold">{current.title}</h3>
          <p className="mt-2 text-[17px] text-ink-2">{current.long}</p>
          <ul className="mt-5.5 grid gap-2">
            {current.rows.map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-4 py-3">
                <span className="font-medium">{r.name}</span>
                <span className={cx("shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold", tintBg[r.tint])}>
                  {r.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

type FieldName = "community" | "email" | "about";
const ORDER: FieldName[] = ["community", "email", "about"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(field: FieldName, value: string) {
  const v = value.trim();
  if (field === "community") return v ? "" : "Topluluğunun adını yaz.";
  if (field === "about") return v ? "" : "Topluluğunun ne yaptığını bir iki cümleyle yaz.";
  if (!v) return "E-posta adresini yaz.";
  return EMAIL.test(v) ? "" : "Bu e-posta adresi eksik görünüyor. Örnek: ad@ornek.com";
}

/*
  Form henüz bir sunucuya bağlı değil: backend planında topluluk açma talebi ucu yok,
  topluluğu platform yöneticisi açıyor. Bu yüzden başarı mesajı verilmez (MASTER.md: sahte "gönderildi" yok).
*/
function RequestForm() {
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Record<FieldName, string>>({ community: "", email: "", about: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [notSent, setNotSent] = useState(false);

  const bind = (name: FieldName) => ({
    id: name,
    name,
    required: true,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setNotSent(false);
      setValues((s) => ({ ...s, [name]: e.target.value }));
    },
    onBlur: () => setErrors((s) => ({ ...s, [name]: validate(name, values[name]) })),
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-hata` : undefined,
    className: cx(input, errors[name] ? "border-no" : "border-field"),
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = Object.fromEntries(ORDER.map((f) => [f, validate(f, values[f])]));
    setErrors(next);
    const firstBad = ORDER.find((f) => next[f]);
    if (firstBad) form.current?.querySelector<HTMLElement>(`#${firstBad}`)?.focus();
    setNotSent(!firstBad);
  };

  return (
    <form ref={form} noValidate data-endpoint="" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field name="community" label="Topluluk adı" error={errors.community}>
        <input {...bind("community")} maxLength={120} />
      </Field>
      <Field name="category" label="İlgi alanı">
        <select id="category" name="category" className={cx(input, "border-field")}>
          {(Object.keys(categoryTint) as Category[]).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field name="email" label="E-posta" error={errors.email} wide>
        <input {...bind("email")} type="email" autoComplete="email" />
      </Field>
      <Field name="about" label="Topluluğun ne yapıyor?" error={errors.about} wide>
        <textarea {...bind("about")} rows={3} maxLength={1000} />
      </Field>
      <div className="sm:col-span-2">
        <button type="submit" className={buttonClass("primary")}>
          Talebi gönder
        </button>
        <p role="status" className="mt-3 text-xs text-muted">
          {notSent
            ? "Gönderilmedi: bu form henüz sunucuya bağlı değil. Bağlandığında talebin platform ekibine iletilecek."
            : "Önizleme: bu form henüz sunucuya bağlı değil."}
        </p>
      </div>
    </form>
  );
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
  name: string;
  label: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", wide && "sm:col-span-2")}>
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-hata`} className="text-sm font-medium text-no">
          {error}
        </p>
      )}
    </div>
  );
}
