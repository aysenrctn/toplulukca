import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start px-5 pt-16 pb-24 sm:pt-24">
      <h1 className="text-4xl leading-[1.06] font-semibold sm:text-5xl">Bu sayfayı bulamadık</h1>
      <p className="mt-4 text-lg text-ink-2">
        Bağlantı eskimiş ya da topluluk adresi değişmiş olabilir. Topluluklar sayfasından aradığın topluluğu bulabilirsin.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/topluluklar" className={buttonClass("primary")}>
          Topluluklara git
        </Link>
        <Link href="/bu-hafta" className={buttonClass("outline")}>
          Bu hafta kampüste
        </Link>
      </div>
    </main>
  );
}
