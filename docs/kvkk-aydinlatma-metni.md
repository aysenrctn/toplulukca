# KVKK aydınlatma metni (taslak)

> **Durum: taslak, yayımlanmaz.** Hukuki görüş değildir; yayından önce KVKK bilen birine kontrol ettirilir (KAN-40).
> `[köşeli parantez]` içindeki yerler henüz karara bağlanmadı. Metin 26 Aralık 2026'daki `main` koduna göre yazıldı.

Bu dosya iki bölümdür: önce sitede yayımlanacak metin, sonra ekip için açık kararlar ve veri envanteri.

Metnin sayfası hazır (`/kvkk`, `web/src/components/privacy-notice.tsx`). İki yerdeki metin aynı kalmalı: biri değişirse diğeri de değiştirilir. Köşeli parantezdeki bilgiler sayfada `web/src/config/privacy.ts` dosyasından gelir; hepsi dolup `reviewed` alanı `true` yapılana kadar sayfa canlı derlemede açılmaz.

---

## 1. Sitede yayımlanacak metin

### Kişisel verilerin hakkında bilgilendirme

Son güncelleme: [tarih]

Toplulukça'yı kullanırken bazı kişisel verilerini işliyoruz. Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun (KVKK) 10. maddesi gereği hangi verini neden işlediğimizi, kimlerin gördüğünü ve haklarını anlatır. Bu bir onay metni değildir; okuman yeterli.

#### Veri sorumlusu kim?

Verilerinden [veri sorumlusunun adı ve adresi] sorumludur. Bize toplulukca.iletisim@gmail.com adresinden ulaşabilirsin.

Toplulukça bağımsız bir öğrenci projesidir, üniversitenin resmî hizmeti değildir.

#### Hangi verini neden işliyoruz?

| Veri | Neden | Hukuki sebep (KVKK) |
|---|---|---|
| Ad soyad, e-posta adresi, şifre (şifreni okunabilir hâlde saklamıyoruz) | Hesabını açmak, giriş yapmanı sağlamak, e-posta adresini doğrulamak, şifreni yenilemek | Madde 5/2-c: üyelik sözleşmesinin kurulması ve yerine getirilmesi |
| Topluluk başvurun, topluluğun sorularına verdiğin cevaplar, başvurunun sonucu, üyeliğin ve varsa yöneticilik izinlerin | Başvurunu topluluğa iletmek, değerlendirilmesini ve üyeliğini yürütmek | Madde 5/2-c |
| Etkinlik kayıtların ve iptallerin | Yerini ayırmak, kontenjanı yönetmek, etkinlik değişirse sana haber vermek | Madde 5/2-c |
| Etkinliğe katılıp katılmadığın | Topluluğun katılımı takip edebilmesi | Madde 5/2-f: meşru menfaat |
| Bildirimlerin, okuma durumları ve e-posta bildirimi tercihin | Başvuru sonucu, etkinlik değişikliği veya iptali ve yönetici izinlerindeki değişiklikleri sana bildirmek | Madde 5/2-c |
| Yönetici olarak yaptığın işlemler (başvuru kararı, duyuru, katılım işaretleme, izin verme) | İşlemi kimin yaptığını izleyebilmek | Madde 5/2-f |
| Bize e-posta yazarsan adın, e-posta adresin ve yazdıkların | Soruna, bildirimine, topluluk açma isteğine ya da KVKK başvuruna yanıt vermek | Madde 5/2-c; KVKK başvurularında madde 5/2-ç: hukuki yükümlülük |
| Bildirilen bir içerikte adın, fotoğrafın ya da başka bir bilgin varsa içeriğin ekran görüntüsü | Bildirimi incelemek ve sonuçlandırmak | Madde 5/2-f |
| IP adresin; giriş ve şifre sıfırlama gibi formlara yazdığın e-posta adresi | Şifre denemelerini ve kötüye kullanımı sınırlamak; bu amaçla yalnızca kısa süre bellekte tutulur, veritabanına yazılmaz | Madde 5/2-f |

Meşru menfaat, sana zarar vermeyen ve hizmetin düzgün, güvenli işlemesi için gerçekten gereken durumlar demektir.

Reklam yapmıyoruz, verilerini satmıyoruz ve seni takip eden bir analiz aracı kullanmıyoruz.

**Başvuru cevaplarına dikkat:** Cevaplara sağlık bilgin, dinî ya da siyasi görüşün gibi hassas bilgileri yazma. Bir topluluk böyle bir bilgi isterse bize haber ver.

#### Verini nasıl topluyoruz?

