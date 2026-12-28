import type { ReactNode } from "react";
import { WaveHero } from "./wave";
import { institution } from "@/config/institution";
import { PRIVACY_PUBLISHED, privacy } from "@/config/privacy";

/*
  KVKK aydınlatma metni (KAN-40). Metin docs/kvkk-aydinlatma-metni.md dosyasının 1. bölümüyle aynıdır:
  biri değişirse diğeri de değiştirilir. Belli olmayan bilgiler config/privacy.ts dosyasından gelir.
  Onay kutusu ya da "kabul ediyorum" düğmesi konmaz: bilgilendirme rıza değildir.
*/

const USES = [
  {
    data: "Ad soyad, e-posta adresi, şifre (şifreni okunabilir hâlde saklamıyoruz)",
    why: "Hesabını açmak, giriş yapmanı sağlamak, e-posta adresini doğrulamak, şifreni yenilemek",
    basis: "Madde 5/2-c: üyelik sözleşmesinin kurulması ve yerine getirilmesi",
  },
  {
    data: "Topluluk başvurun, topluluğun sorularına verdiğin cevaplar, başvurunun sonucu, üyeliğin ve varsa yöneticilik izinlerin",
    why: "Başvurunu topluluğa iletmek, değerlendirilmesini ve üyeliğini yürütmek",
    basis: "Madde 5/2-c",
  },
  {
    data: "Etkinlik kayıtların ve iptallerin",
    why: "Yerini ayırmak, kontenjanı yönetmek, etkinlik değişirse sana haber vermek",
    basis: "Madde 5/2-c",
  },
  {
    data: "Etkinliğe katılıp katılmadığın",
    why: "Topluluğun katılımı takip edebilmesi",
    basis: "Madde 5/2-f: meşru menfaat",
  },
  {
    data: "Bildirimlerin, okuma durumları ve e-posta bildirimi tercihin",
    why: "Başvuru sonucu, etkinlik değişikliği veya iptali ve yönetici izinlerindeki değişiklikleri sana bildirmek",
    basis: "Madde 5/2-c",
  },
  {
    data: "Yönetici olarak yaptığın işlemler (başvuru kararı, duyuru, katılım işaretleme, izin verme)",
    why: "İşlemi kimin yaptığını izleyebilmek",
    basis: "Madde 5/2-f",
  },
  {
    data: "Bize e-posta yazarsan adın, e-posta adresin ve yazdıkların",
    why: "Soruna, topluluk açma isteğine ya da KVKK başvuruna yanıt vermek",
    basis: "Madde 5/2-c; KVKK başvurularında madde 5/2-ç: hukuki yükümlülük",
  },
  {
    data: "IP adresin; giriş ve şifre sıfırlama gibi formlara yazdığın e-posta adresi",
    why: "Şifre denemelerini ve kötüye kullanımı sınırlamak; bu amaçla yalnızca kısa süre bellekte tutulur, veritabanına yazılmaz",
    basis: "Madde 5/2-f",
  },
];

const VIEWERS = [
  {
    who: "Topluluğun üyelikten sorumlu yöneticileri",
    sees: "adını, başvuru cevaplarını, başvuru ve üyelik tarihlerini görür.",
  },
  {
    who: "Topluluğa yönetici ekleyebilen yöneticiler",
    sees: "üyelerin adını, topluluktaki rolünü ve katılma tarihini görür. Başvuruları ve cevapları görmez.",
  },
  {
    who: "Topluluğun etkinlikten sorumlu yöneticileri",
    sees: "etkinliğe kayıt olanların adını, kayıt zamanını ve katılım durumunu görür.",
  },
  {
    who: "Topluluğun bütün yöneticileri ve platform yöneticileri",
    sees: "topluluğun yöneticilerinin adını ve izinlerini görür.",
  },
  { who: "Diğer üyeler ve ziyaretçiler", sees: "üye ve katılımcı listelerini göremez." },
];

