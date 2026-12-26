import { institution } from "@/config/institution";
import { buttonClass } from "./ui";

const SUBJECT = "Topluluk açmak istiyoruz";

const DETAILS = [
  "Topluluğun adı ve ne yaptığı",
  "Üniversiteye kayıtlı mı, yeni mi kuruluyor",
  "İlk yöneticinin adı ve Toplulukça hesabının e-postası",
];

/* Pilotta topluluk açma talebinin yerine: nereye ve ne yazılacağı (config/pilot.ts) */
export function CommunityContact() {
  const email = institution.contactEmail;
  return (
    <section
      id="iletisim"
      className="mt-8 grid scroll-mt-24 gap-6 rounded-2xl bg-surface p-6.5 md:grid-cols-2 md:gap-10 md:p-8"
    >
      <div>
        <h2 className="text-2xl leading-tight font-semibold">Topluluğunu açmamız için bize yaz</h2>
        {email ? (
          <>
            <p className="mt-2 text-ink-2">Aşağıdaki adrese yaz, alanını açınca sana dönelim.</p>
            <p className="mt-4 text-lg font-semibold break-all select-all">{email}</p>
            <a
              href={`mailto:${email}?subject=${encodeURIComponent(SUBJECT)}`}
              className={`${buttonClass("primary")} mt-5`}
            >
              E-posta yaz
            </a>
          </>
        ) : (
          <p className="mt-2 text-ink-2">İletişim adresimiz yakında burada olacak.</p>
        )}
      </div>
      <div>
        <h3 className="text-lg font-semibold">E-postana şunları ekle</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-2">
          {DETAILS.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">İlk yöneticinin önce hesap açıp e-posta adresini doğrulaması gerekir.</p>
      </div>
    </section>
  );
}