Verilerini siteyi kullanırken doldurduğun formlardan ve sitedeki işlemlerinden, tamamen otomatik yollarla elde ediyoruz. Bize yazarsan e-postandaki bilgileri de alırız. Katılım bilgini topluluğun yöneticisi işaretler.

#### Verini kimler görüyor?

- **Topluluğun üyelikten sorumlu yöneticileri:** adını, başvuru cevaplarını, başvuru ve üyelik tarihlerini görür.
- **Topluluğa yönetici ekleyebilen yöneticiler:** üyelerin adını, topluluktaki rolünü ve katılma tarihini görür. Başvuruları ve cevapları görmez.
- **Topluluğun etkinlikten sorumlu yöneticileri:** etkinliğe kayıt olanların adını, kayıt zamanını ve katılım durumunu görür.
- **Topluluğun bütün yöneticileri ve platform yöneticileri:** topluluğun yöneticilerinin adını ve izinlerini görür.
- **Proje ekibinden biri:** uygunsuz bir içeriği kaldırmak için topluluğa geçici olarak yönetici eklenebilir. Eklendiği anda yukarıdaki yöneticilerin gördüğü bilgilere erişebilir. Gerekmeyen izinlerini hemen kaldırır, işi bitince topluluktan ayrılır.
- **Diğer üyeler ve ziyaretçiler:** üye ve katılımcı listelerini göremez.

Topluluk yöneticilerine e-posta adresini göstermiyoruz.

Sorumlu yöneticiler üye, başvuru ve katılım listelerini dosya olarak indirebilir. Bu dosyalarda ad, tarih ve durum bilgisi bulunur, başvuru cevapların bulunmaz. Yöneticilerden bu dosyaları yalnızca topluluk işleri için kullanmalarını ve işleri bitince silmelerini istiyoruz.

#### Verini kimlere aktarıyoruz?

- **Sunucu sağlayıcısı** [ad, ülke]: sitenin ve veritabanının çalışması için.
- **E-posta servisi** [ad, ülke]: sana e-posta gönderebilmek için adını, e-posta adresini ve e-postanın içeriğini alır.
- **Google (Gmail), yurt dışı:** bize e-posta yazarsan mesajın ve adresin iletişim hesabımızda durur.
- **Yetkili kurumlar:** kanunen zorunlu olduğunda.

[Yurt dışına aktarım için: Bu aktarım KVKK madde 9 uyarınca (kullanılan yol, ör. standart sözleşme) kapsamında yapılır.]

#### Verini ne kadar saklıyoruz?

- **Hesap bilgilerin:** hesabın açık olduğu sürece.
- **Başvuru cevapların:** başvurun sonuçlandıktan 6 ay sonra silinir. Üye olman ya da topluluktan ayrılman bunu değiştirmez.
- **Sonuçlanmayan başvurun:** başvurduğun tarihten 6 ay sonra cevaplarıyla birlikte silinir. İstersen yeniden başvurabilirsin.
- **Reddedilen başvurunun kaydı:** karardan 6 ay sonra silinir.
- **Geri çektiğin başvuru:** cevaplarıyla birlikte hemen silinir.
- **Üyelik kaydın:** üyeliğin sürdükçe, ayrıldıktan sonra 1 yıl.
- **Etkinlik kaydı ve katılım bilgin:** etkinlikten sonra 1 yıl. Sonra seninle bağı koparılır, yalnızca sayılar kalır.
- **Bildirimlerin:** 1 yıl.
- **Bize yazdığın e-postalar ve bildirilen içeriklerin ekran görüntüleri:** konu kapandıktan sonra 1 yıl.
- **Yedekler:** [30 gün].

#### Çerezler

Yalnızca giriş yapmış kalmanı sağlayan bir çerez kullanıyoruz (`toplulukca_session`). En fazla 7 gün geçerlidir ve çıkış yapınca silinir. Site bu çerez olmadan girişini tanıyamaz.

#### Hesabını nasıl sildirirsin?

Hesabına kayıtlı e-posta adresinden toplulukca.iletisim@gmail.com adresine "Hesabımı silin" yazman yeterli. Adını, e-posta adresini, diğer hesap bilgilerini ve bütün başvuru cevaplarını sileriz; bekleyen başvuruların geri çekilir, üyeliklerin ve gelecek etkinlik kayıtların sona erer. Geçmiş etkinliklerdeki kaydın "Silinmiş kullanıcı" adıyla görünür ve yukarıdaki süre dolunca tamamen kişisel olmaktan çıkar.

Bir topluluğun tek yöneticisiysen önce yerine birinin atanması gerekir; bunu seninle birlikte çözeriz.

#### Hakların neler?