const RIGHTS = [
  "verinin işlenip işlenmediğini öğrenebilir, işlendiyse bilgi isteyebilirsin,",
  "işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenebilirsin,",
  "yurt içinde veya dışında kimlere aktarıldığını öğrenebilirsin,",
  "eksik veya yanlış bilginin düzeltilmesini isteyebilirsin,",
  "kanundaki şartlar çerçevesinde silinmesini veya yok edilmesini isteyebilirsin,",
  "düzeltme ve silmenin, verinin aktarıldığı kişilere bildirilmesini isteyebilirsin,",
  "yalnızca otomatik sistemlerle yapılan analiz sonucu aleyhine bir durum çıkarsa itiraz edebilirsin,",
  "kanuna aykırı işleme yüzünden zarara uğrarsan zararının giderilmesini isteyebilirsin.",
];

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "veri-sorumlusu",
    title: "Veri sorumlusu kim?",
    body: (
      <>
        <p>
          Verilerinden <Pending value={privacy.controller} label="veri sorumlusunun adı ve adresi" /> sorumludur. Bize{" "}
          <Mail /> adresinden ulaşabilirsin.
        </p>
        <p>Toplulukça bağımsız bir öğrenci projesidir, üniversitenin resmî hizmeti değildir.</p>
      </>
    ),
  },
  {
    id: "hangi-veri",
    title: "Hangi verini neden işliyoruz?",
    body: (
      <>
        <ul className="divide-y divide-line border-y border-line">
          {USES.map((u) => (
            <li key={u.data} className="py-5">
              <h3 className="font-semibold text-ink">{u.data}</h3>
              <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
                <dt className="text-sm text-muted sm:pt-0.5">Neden</dt>
                <dd>{u.why}</dd>
                <dt className="text-sm text-muted max-sm:mt-1 sm:pt-0.5">Hukuki sebep</dt>
                <dd>{u.basis}</dd>
              </dl>
            </li>
          ))}
        </ul>
        <p>
          Meşru menfaat, sana zarar vermeyen ve hizmetin düzgün, güvenli işlemesi için gerçekten gereken durumlar
          demektir.
        </p>
        <p>Reklam yapmıyoruz, verilerini satmıyoruz ve seni takip eden bir analiz aracı kullanmıyoruz.</p>
        <p className="rounded-2xl bg-blush p-5">
          <Strong>Başvuru cevaplarına dikkat:</Strong> Cevaplara sağlık bilgin, dinî ya da siyasi görüşün gibi hassas
          bilgileri yazma. Bir topluluk böyle bir bilgi isterse bize haber ver.
        </p>
      </>
    ),
  },
  {
    id: "nasil-topluyoruz",
    title: "Verini nasıl topluyoruz?",
    body: (
      <p>
        Verilerini siteyi kullanırken doldurduğun formlardan ve sitedeki işlemlerinden, tamamen otomatik yollarla elde
        ediyoruz. Bize yazarsan e-postandaki bilgileri de alırız. Katılım bilgini topluluğun yöneticisi işaretler.
      </p>
    ),
  },
  {
    id: "kimler-goruyor",
    title: "Verini kimler görüyor?",
    body: (
      <>
        <Bullets>
          {VIEWERS.map((v) => (
            <li key={v.who}>
              <Strong>{v.who}:</Strong> {v.sees}
            </li>
          ))}
        </Bullets>
        <p>Topluluk yöneticilerine e-posta adresini göstermiyoruz.</p>
        <p>
          Sorumlu yöneticiler üye, başvuru ve katılım listelerini dosya olarak indirebilir. Bu dosyalarda ad, tarih ve
          durum bilgisi bulunur, başvuru cevapların bulunmaz. Yöneticilerden bu dosyaları yalnızca topluluk işleri için
          kullanmalarını ve işleri bitince silmelerini istiyoruz.
        </p>
      </>
    ),
  },
  {
    id: "kimlere-aktariyoruz",
    title: "Verini kimlere aktarıyoruz?",
    body: (
      <>
        <Bullets>
          <li>
            <Strong>Sunucu sağlayıcısı</Strong> (<Pending value={privacy.server} label="adı ve ülkesi" />
            ): sitenin ve veritabanının çalışması için.
          </li>
          <li>
            <Strong>E-posta servisi</Strong> (<Pending value={privacy.mailService} label="adı ve ülkesi" />
            ): sana e-posta gönderebilmek için adını, e-posta adresini ve e-postanın içeriğini alır.
          </li>
          <li>
            <Strong>Google (Gmail), yurt dışı:</Strong> bize e-posta yazarsan mesajın ve adresin iletişim hesabımızda
            durur.
          </li>
          <li>
            <Strong>Yetkili kurumlar:</Strong> kanunen zorunlu olduğunda.
          </li>
        </Bullets>
        <p>
          <Pending value={privacy.transfer} label="yurt dışına aktarımın dayanağı, KVKK madde 9" />
        </p>
      </>
    ),
  },
  {
    id: "saklama",
    title: "Verini ne kadar saklıyoruz?",
    body: (
      <Bullets>
        <li>
          <Strong>Hesap bilgilerin:</Strong> hesabın açık olduğu sürece.
        </li>
        <li>
          <Strong>Başvuru cevapların:</Strong> başvurun sonuçlandıktan 6 ay sonra silinir. Üye olman ya da topluluktan
          ayrılman bunu değiştirmez.
        </li>
        <li>
          <Strong>Sonuçlanmayan başvurun:</Strong> başvurduğun tarihten 6 ay sonra cevaplarıyla birlikte silinir.
          İstersen yeniden başvurabilirsin.
        </li>
        <li>
          <Strong>Reddedilen başvurunun kaydı:</Strong> karardan 6 ay sonra silinir.
        </li>
        <li>
          <Strong>Geri çektiğin başvuru:</Strong> cevaplarıyla birlikte hemen silinir.
        </li>
        <li>
          <Strong>Üyelik kaydın:</Strong> üyeliğin sürdükçe, ayrıldıktan sonra 1 yıl.
        </li>
        <li>
          <Strong>Etkinlik kaydı ve katılım bilgin:</Strong> etkinlikten sonra 1 yıl. Sonra seninle bağı koparılır,
          yalnızca sayılar kalır.
        </li>
        <li>
          <Strong>Bildirimlerin:</Strong> 1 yıl.
        </li>
        <li>
          <Strong>Bize yazdığın e-postalar:</Strong> konu kapandıktan sonra 1 yıl.
        </li>
        <li>
          <Strong>Yedekler:</Strong> <Pending value={privacy.backups} label="yedeklerin süresi" />.
        </li>
      </Bullets>
    ),
  },
  {
    id: "cerezler",
    title: "Çerezler",
    body: (
      <p>
        Yalnızca giriş yapmış kalmanı sağlayan bir çerez kullanıyoruz (<code>toplulukca_session</code>). En fazla 7 gün
        geçerlidir ve çıkış yapınca silinir. Site bu çerez olmadan girişini tanıyamaz.
      </p>
    ),
  },
  {
    id: "hesap-silme",
    title: "Hesabını nasıl sildirirsin?",
    body: (
      <>
        <p>
          Hesabına kayıtlı e-posta adresinden <Mail subject="Hesabımı silin" /> adresine “Hesabımı silin” yazman
          yeterli. Adını, e-posta adresini, diğer hesap bilgilerini ve bütün başvuru cevaplarını sileriz; bekleyen
          başvuruların geri çekilir, üyeliklerin ve gelecek etkinlik kayıtların sona erer. Geçmiş etkinliklerdeki kaydın
          “Silinmiş kullanıcı” adıyla görünür ve yukarıdaki süre dolunca tamamen kişisel olmaktan çıkar.
        </p>
        <p>
          Bir topluluğun tek yöneticisiysen önce yerine birinin atanması gerekir; bunu seninle birlikte çözeriz.
        </p>
      </>
    ),
  },
  {
    id: "haklarin",
    title: "Hakların neler?",
    body: (
      <>
        <p>KVKK’nın 11. maddesine göre bize başvurarak:</p>
        <Bullets>
          {RIGHTS.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </Bullets>
        <p>
          Başvurunu <Mail /> adresine yazabilirsin. En kısa sürede, en geç 30 gün içinde ücretsiz yanıtlarız. Yanıtımız
          seni tatmin etmezse Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.
        </p>
      </>
    ),
  },
];

