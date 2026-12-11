import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm">
          <p className="font-display text-lg font-semibold text-berry">toplulukça</p>
          <p className="mt-2 text-sm text-ink-2">
            Bandırma Onyedi Eylül Üniversitesi öğrenci kulüpleri için açık kaynak bir platform.
          </p>
          <p className="mt-3 text-xs text-muted">Gizlilik ve KVKK aydınlatma metni yayından önce eklenecek.</p>
        </div>
        <nav aria-label="Alt menü" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-ink-2">
          <Link href="/kulupler" className="hover:text-ink">
            Kulüpler
          </Link>
          <Link href="/bu-hafta" className="hover:text-ink">
            Bu hafta
          </Link>
          <a href="https://github.com/aysenrctn/toplulukca" className="hover:text-ink">
            Kaynak kodu
          </a>
        </nav>
      </div>
    </footer>
  );
}
