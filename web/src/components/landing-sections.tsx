import Link from "next/link";
import { buttonClass, cx } from "./ui";
import { WaveBand } from "./wave";

const STEPS = [
  { title: "Keşfet", text: "İlgi alanına göre kulüpleri gez." },
  { title: "Başvur", text: "Hesap aç, beğendiğin kulübe başvurunu gönder." },
  { title: "Kaydol", text: "Kabul edilince etkinliklere tek tıkla kaydol." },
  { title: "Katıl", text: "Buluşmaya git, yeni insanlarla tanış." },
];

/* Ziyaretçi ana sayfasında: dört adım ve "Toplulukça nedir?" */
export function AboutBand({
  clubCount,
  categoryCount,
  eventCount,
}: {
  clubCount: number;
  categoryCount: number;
  eventCount: number;
}) {
  return (
    <WaveBand>
      <section>
        <h2 className="text-center text-3xl leading-tight font-semibold text-balance sm:text-[40px]">
          Dört adımda topluluğun içindesin
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl bg-surface px-5 py-6 text-center">
              {/* Kaçıncı adım olduğunu yıldızlar gösterir; ekran okuyucuya sırayı liste verir */}
              <span aria-hidden className="flex justify-center gap-1">
                {STEPS.map((star, n) => (
                  <svg
                    key={star.title}
                    viewBox="0 0 24 24"
                    className={cx("size-5.5", n <= i ? "fill-berry" : "fill-[#f3c9d3]")}
                  >
                    <path d="M12 2.6l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.1l-5.8 3.3 1.3-6.5L2.6 9.4l6.6-.8z" />
                  </svg>
                ))}
              </span>
              <h3 className="mt-3.5 inline-block rounded-full bg-pink px-4 py-1 text-[17px] font-semibold">{s.title}</h3>
              <p className="mt-2.5 text-ink-2">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-18 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
        <div>
          <h2 className="text-3xl leading-tight font-semibold sm:text-[40px]">Toplulukça nedir?</h2>
          <p className="mt-3.5 max-w-[54ch] text-lg text-ink-2">
            Kulüplerin üyelik başvurularını, duyurularını ve etkinliklerini tek yerde topladığı açık kaynak bir
            platform. Sen de hangi kulübe başvurduğunu, nereye kaydolduğunu tek hesaptan görürsün.
          </p>
        </div>
        <dl className="grid shrink-0 grid-cols-3 gap-3 lg:w-84">
          <Stat value={clubCount} label="kulüp" />
          <Stat value={categoryCount} label="ilgi alanı" />
          <Stat value={eventCount} label="yeni etkinlik" />
        </dl>
      </section>
    </WaveBand>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-2 rounded-2xl bg-surface px-2 py-5 text-center">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="font-display text-[40px] leading-none font-semibold text-berry tabular-nums">{value}</dd>
    </div>
  );
}

/* Topluluk yöneticilerine: /topluluk-ac sayfasına geçiş */
export function OpenCommunityBand() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-5 pb-20">
      <div className="flex flex-col items-start gap-7 rounded-2xl bg-berry px-6 py-8 text-on-accent sm:px-12 sm:py-11 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-3xl leading-tight font-semibold sm:text-[38px]">Bir topluluk mu yönetiyorsun?</h2>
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