export function PrivacyNotice() {
  return (
    <main>
      <WaveHero compact>
        <h1 className="max-w-3xl text-4xl leading-[1.06] font-semibold sm:text-5xl">
          Kişisel verilerin hakkında bilgilendirme
        </h1>
        <p className="mt-3 text-ink-2">
          Son güncelleme: <Pending value={privacy.updatedAt} label="tarih" />
        </p>
      </WaveHero>
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 pb-24 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Contents />
        <div className="max-w-2xl min-w-0 text-ink-2">
          {!PRIVACY_PUBLISHED && (
            <p className="mb-8 rounded-2xl bg-wait-soft p-5 text-ink">
              <Strong>Bu metin taslak.</Strong> Hukuki kontrolden geçmedi, sarı işaretli bilgiler henüz belirlenmedi.
              Canlı sitede yayımlanmaz.
            </p>
          )}
          <p className="text-lg">
            Toplulukça’yı kullanırken bazı kişisel verilerini işliyoruz. Bu metin, 6698 sayılı Kişisel Verilerin
            Korunması Kanunu’nun (KVKK) 10. maddesi gereği hangi verini neden işlediğimizi, kimlerin gördüğünü ve
            haklarını anlatır. Bu bir onay metni değildir; okuman yeterli.
          </p>
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-baslik`} className="mt-12 max-lg:scroll-mt-10">
              <h2 id={`${s.id}-baslik`} className="text-2xl leading-tight font-semibold text-ink">
                {s.title}
              </h2>
              <div className="mt-4 space-y-4">{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

/* Bölüm listesi: geniş ekranda solda sabit durur, dar ekranda metnin üstünde kapalı açılır */
function Contents() {
  const links = SECTIONS.map((s) => (
    <li key={s.id}>
      <a
        href={`#${s.id}`}
        className="flex min-h-11 items-center text-sm font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline lg:min-h-9"
      >
        {s.title}
      </a>
    </li>
  ));
  return (
    <>
      <nav aria-label="Bu sayfada" className="max-lg:hidden">
        <div className="sticky top-24">
          <p className="font-semibold">Bu sayfada</p>
          <ul className="mt-2">{links}</ul>
        </div>
      </nav>
      <details className="rounded-2xl border border-line px-5 lg:hidden">
        <summary className="py-3.5 font-semibold">Bu sayfada</summary>
        <nav aria-label="Bu sayfada">
          <ul className="pb-3">{links}</ul>
        </nav>
      </details>
    </>
  );
}

function Strong({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>;
}

function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-field">{children}</ul>;
}

function Mail({ subject }: { subject?: string }) {
  const email = institution.contactEmail;
  return (
    <a
      href={`mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`}
      className="font-semibold wrap-anywhere text-ink underline underline-offset-2"
    >
      {email}
    </a>
  );
}

/* Belli olmayan bilgi: doluysa düz yazı, boşsa sarı işaret */
function Pending({ value, label }: { value: string; label: string }) {
  if (value) return value;
  return (
    <mark className="rounded bg-wait-soft box-decoration-clone px-1.5 py-0.5 text-wait">{label}: belirlenecek</mark>
  );
}
