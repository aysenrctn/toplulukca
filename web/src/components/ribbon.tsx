import { cx } from "./ui";

const STEPS = ["Keşfet", "Başvur", "Kaydol", "Takvime ekle", "Katıl", "Tanış"];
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

/*
  Kayan şerit: yalnızca ana sayfada ("page") ve giriş sayfalarının pembe yarısında ("panel").
  Süstür, ekran okuyucudan gizlidir. Üzerine gelince durur, hareket azaltma tercihinde hiç kaymaz.
*/
export function Ribbon({ variant = "page" }: { variant?: "page" | "panel" }) {
  const panel = variant === "panel";
  return (
    <div aria-hidden className={cx("relative overflow-hidden", panel ? "h-43" : "h-46")}>
      <Band
        items={CLUBS}
        star
        className={cx(
          "font-display font-semibold",
          panel
            ? "top-7 -rotate-[2.5deg] bg-berry py-2.5 text-[22px] text-on-accent [--star:var(--color-pink)]"
            : "top-14 -rotate-3 bg-sun py-3 text-[27px] [--star:#ff6f9c]",
        )}
      />
      <Band
        items={[...STEPS, ...STEPS]}
        reverse
        className={cx(
          "font-bold",
          panel ? "top-24 -rotate-[0.5deg] bg-soft py-2.5 text-base" : "top-19 rotate-[2.5deg] bg-meadow py-2.5 text-lg",
        )}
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