KVKK'nın 11. maddesine göre bize başvurarak:

- verinin işlenip işlenmediğini öğrenebilir, işlendiyse bilgi isteyebilirsin,
- işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenebilirsin,
- yurt içinde veya dışında kimlere aktarıldığını öğrenebilirsin,
- eksik veya yanlış bilginin düzeltilmesini isteyebilirsin,
- kanundaki şartlar çerçevesinde silinmesini veya yok edilmesini isteyebilirsin,
- düzeltme ve silmenin, verinin aktarıldığı kişilere bildirilmesini isteyebilirsin,
- yalnızca otomatik sistemlerle yapılan analiz sonucu aleyhine bir durum çıkarsa itiraz edebilirsin,
- kanuna aykırı işleme yüzünden zarara uğrarsan zararının giderilmesini isteyebilirsin.

Başvurunu toplulukca.iletisim@gmail.com adresine yazabilirsin. En kısa sürede, en geç 30 gün içinde ücretsiz yanıtlarız. Yanıtımız seni tatmin etmezse Kişisel Verileri Koruma Kurulu'na şikâyette bulunabilirsin.

---

## 2. Ekip notları (yayımlanmaz)

### Yayından önce verilecek kararlar

| # | Karar | Neden önemli | Öneri |
|---|---|---|---|
| 1 | Veri sorumlusu kim: üniversite, bir kulüp ya da projeyi yürüten kişiler | Metnin ilk zorunlu unsuru. Kişiler yazılırsa sorumluluk da onlarda olur | Üniversiteyle ve hukukçuyla konuşulsun |
| 2 | Kulüp üyeliği özel nitelikli veri sayılır mı | Madde 6 "dernek üyeliği", din ve siyasi düşünceyi sayıyor. Öğrenci kulübü dernek olmasa da dinî ya da siyasi bir kulübe üyelik görüşü belli edebilir; o durumda madde 5 yetmez | Hukukçuya ilk sorulacak soru. Sonuca kadar pilota böyle bir kulüp alınmasın |
| 3 | Sunucu ve e-posta servisi hangi ülkede (KAN-42) | Yurt dışıysa madde 9 uygulanır; standart sözleşme imzadan sonra 5 iş günü içinde Kurum'a bildirilir | Mümkünse ikisi de Türkiye'de. İletişim adresi Gmail olduğu için madde 9 yalnızca bu adrese yazılanlar için zaten gündemde; hukukçuya sorulsun |
| 4 | Yedekler ne kadar saklanacak (KAN-42) | Silinen veri yedekte bu süre boyunca durur | 30 gün. Diğer süreler kararlaştırıldı, aşağıda |
| 5 | 18 yaşından küçükler kayıt olabilir mi | Metin yetişkin öğrenciye göre yazıldı | Hukukçuya sorulsun |
| 6 | Veri Sorumluları Siciline (VERBİS) kayıt gerekiyor mu | Veri sorumlusuna göre değişir | 1. kararla birlikte sorulsun |

### Verilen kararlar (26 Aralık 2026)

- **Saklama süreleri:** başvuru cevapları karardan 6 ay sonra; sonuçlanmayan başvuru, başvuru tarihinden 6 ay sonra cevaplarıyla birlikte; reddedilen başvurunun kaydı karardan 6 ay sonra silinir. Biten üyelik ve bildirimler 1 yıl saklanır. Etkinlik kaydının kişiyle bağı etkinlikten 1 yıl sonra koparılır.
- **Gelen e-postalar:** toplulukca.iletisim@gmail.com adresine yazılanları Ayşe ve Nazlı birlikte yanıtlar, ikisi de sorumludur. Yasal süre 30 gündür. E-postalar ve bildirilen içeriklerin ekran görüntüleri konu kapandıktan 1 yıl sonra silinir; Gmail bunu kendiliğinden yapmadığı için elle silinir (KAN-45).
- **Telefon ve şehir toplanmaz.** Kullanıcıdaki iki alan backend'den ayrı bir PR ile kaldırılacak.

### Metnin doğru olması için kodda gerekenler

Bunlar yapılmadan metin söz verdiği şeyi karşılamaz.

