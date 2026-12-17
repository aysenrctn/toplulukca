import Link from "next/link";
import { SAMPLE_STATS } from "@/mocks/stats";
import { CountUp } from "./count-up";
import { Icon, buttonClass, cx } from "./ui";
import { WaveBand } from "./wave";

const STEPS = [
  { title: "Keşfet", text: "İlgi alanına göre topluluklara göz at." },
  { title: "Başvur", text: "Hesap aç, beğendiğin topluluğa başvur." },
  { title: "Kaydol", text: "Herkese açık etkinliklere üye olmadan da kaydol." },
  { title: "Katıl", text: "Günü gelince orada ol, yeni insanlarla tanış." },
];

const AUDIENCES = [
  {
    icon: "user",
    title: "Öğrenciysen",
    text: "Toplulukları ilgi alanına göre bul, sorularını cevaplayıp başvur. Sonucu hesabından izle, etkinliğe kaydol, takvimine ekle.",
  },
  {
    icon: "users",
    title: "Topluluk yönetiyorsan",
    text: "Başvuruları tek listede karara bağla. Duyurunu herkese ya da yalnızca üyelerine yayımla, etkinlik aç, yoklama al.",
  },
] as const;

/* Ziyaretçi ana sayfasında başlığın hemen altı: sitenin ne olduğu ve kimin ne yapabildiği */
export function AboutIntro() {
  return (
    <section className="mx-auto grid max-w-6xl gap-9 px-5 pt-2 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16">
      <div>
        <h2 className="text-3xl leading-tight font-semibold sm:text-4xl">Toplulukça nedir?</h2>
        <div className="mt-3 grid max-w-[58ch] gap-3 text-lg text-ink-2">
          <p>
            Toplulukça, öğrenci topluluklarının üyelik başvurularını, duyurularını ve etkinliklerini tek yerde toplayan
            açık kaynak bir platform. Hangi toplulukların olduğunu, ne yaptıklarını ve bu hafta kampüste neler olduğunu
            buradan görürsün.
          </p>
          <p>
            Başvuru formları, mesaj grupları ve tablolar arasında dolaşmak gerekmez. Öğrenci neye başvurduğunu,
            topluluk da kimin başvurduğunu ve etkinliğe kimin geldiğini aynı yerden takip eder.
          </p>
        </div>
        <dl className="mt-6 grid gap-5 sm:grid-cols-2 sm:gap-8">
          {AUDIENCES.map((a) => (
            <div key={a.title}>
              <dt className="flex items-center gap-2 text-lg font-semibold">
                <Icon name={a.icon} className="size-5 shrink-0" />
                {a.title}
              </dt>
              <dd className="mt-1 text-ink-2">{a.text}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <dl className="grid grid-cols-3 gap-3 sm:gap-4">
          {SAMPLE_STATS.map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse justify-end gap-2 rounded-2xl bg-blush px-2 py-5 text-center">
              <dt className="text-sm font-semibold">{stat.label}</dt>
              <dd className="font-display text-3xl leading-none font-semibold text-berry tabular-nums sm:text-4xl">
                <CountUp value={stat.value} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-center text-sm text-muted">Örnek sayılar, yayında gerçekleriyle değişecek.</p>
      </div>
    </section>
  );
}

/* Tanıtımın hemen altında: nasıl katılınır. İlk adım “Keşfet”, ardından topluluk listesi gelir. */
export function StepsBand() {
  return (
    <WaveBand>
      <section>
        <h2 className="text-3xl leading-tight font-semibold text-balance sm:text-4xl lg:text-center">
          Dört adımda topluluğun içindesin
        </h2>
        {/*
          Adımlar dalgalı bir çizginin üstündeki duraklardır; dar ekranda çizgi dikey iner.
          Çizgi 4 eşit sütunun ortalarından geçer: 1. ve 3. durak altta, 2. ve 4. durak üstte.
        */}
        <ol className="relative mt-8 lg:mt-10 lg:grid lg:grid-cols-4">
          <svg
            viewBox="0 0 800 112"
            preserveAspectRatio="none"
            aria-hidden
            className="absolute inset-x-0 top-0 h-28 w-full fill-none stroke-berry/35 max-lg:hidden"
          >
            <path
              d="M100 80C180 80 220 32 300 32C380 32 420 80 500 80C580 80 620 32 700 32"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className={cx(
                "group relative flex gap-5 pb-8 last:pb-0 lg:flex-col lg:items-center lg:gap-4 lg:px-5 lg:pb-0 lg:text-center",
                i % 2 === 0 && "lg:pt-12",
              )}
            >
              <span aria-hidden className="absolute top-12 bottom-0 left-6 w-0.5 bg-berry/35 group-last:hidden lg:hidden" />
              <span
                aria-hidden
                className="relative grid size-12 shrink-0 place-items-center rounded-full bg-berry font-display text-2xl font-semibold text-on-accent tabular-nums lg:size-16 lg:text-3xl"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="text-2xl leading-tight font-semibold">{s.title}</h3>
                <p className="mt-1 max-w-[26ch] text-lg leading-snug text-ink-2">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </WaveBand>
  );
}

/* Topluluk yöneticilerine: /topluluk-ac sayfasına geçiş */
export function OpenCommunityBand() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-5 pb-20">
      <div className="flex flex-col items-start gap-7 rounded-2xl bg-berry px-6 py-8 text-on-accent sm:px-12 sm:py-11 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl leading-tight font-semibold sm:text-4xl">Bir topluluk mu yönetiyorsun?</h2>
          <p className="mt-3 max-w-[46ch] text-lg">
            Başvuruları, duyuruları ve etkinlikleri tablolardan kurtar. Alanını açalım, ilk yönetici sen ol.
          </p>
        </div>
        <Link href="/topluluk-ac" className={cx(buttonClass("outline"), "focus-visible:outline-on-accent")}>
          Topluluk aç
        </Link>
      </div>
    </section>
  );
}
