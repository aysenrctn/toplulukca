import Link from "next/link";
import { cx } from "./ui";

/*
  Logo: üç kişi ve "toplulukça" yazısı. Sembolün renkleri logonun kendisinindir, yazı metin rengini alır
  (açık zeminde `text-plum`, koyu zeminde `text-on-accent`). Sembol değişirse `app/icon.svg` de güncellenir.
*/
export function LogoArt({ className }: { className?: string }) {
  return (
    <svg viewBox="305 375 1061 171" aria-hidden className={cx("w-auto", className)}>
      <g transform="translate(295 365) scale(.2)">
        <g fill="#f39fb2">
          <circle cx="334" cy="318" r="126" />
          <circle cx="1123" cy="318" r="126" />
          <path d="M57 690C57 565 180 472 335 472C470 472 580 540 650 668C590 690 545 718 505 757C440 815 370 845 285 845C155 845 57 785 57 690Z" />
          <path d="M1397 690C1397 565 1280 472 1120 472C985 472 880 540 822 672C870 682 920 708 960 738C1040 800 1105 845 1205 845C1310 845 1397 785 1397 690Z" />
        </g>
        <g fill="#c5566d">
          <circle cx="728" cy="208" r="147" />
          <path d="M338 840C320 590 480 386 728 386C975 386 1135 590 1117 830C1055 812 1010 775 960 738C880 685 800 665 728 665C640 668 570 695 505 757C455 805 400 832 338 840Z" />
        </g>
        {/* Yan kişilerin ortadakiyle kesiştiği yerler */}
        <path
          fill="#b5425d"
          d="M338 840C328 700 380 575 460 497C545 535 610 590 650 668C590 690 545 718 505 757C455 805 400 832 338 840Z"
        />
        <path
          fill="#d0627a"
          d="M1117 830C1127 700 1085 580 998 497C920 535 860 590 822 672C870 682 920 708 960 738C1010 775 1055 812 1117 830Z"
        />
      </g>
      <g
        transform="translate(610 380) scale(.4)"
        fill="none"
        stroke="currentColor"
        strokeWidth="47"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M82 81V238Q82 296 143 296M46 131H142" />
        <circle cx="288" cy="213" r="85.5" />
        <path d="M442 385V213" />
        <circle cx="528" cy="213" r="85.5" />
        <path d="M686 51V295M991 51V295M1297 51V295" />
        <path d="M765 132V224A73.5 73.5 0 0 0 912 224V132M1070 132V224A73.5 73.5 0 0 0 1218 224V132" />
        <path d="M1434 132L1312 246M1369 218L1437 295" />
        <path d="M1630 150A85.5 85.5 0 1 0 1630 276" />
        <path strokeWidth="30" d="M1568 310L1565 340Q1606 336 1606 366C1606 398 1564 400 1540 388" />
        <circle cx="1776" cy="213" r="85.5" />
        <path d="M1862 213V295" />
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="shrink-0 text-plum" aria-label="Toplulukça ana sayfa">
      <LogoArt className="h-6 sm:h-7" />
    </Link>
  );
}