- **Hesap silme yok.** `DELETE /me` planda P1 ve yazılmadı. Yayına kadar ya yazılmalı ya da backend planının 7.3 bölümündeki adımları (cevapların silinmesi dahil) uygulayan, denenmiş bir komut hazırlanmalı.
- **Süresi dolan veri silinmiyor.** Başvuru cevapları, sonuçlanmayan ve reddedilen başvurular, biten üyelikler, etkinlik kayıtları, bildirimler ve kullanılmış doğrulama/sıfırlama kayıtları süresiz kalıyor. Yukarıdaki sürelere göre düzenli çalışan bir temizlik işi gerekir.
- **Etkinlik kaydının kişiyle bağı koparılamıyor.** `event_registrations.user_id` boş olamıyor; migration gerekir. Kayıt listesi kullanıcıya `innerJoin` ile bağlı: `leftJoin` yapılmazsa bağı koparılan satırlar listeden düşer ve toplamla tutmaz.
- **Telefon ve şehir alanları duruyor.** Kayıt formu istemiyor ama API hâlâ kabul ediyor (`PATCH /me` ve kayıt).
- **Bağlantılar metinle birlikte açılıyor.** Kayıt formu ve alt bilgideki bağlantı, metin yayımlanınca kendiliğinden görünür; o zamana kadar canlıda bağlantının ekleneceğini söyleyen not durur. Bilgilendirme veri alınırken yapılmalı ve yapıldığını biz ispatlamalıyız. Onay kutusu konmaz: bilgilendirme ile açık rıza ayrı şeylerdir.
- **Kişi kendi verisinin tamamını göremiyor.** Başvuru cevapları ve katılım işareti kişinin kendisine hiçbir API yanıtında dönmüyor. Bilgi isteyen olursa veri elle çıkarılıp gönderilmeli.
- **Sunucu kayıtları (log).** Uygulama IP yazmıyor ama sunucu sağlayıcısı ya da ters vekil yazabilir. KAN-42'de bakılıp metne eklenmeli.

### Metne bilerek yazılmayanlar

- **Telefon ve şehir:** toplanmaz (karar, yukarıda). Alanlar backend'den kaldırılana kadar envanterde duruyor.
- **Topluluk açma talebi formu:** pilotta kapalı, talepler e-postayla alınıyor (KAN-39). Form açılırsa metne eklenir. E-postada ilk yönetici olarak başka birinin adı ve e-postası yazılabilir; verisi kendisinden alınmadığı için ona ayrıca bilgi verilmesi gerekir.

### Veri envanteri

Platform yöneticisi, uygunsuz içeriği kaldırmak için bir topluluğa geçici yönetici eklenirse aşağıda yöneticiler için yazılanları görebilir. Adımlar: `docs/kullanim-kosullari.md`.

| Tablo | Kişisel veri | Kim görür |
|---|---|---|
| `users` | Ad, e-posta, şifre özeti, telefon, şehir, doğrulama zamanı, e-posta tercihi, platform yöneticiliği | E-posta, telefon ve şehir: yalnızca kişinin kendisi. Ad: ayrıca başvuranlar için `MEMBERS`, üyeler için `MEMBERS` ya da `ADMINS`, kayıtlılar için `EVENTS` izinli yöneticiler; yöneticiler için topluluğun bütün yöneticileri ve platform yöneticisi. Şifre özeti hiç dönmez |
| `memberships` | Topluluk, durum, rol, cevaplar, kararı veren ve zamanı | `MEMBERS` izinli yöneticiler (kararı veren hariç). `ADMINS` izinliler yalnızca üyelerin rolünü ve katılma tarihini görür. Kişi yalnızca durumunu, rolünü ve başvuru tarihini görür |
| `admin_permissions` | İzin, veren kişi, zamanı | Topluluğun bütün yöneticileri, platform yöneticisi (verilme zamanı kimseye dönmez) |
| `event_registrations` | Etkinlik, durum, kayıt zamanı, katılım, işaretleyen ve zamanı | `EVENTS` izinli yöneticiler (işaretleyen hariç). Kişi yalnızca kaydını görür |
| `notifications` | Tür, ilgili topluluk/etkinlik, okunma, e-posta durumu | Kişinin kendisi (e-posta durumu kimseye dönmez) |
| `announcements` | Yazan yöneticinin kimliği | Hiçbir yanıtta dönmez |
| `email_verification_tokens`, `password_reset_tokens` | Bağlantı özeti, geçerlilik (24 saat / 1 saat), kullanım zamanı | Kimse |

### Kaynaklar

- [6698 sayılı Kanun](https://mevzuat.gov.tr/MevzuatMetin/1.5.6698.pdf): madde 5, 6, 7, 9, 10, 11 ve 13
- [Aydınlatma Tebliği](https://www.resmigazete.gov.tr/eskiler/2018/03/20180310-5.htm): madde 4 ve 5
- [2018/90 sayılı Kurul kararı](https://www.kvkk.gov.tr/Icerik/5420/2018-90): aydınlatma ile açık rıza ayrı yürütülür
