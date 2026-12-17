import { cx } from "./ui";

const CLUBS = [
  "Yazılım ve Bilişim",
  "Robotik",
  "Fotoğrafçılık",
  "Dağcılık ve Doğa",
  "Denizcilik",
  "Toplum Gönüllüleri",
  "Girişimcilik",
  "Tiyatro",
  "Müzik",
  "Satranç",
];
// Üst şeritteki toplulukların yaptığı işler
const ACTIVITIES = [
  "Kodlama atölyesi",
  "Doğa yürüyüşü",
  "Fotoğraf sergisi",
  "Kampüs konseri",
  "Satranç turnuvası",
  "Liman gezisi",
  "Yardım kermesi",
  "Mezun sohbeti",
  "Doğaçlama gecesi",
  "Lehim atölyesi",
];

/*
  Kayan şerit: yalnızca ziyaretçinin ana sayfasında.
  Süstür, ekran okuyucudan gizlidir. Üzerine gelince durur, hareket azaltma tercihinde hiç kaymaz.
*/
export function Ribbon() {
  return (
    <div aria-hidden className="relative h-46 overflow-hidden">
      <Band
        items={CLUBS}
        star
        className="top-14 -rotate-3 bg-berry py-3 font-display text-2xl font-semibold text-on-accent [--star:var(--color-pink)]"
      />
      <Band
        items={ACTIVITIES}
        reverse
        className="top-19 rotate-[2.5deg] bg-soft py-2.5 text-lg font-bold"
      />
    </div>
  );
}

function Band({
  items,
  star,
  reverse,
  className,
}: {
  items: string[];
  star?: boolean;
  reverse?: boolean;
  className: string;
}) {
  // İki eş yarı: animasyon yarı genişlik kayınca başa döner, ek yeri görünmez.
  const row = [...items, ...items, ...items, ...items];
  return (
    <div className={cx("group absolute -inset-x-[4%] overflow-hidden border-y-2 border-ink leading-tight", className)}>
      <div className={cx("ribbon flex w-max group-hover:[animation-play-state:paused]", reverse && "ribbon-reverse")}>
        {row.map((text, i) => (
          <span key={i} className="flex items-center gap-7 pr-7 whitespace-nowrap">
            {text}
            {star ? (
              <svg viewBox="0 0 34 34" className="size-5.5 shrink-0 fill-(--star)">
                <path d="M17 0 20 14 34 17 20 20 17 34 14 20 0 17 14 14Z" />
              </svg>
            ) : (
              <span className="size-2 shrink-0 rounded-full bg-ink" />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
