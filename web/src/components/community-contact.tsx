import { institution } from "@/config/institution";
import { buttonClass } from "./ui";

const SUBJECT = "Topluluk açmak istiyoruz";

/* `line`: "E-posta yaz" düğmesinin açtığı taslaktaki satır */
const DETAILS = [
  { title: "Topluluğun adı", text: "Sayfanda görünmesini istediğin hâliyle.", line: "Topluluğun adı" },
  { title: "Kısa bir tanıtım", text: "Neler yaptığınızı ve hangi alanda olduğunuzu anlatan bir iki cümle yeterli.", line: "Kısa tanıtım" },
  {
    title: "Topluluğun durumu",
    text: "Üniversiteye kayıtlı mı, yoksa yeni mi kuruluyor? İkisi de olur.",
    line: "Üniversiteye kayıtlı mı, yeni mi kuruluyor",
  },
  {
    title: "İlk yöneticinin adı ve e-postası",
    text: "Toplulukça’da hesap açtığı ve doğruladığı adres olmalı. Yönetici sen değilsen önce ona haber vermeni rica ederiz.",
    line: "İlk yöneticinin adı ve Toplulukça hesabının e-postası",
  },
];

const BODY = ["Merhaba,", "", ...DETAILS.map((d) => `${d.line}: `), "", "Teşekkürler"].join("\r\n");

/* Pilotta topluluk açma talebinin yerine: nereye ve ne yazılacağı, sonra ne olacağı (config/pilot.ts) */
export function CommunityContact() {
  const email = institution.contactEmail;
  return (
    <section
      id="iletisim"
      className="mt-8 grid scroll-mt-24 gap-8 rounded-2xl bg-surface p-6.5 md:grid-cols-2 md:gap-12 md:p-8"
    >
      <div>
        <h2 className="text-2xl leading-tight font-semibold">Topluluğunu birlikte açalım</h2>
        {email ? (
          <>
            <p className="mt-2 text-ink-2">
              Topluluğundan kısaca bahseden bir e-posta yazman yeterli, gerisini biz hallederiz. Aklına takılan bir şey varsa
              onu da sorabilirsin.
            </p>
            <p className="mt-5 text-lg font-semibold break-all select-all">{email}</p>
            <a
              href={`mailto:${email}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(BODY)}`}
              className={`${buttonClass("primary")} mt-4`}
            >
              E-posta yaz
            </a>
            <p className="mt-3 text-sm text-ink-2">
              Düğme, e-posta uygulamanda hazır bir taslak açar. Açılmazsa adresi kopyalayıp kendin de yazabilirsin.
            </p>
            <h3 className="mt-7 text-lg font-semibold">Sonra ne olacak?</h3>
            <p className="mt-2 text-ink-2">
              E-postanı okuruz, eksik bir şey varsa sana sorarız. Topluluğun açılınca haber veririz; ilk yönetici giriş yapıp
              sayfayı düzenlemeye ve etkinlik eklemeye başlayabilir.
            </p>
          </>
        ) : (
          <p className="mt-2 text-ink-2">İletişim adresimiz yakında burada olacak.</p>
        )}
      </div>
      <div>
        <h3 className="text-lg font-semibold">E-postanda bunlar olursa daha hızlı ilerleriz</h3>
        <dl className="mt-3 divide-y divide-line-2">
          {DETAILS.map((d) => (
            <div key={d.title} className="py-3.5 first:pt-0 last:pb-0">
              <dt className="font-semibold">{d.title}</dt>
              <dd className="mt-0.5 text-ink-2">{d.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
