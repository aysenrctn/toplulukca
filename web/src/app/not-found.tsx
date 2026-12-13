import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start px-5 pt-16 pb-24 sm:pt-24">
      <span aria-hidden className="relative h-10 w-16">
        <span className="absolute top-0 left-0 size-10 rounded-full bg-berry" />
        <span className="absolute top-0 left-6 size-10 rounded-full bg-peach mix-blend-multiply" />
      </span>
      <h1 className="mt-6 text-4xl font-medium sm:text-5xl">Bu sayfayı bulamadık</h1>
      <p className="mt-4 text-lg text-ink-2">
        Bağlantı eskimiş ya da kulüp adresi değişmiş olabilir. Kulüpler sayfasından aradığın kulübü bulabilirsin.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/" className={buttonClass("primary")}>
          Kulüplere git
        </Link>
        <Link href="/bu-hafta" className={buttonClass("outline")}>
          Bu hafta kampüste
        </Link>
      </div>
    </main>
  );
}
