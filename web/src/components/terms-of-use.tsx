import { Bullets, LegalPage, Mail, type LegalSection } from "./legal-page";
import { TERMS_PUBLISHED, terms } from "@/config/terms";

/*
  Kullanım koşulları (KAN-60). Metin docs/kullanim-kosullari.md dosyasının 1. bölümüyle aynıdır:
  biri değişirse diğeri de değiştirilir. Buraya yalnızca bugün gerçekten yapabildiğimiz şeyler yazılır.
*/

const SECTIONS: LegalSection[] = [
  {
    id: "toplulukca-nedir",
    title: "Toplulukça nedir?",
    body: (
      <>
        <p>
          Toplulukça, öğrenci topluluklarının kendilerini tanıttığı, başvuru aldığı ve etkinliklerini duyurduğu
          ücretsiz bir sitedir. Bağımsız bir öğrenci projesidir, üniversitenin resmî hizmeti değildir.
        </p>
        <p>
          Toplulukları ve etkinlikleri biz düzenlemiyoruz. Başvurunu topluluğun yöneticileri değerlendirir, etkinliği
          de topluluk yürütür.
        </p>
      </>
    ),
  },
  {
    id: "hesabin",
    title: "Hesabın",
    body: (
      <>
        <p>
          Hesabını kendi adınla ve sana ait bir e-posta adresiyle açmanı rica ediyoruz; topluluk yöneticileri seni bu
          adla görür. Şifreni kimseyle paylaşma. Hesabını başkası kullandıysa şifreni değiştir ve bize haber ver.
        </p>
        <p>
          Hesabını istediğin zaman sildirebilirsin. Bunun için hesabına kayıtlı adresten <Mail /> adresine yazman
          yeterli.
        </p>
      </>
    ),
  },
  {
    id: "neler-paylasilamaz",
    title: "Neler paylaşılamaz?",
    body: (
      <>
        <p>Topluluk sayfalarında, etkinliklerde, duyurularda ve başvurularda şunlara yer yok:</p>
        <Bullets>
          <li>hakaret, tehdit, taciz ve nefret söylemi,</li>
          <li>birini hedef gösteren ya da ayrımcılık yapan içerik,</li>
          <li>başkasının izinsiz paylaşılan kişisel bilgisi veya fotoğrafı,</li>
          <li>cinsel içerik, şiddete özendirme ve suça çağrı,</li>
          <li>yanıltıcı bilgi, sahte etkinlik ve başkasının yerine geçme,</li>
          <li>dolandırıcılık, istenmeyen reklam ve zararlı bağlantılar,</li>
          <li>başkasına ait, izinsiz kullanılan metin ve görseller,</li>
          <li>kanuna aykırı diğer içerikler.</li>
        </Bullets>
      </>
    ),
  },
  {
    id: "kim-sorumlu",
    title: "İçerikten kim sorumlu?",
    body: (
      <>
        <p>
          Topluluk sayfasındaki yazılardan, etkinliklerden ve duyurulardan onları yayımlayan topluluk ve yöneticileri
          sorumludur. Başvuruna yazdıklarından da sen sorumlusun.
        </p>
        <p>İçerikleri yayımlanmadan önce kontrol etmiyoruz. Bize bildirilen içeriklere bakıyoruz.</p>
      </>
    ),
  },
  {
    id: "yoneticiler",
    title: "Topluluk yöneticisiysen",
    body: (
      <>
        <Bullets>
          <li>
            Etkinliğin yeri, saati ya da durumu değişirse bilgiyi güncel tutmanı bekliyoruz; insanlar planını buna
            göre yapıyor.
          </li>
          <li>
            Üye, başvuru ve katılım listelerini yalnızca topluluk işleri için kullan, başkalarıyla paylaşma ve işin
            bitince indirdiğin dosyaları sil.
          </li>
          <li>Başvuru sorularında sağlık, din ya da siyasi görüş gibi hassas bilgileri isteme.</li>
          <li>Yönetici yetkisini yalnızca güvendiğin ve gerçekten ihtiyacı olan kişilere ver.</li>
        </Bullets>
      </>
    ),
  },
  {
    id: "bildirme",
    title: "Uygunsuz bir şey görürsen",
    body: (
      <>
        <p>
          Topluluk ve etkinlik sayfalarının altında, duyuruların da yanında “Bildir” bağlantısı var. Bağlantı, e-posta
          uygulamanda sayfanın adresini içeren hazır bir taslak açar. İstersen doğrudan <Mail /> adresine de
          yazabilirsin.
        </p>
        <p>Bildirimini proje ekibinden biri okur. Sonra şöyle ilerleriz:</p>
        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold">
          <li>İçeriğe bakarız, gerekirse sana soru sorarız.</li>
          <li>Kurallara aykırıysa topluluğun yöneticilerinden düzeltmelerini ya da kaldırmalarını isteriz.</li>
          <li>
            Sorun ciddiyse ya da topluluk düzeltmezse içeriğin kaldırılmasını biz sağlarız; gerekirse topluluğun
            sayfasını kapatırız.
          </li>
          <li>Sonucu sana e-postayla yazarız.</li>
        </ol>
        <p>
          Kanunen zorunlu olmadıkça bildirimi kimin yaptığını topluluğa söylemeyiz. Biri tehlikedeyse bizi bekleme,
          112’yi ara.
        </p>
      </>
    ),
  },
  {
    id: "uyulmazsa",
    title: "Kurallara uyulmazsa",
    body: (
      <>
        <p>
          Bir yöneticinin yönetici yetkisini alabilir, topluluğun sayfasını geçici ya da kalıcı olarak kapatabiliriz.
          Durum acil değilse önce topluluğa haber verir ve açıklamasını dinleriz. Kararın yanlış olduğunu düşünüyorsan{" "}
          <Mail /> adresine yazabilirsin, yeniden bakarız.
        </p>
      </>
    ),
  },
  {
    id: "hizmet",
    title: "Sitenin çalışması",
    body: (
      <>
        <p>
          Toplulukça’yı gönüllü olarak geliştiriyoruz ve düzgün çalışması için uğraşıyoruz. Yine de sitenin hep açık
          kalacağına ya da hiç hata olmayacağına söz veremeyiz. Önemli bir etkinlikten önce bilgiyi topluluktan da
          doğrulamanı öneririz.
        </p>
      </>
    ),
  },
  {
    id: "degisiklikler",
    title: "Bu metin değişirse",
    body: (
      <>
        <p>
          Yeni metni bu sayfada yayımlar, yukarıdaki tarihi güncelleriz. Kişisel verilerini nasıl işlediğimizi ayrı
          bir metinde, Gizlilik ve KVKK sayfasında anlatıyoruz.
        </p>
      </>
    ),
  },
];

export function TermsOfUse() {
  return (
    <LegalPage
      title="Kullanım koşulları"
      updatedAt={terms.updatedAt}
      draft={!TERMS_PUBLISHED && "Hukuki kontrolden geçmedi."}
      intro="Bu sayfa, Toplulukça’yı kullanırken karşılıklı olarak nelere dikkat ettiğimizi anlatır. Kısa ve sade tutmaya çalıştık."
      sections={SECTIONS}
    />
  );
}
