import { ButtonLink } from "./ui";

/* Yalnızca hesabı olanın görebileceği sayfada ziyaretçiye gösterilen kutu */
export function LoginFirst({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-ink-2">{text}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <ButtonLink href="/giris" variant="primary">
          Giriş yap
        </ButtonLink>
        <ButtonLink href="/kayit" variant="ghost">
          Hesap aç
        </ButtonLink>
      </div>
    </section>
  );
}
