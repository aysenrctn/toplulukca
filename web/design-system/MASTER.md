# Toplulukça tasarım sistemi

Bu sayfa arayüzün ortak kurallarıdır. Yeni bir sayfa ya da bileşen yazmadan önce okuyun.
Bir sayfaya özel kural gerekirse `design-system/pages/<sayfa>.md` açın; o dosya bu belgeyi yalnızca o sayfa için geçersiz kılar.

Kaynaklar: [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) veri seti ("Membership/Community" ve "Local Events & Discovery" ürün tipleri) ekibin istekleriyle birleştirildi. Veri setinin önerdiği mor/turuncu/mavi paletler ve Glassmorphism/Aurora stilleri bilinçli olarak alınmadı. Ardından [taste-skill](https://github.com/Leonxlnx/taste-skill) `redesign-skill` denetim listesiyle "AI izi" taraması yapıldı; sürekli animasyon, mıknatıslı düğme, cam efekti, film greni gibi "ajans" önerileri sadelik ve erişilebilirlik gereği alınmadı. Ardından [Hallmark](https://github.com/Nutlope/hallmark) "cila" derinliğinde uygulandı: görünüm ve sayfa düzenleri korundu, Hallmark'ın "Taban" kurallarına takılanlar düzeltildi. Son olarak [unslop](https://github.com/heydamir/unslop) (Damir Sokolovsky, CC BY 4.0) "polish mode" ile tarandı: palet, yazı aileleri ve sayfa düzenleri korundu, yalnızca denetimde çıkan izler düzeltildi (aşağıdaki "unslop yönü" ve "unslop tabanı"). Damga ve muafiyetler `src/app/globals.css`'in ilk satırlarında.

## Yön

- **Sade, sıcak, öğrenci işi.** Kurumsal değil, "AI şablonu" gibi değil.
- **Stil:** Yumuşatılmış "renk blokları" (Vibrant & Block-based) + gölgesiz, ince kenarlıklı kartlar + kategori kutularında Bento ızgara.
- **Desen:** Topluluk kanıtı önde (kaç öğrenci, kaç topluluk), tek ana aksiyon, durum her yerde görünür.

### unslop yönü (beş satır)

- **Ürün:** BANÜ öğrencilerinin topluluk bulup başvurduğu, etkinliğe kayıt olduğu kampüs panosu.
- **Karakter:** sıcak, derli toplu, biraz oyuncu.
- **Dünya:** kampüs ilan panosu ve cep ajandası: pastel kâğıtlar, takvim yaprağı, topluluk odası kapısındaki baş harfler.
- **Renkli anlar:** dalgalı başlıklar (genel sayfalarda pembe, topluluk ve etkinlik sayfasında topluluğun rengi) ve topluluk işareti. Renk bunlarda toplanır, çevredeki kartlar, menü ve düğmeler sakin kalır.
- **İmza:** takvim yaprağı (`DateLeaf`). Tarihin göründüğü listelerde kullanılır, başka süs eklenmez.

### Dalga (seçilen tasarım)

Aşağıdaki parçalar bu belgenin genel kurallarından bilinçli istisnalardır; yalnızca yazılan yerlerde kullanılır.

- **Dalgalı başlık** (`WaveHero`): üst menüsü olan bütün sayfaların başlığı (404 hariç). Ana sayfa (ziyaretçi) ve `/topluluk-ac` uzun hâlini; `/topluluklar`, ajanda, hesabım, bildirim ayarları, topluluk ve etkinlik sayfası alçak hâlini (`compact`: yıldız ve yan dalga yok, yalnızca alt kenar dalgalı) kullanır. Topluluk ve etkinlik sayfasında renk topluluğundur (`tint`), diğerlerinde pembe. Zemin alt kenarda beyaza karışır, keskin çizgi yok. Üst menü bu sayfalarda en üstteyken saydam, kaydırınca düz beyaz (`isWavePath`, `src/lib/chrome.ts`). Yandaki dalgalar `md` altında, yıldızlar `lg` altında gizlenir. Yıldızlar sırayla parlar ve aralarına çizgi çekilip takımyıldız olur (`wave.module.css`, 12 sn’lik yavaş döngü): tek tek duranların topluluk olması. Hareket azaltma açıksa takımyıldız hazır ve sabittir. Buradaki h1 600 kalınlıktadır.
- **Dalgalı bölüm** (`WaveBand`): üstü ve altı dalgalı `blush` zemin; sayfada en fazla bir kez.
- **Kayan şerit** (`Ribbon`): yalnızca ziyaretçinin ana sayfasında. Sürekli animasyon yasağının istisnalarından biri; süstür (`aria-hidden`), üzerine gelince durur, `prefers-reduced-motion` açıksa kaymaz. Her yerde ahududu ve `soft`. Üst şeritte topluluklar, alt şeritte onların etkinlikleri yazar; “Keşfet, Başvur” gibi işlem adları yazılmaz.
- **Giriş sayfaları** (`AuthShell`): sol yarı form, sağ yarı iç içe üç pembe daire ve izometrik topluluk standı çizimi (`StandArt`); alt bilgi yok, üstte yalnızca logo ve iki bağlantı. Giriş ile kayıt arasında başlık satırından geçilir: açık olan h1, diğeri bağlantı. Alanlar burada tam yuvarlak ve soldan ikonludur, kenarı yine `field`. `lg` altında çizim yok, daireler sağ üst köşede küçük durur.
- **Topluluk kimliği tek kaynaktan**: topluluğun rengi her yerde `club.tint`, işareti her yerde `ClubMark`'tır: şimdilik baş harfleri, logo yükleme gelince topluluğun kendi logosu. Topluluk adına hazır ikon seçilmez. Kategori rengi yalnızca haftanın listesindeki kategori rozetinde. Topluluk kartı beyazdır: renk yalnızca işarette durur, kategori düz yazıdır. Topluluk renk seçmediyse kategorisinin rengini alır. Renkli zeminin üstündeki işaretin kutusu beyazdır (`onTint`).
- **Ana sayfanın sırası** (ziyaretçi): başlık ve arama, “Toplulukça nedir?” (`AboutIntro`), dört adım, topluluklar, kayan şerit, “Bu hafta kampüste”, topluluk açma çağrısı. Önce ne olduğu ve nasıl katılındığı, sonra içerik. Başlıkta sayı yazmaz, sayılar “Toplulukça nedir?” kutularındadır.
- **Çizimler** (`iso.tsx`, `StandArt`, `community-art.tsx`): giriş sayfaları ve `/topluluk-ac`. Hepsi aynı izometrik dilde, renkleri tokenlardan; kendimiz çizeriz, hazır görsel eklenmez. Çizim yanındaki cümleyi anlatır, süs olsun diye konmaz. Küçükleri ortalı ve 88 px (“Kimler kullanabilir”), büyükleri düz beyaz zeminde, arkasında daire yok (“Neler yapabilirsin”, `FeatureTour`: maddeler solda sabit, kaydırdıkça sağdaki sahne değişir). Arayüz ikonu yerine geçmez: düğme ve bilgi satırında `Icon` kullanılır.
- **Standın kuruluşu** (`StandArt`): giriş sayfası açılınca masa boş başlar; kâğıtlar ve eşyalar yukarıdan düşer, toplar soldan yuvarlanır. Toplam yaklaşık 4 saniye, bir ziyarette bir kez oynar, sonra çizim durur; fareyle üzerine gelinen eşya kendine göre bir kez kıpırdayıp yerine döner (`Toy`). Bu, “üzerine gelince yalnızca renk değişir” kuralının tek istisnasıdır, düğme ve kartlara taşınmaz. `prefers-reduced-motion` açıksa hazır gelir.
- **Hareketli sahneler** (`feature-scenes.tsx`): yalnızca “Neler yapabilirsin”de. Her hareket maddenin cümlesini anlatır; adımlar sırayla olur, aynı anda iki iş yapılmaz. Sahne yalnızca ekrandayken ve sırası gelmişken sürekli oynar (durdurma düğmesi ekibin isteğiyle yok), `prefers-reduced-motion` açıksa hiç oynamaz ve tamamlanmış resim görünür. Yalnızca transform ve opacity.
- **Topluluk açma talebi** (`CommunityRequestDialog`): Pilotta kapalı (`src/config/pilot.ts`), yerinde iletişim bölümü var. Açıldığında: `/topluluk-ac` üstünde açılan pencere, arkası buğulu. Üç adım (topluluk, okul, talep eden); ek sorular yalnızca ilgili cevapta açılır. Gönderince pencere kapanır ve sayfanın başlığında “En kısa sürede sana dönüş yapacağız” görünür; form sunucuya bağlanana kadar altında talebin ulaşmadığı da yazar. Buğu yalnızca bu pencerenin arkasında kullanılır, ekibin isteğidir.
- **Dört adım** (`StepsBand`): kutu yok; adımlar tek bir dalgalı çizginin üstündeki numaralı duraklardır, dar ekranda çizgi dikey iner. Puan gibi okunan yıldız ve kart içi örnek parçalar denendi, beğenilmedi.
- **Sayan sayı** (`CountUp`): yalnızca “Toplulukça nedir?” kutularında; ekrana girince bir kez sayar, hareket azaltma açıksa saymaz. Kutular sadedir, saat ya da takvim biçimli sayaç denendi, beğenilmedi. Sayılar `src/mocks/stats.ts`’te örnektir ve altında “örnek sayılar” yazar: “uydurma sayı yok” kuralının tek istisnası, gerçek toplamlar gelince not da kalkar.
- **Haftanın listesi**: topluluk panosunda tarih, takvim yaprağı yerine ahududu gün sayısıyla yazılır. Üyelere özel etkinliğin yeri bu listede gösterilmez.
- **Logo** (`LogoArt`, `src/components/logo.tsx`): üç kişilik sembol ve kendi yazısı; arka plansız kullanılır, renkleri ve oranı değiştirilmez. Açık zeminde yazı `plum`, koyu zeminde `on-accent`. Sekme ikonu (`app/icon.svg`) yalnızca semboldür.
- **Alt bilgi** koyu (`night`), yazılar `on-accent`.

### Yönetim panelleri (`/yonetim`, `/platform`)

Sitenin renkli dili burada geçerli değildir: koyu antrasit, dolu ama düzenli, az düğme.

- **Renk:** orta alan `#34363a`, paneller ve sol liste `#26282b`, en soldaki şerit `#1b1c1f`. Tek vurgu sitenin pembesi (`#f2a7b8`, üstünde koyu yazı): dolu düğme, seçili bölüm, ikon, halka. `.admin` sınıfı aynı tokenlara koyu karşılık verir, bileşende ayrıca renk yazılmaz. İstisnalar: form hatası ve “Topluluk sayfası”ndaki renk seçici.
- **Yazı:** yalnızca Figtree, sayfa başlığı 30 px.
- **Yerleşim** (`Frame`, `Split`, `Panel`): topluluklar arası geçiş şeridi, ikonlu bölüm listesi, içerik ve sağda dar bilgi sütunu. İçerik panellerde durur, panel içine panel konmaz. Sağ sütun boşluk doldurmaz: ya o ekranın özeti, ya canlı önizleme, ya sıradaki iş.
- **Özet:** en çok üç kutu, hızlı erişim, yaklaşan etkinlikler. İlgi bekleyen iş varsa yalnızca o kutu pembe doludur. Mürdüm ve yeşil denendi, beğenilmedi.
- **Grafik yok;** tek görsel sayı doluluk ve katılım halkasıdır (`Ring`), yanında sayısı da yazar. Renkli rozet yok, durum yazıyla söylenir.
- **Düğme:** ekranda en çok bir dolu düğme. Geri alınamaz ya da seyrek işlem altı çizili yazıdır ve yerinde onay ister.
- **İzin:** izni olmayan bölüm menüde görünmez; adresi elle yazana açıklama çıkar. Platform yöneticisine başvuru cevabı, üye ve katılımcı listesi gösterilmez.
- **Belgeler:** listeler CSV iner (`src/lib/csv.ts`); kullanıcı metni Excel'de formül olarak çalışmaz. Dosyada yalnızca panelde zaten görünen bilgi olur.
- **Alan kimliği** `useId` ile üretilir (`components/admin/ui.tsx`): Next önceki sayfayı gizli tutar, sabit kimlikte etiket yanlış alana gider.

## Renkler (`src/app/globals.css` → `@theme`)

| Token | Değer | Kullanım |
|---|---|---|
| `paper` / `surface` | `#ffffff` | Zemin ve kartlar (zemin tamamen beyaz) |
| `soft` | `#fbf6f4` | Üzerine gelme, pasif alan |
| `ink` | `#2a1f24` | Metin, koyu düğme, "Bu hafta" bloğu |
| `ink-2` | `#5a4950` | İkincil metin (pembe zeminde de bu) |
| `muted` | `#75646b` | Açıklama, tarih. Beyazda 5.5:1. **Pembe zeminde kullanmayın** (4.1:1) |
| `berry` | `#c4304f` | Yalnızca ana aksiyon ve küçük vurgular. Beyaz yazıyla 5.4:1; yazı olarak beyazda 5.4:1, `soft` üstünde 5.05:1 (takvim yaprağının ay adı) |
| `on-accent` | `#ffffff` | Ahududu ve koyu zemin üstündeki yazı. Bileşende `text-white` / `bg-white` yazmayın; `surface` ve `on-accent` kullanın |
| `field` | `#958389` | Form alanı kenarı (beyazda 3.6:1). Pembe zeminde `muted` |
| `pink`, `peach`, `sage`, `butter`, `lilac`, `coral`, `mint`, `sand` | pasteller | Topluluk ve kategori renkleri, renk blokları |
| `blush` | `#fbe8ec` | Dalgalı bölümün zemini, seçili özellik kutusu |
| `plum` | `#6e2e49` | Yalnızca logonun yazısı |
| `night` | `#23262e` | Yalnızca alt bilgi zemini |

`--color-left` token'ı Tailwind'in `text-left` sınıfını renge çevirir; sola hizalamak için `text-start` yazın.

**Mavi yok.** Bilgi rozetleri dahil.

Kategori renkleri (`categoryTint`, `src/components/ui.tsx`): Teknoloji lila · Sanat ve kültür şeftali · Spor ve doğa adaçayı · Sosyal sorumluluk mercan · Kariyer tereyağı · Denizcilik nane.

Durum rozetleri (`Pill`): üye/kayıtlı yeşil, bekliyor sarı, olumsuz/iptal gül, yönetici mürdüm, "yer kaldı" şeftali. Rozette her zaman metin olur; renk tek başına anlam taşımaz.

## Yazı

- Başlık: **Bricolage Grotesque**. Büyük sayfa başlığı (h1, 36 px ve üstü) **500**, kart ve bölüm başlıkları **600**. 700 ve üstü kullanılmaz; hiyerarşi kalınlıkla değil boyut ve renkle kurulur. Harf aralığı h1'de `-0.02em`, h2/h3'te `-0.01em`, 16 px altında 0. h1'de `text-wrap: balance`.
- Arayüz metni (düğme, çip, rozet, sekme): Figtree **500**. 600 yalnızca liste öğesi adı gibi seyrek vurgularda.
- Boyutlar yalnızca Tailwind basamakları: 12, 14, 16, 18, 20, 24, 30, 36, 48, 60 px; `text-[..px]` yazılmaz (kayan şerit ve logo dahil). Ana sayfa h1'i 60, diğer sayfaların h1'i 48, mobilde ikisi de 36. 12 px yalnızca rozet, takvim yaprağı, gün kutusu ve küçük işarette; açıklama metni en az 14.
- Metin: **Figtree**, gövde 16 px, satır yüksekliği 1.5.
- Saat, sayı, kapasite: `tabular-nums`.
- 12 px altı yazı yok.
- Veri setinin önerdiği Poppins / Plus Jakarta Sans çok yaygın olduğu için seçilmedi.

## Biçim

- Köşe: kart ve açılır panel `rounded-2xl` (16 px), büyük renk bloğu ve pencere `rounded-3xl`, düğme ve çip `rounded-full`. İç içe köşe: iç köşe dış köşeden aradaki boşluk kadar küçük olur, en az 4 px; küçük köşe yuvarlanıp bir üst adıma çıkabilir (16 px kart + 12 px boşluk içindeki satır `rounded-lg`, 8 px).
- Gölge: yalnızca iki seviye. `shadow-soft` (arama kutusu), `shadow-lift` (açılır panel). Kartlarda gölge yok. Rastgele gölge yok.
- Kenarlık: kart ve ayraçlarda `border-line` (#ece2de). Çerçeveli düğmenin kenarı `field` (beyazda 3.6:1), üzerine gelince `ink-2`.
- İkon: tek set, 1.6 çizgi kalınlığı (`Icon`), metin içinde 16 px (`size-4`); üst menüde, arama kutusunda ve kendi kutusunda tek başına duran ikonlarda 20 px (`size-5`). Rengi metninin rengi. Emoji ikon yok.
- Kategori rengi kartın başlık bandına değil, başlığın yanındaki küçük kareye konur; pastel renk topluluk işaretlerinde ve renkli anlarda kalır.
- Ahududu: ana aksiyon, seçili sekme çizgisi, takvim yaprağındaki ay adı, etkinlik listelerindeki gün ve saat. Liste satırlarındaki düğmeler `outline`; ekranda tek ahududu düğme.
- Üst menü düz beyaz (`bg-surface`), dalgalı sayfaların en üstünde saydam; bulanıklık (backdrop-blur) yok.

## Etkileşim

- Dokunma alanı: düğmeler en az 36 px (`sm`), varsayılan 44 px (`md`). Üst menü ikonları 44 px.
- Basınca `active:scale-[0.97]`. Üzerine gelince yalnızca renk ya da zemin değişir; döndürme, büyütme, kaydırma yok. Geçişler tek ayardan gelir: 200 ms, `cubic-bezier(0.16, 1, 0.3, 1)` (`--default-transition-*`). Bileşende ayrıca `duration-*` / `ease-*` yazmayın. Yalnızca `transform`, `opacity`, renk ve gölge animasyonu.
- Listeler ilk açılışta hafifçe sırayla girer: `className="stagger"` ve `style={{ "--i": index }}` (40 ms aralık). Sürekli dönen, nabız atan animasyon yok (istisnalar: kayan şerit, dalgalı başlığın yıldızları ve “Neler yapabilirsin” sahneleri).
- `prefers-reduced-motion` açıksa tüm animasyonlar kapanır (`globals.css`).
- Pencereler Esc ile ve dışına tıklayınca kapanır (`useEscape`).
- Ziyaretçi bir işlem yapmak isterse önce hesap istenir (`AuthPrompt`); keşif hesapsız çalışır.
- Geri alınamaz işlemler (topluluktan ayrılmak) önce yerinde onay ister.
- Hazır olmayan özelliğe `#` bağlantısı verilmez: ya pasif düğme + "yakında" notu ya da hiç gösterilmez.

## Durumlar

- **Yükleniyor:** Sayfanın şeklini taklit eden iskelet (`Skeleton`, `loading.tsx`). Dönen çember yok.
- **Boş:** Açıklama + bir çıkış yolu ("Filtreleri temizle").
- **Hata (form):** Alan terk edilince kontrol; hata alanın altında, neden ve nasıl düzeltileceğiyle ("Şifre en az 8 karakter olmalı."). `aria-invalid` + `aria-describedby`.
- **Gönderiliyor:** Düğme pasif, metni "Gönderiliyor…".
- **Etkinlik kapanınca:** iptal, “Sona erdi”, “Kayıt kapandı” bu sırayla bakılır; etkinlik sayfasında sıra sunucunun `blockedReason` yanıtından gelir (`src/lib/event-api.ts`). Başlamış ama bitmemiş etkinlik “Başladı”, listelerde “Şu an sürüyor” yazar. Geçmiş ve iptal edilen etkinlikte kayıt düğmesi, kalan yer ve “Takvimime ekle” gösterilmez; yerine topluluğun sayfasına bağlantı konur.
- **Giriş gerekli:** Yalnızca hesabı olanın görebileceği sayfada ziyaretçi `LoginFirst` kutusunu görür.
- **404:** Markalı sayfa (`app/not-found.tsx`), topluluklara ve haftaya dönüş.

## Metin

- Arayüzde “kulüp” değil **“topluluk”** denir (örnek topluluk adları, sayfa adresleri ve başlıklar dahil).
- Düğme ne yapıyorsa onu söyler: listede “İncele” (sayfayı açar), “Kayıt ol” yalnızca kaydı yapan düğmede; arama düğmesi “Ara”.
- Sayının etiketi sayılan şeyi söyler (“etkinlik bu hafta”, “yeni etkinlik” değil).

- Ara başlıklar **cümle düzeninde** ("Toplulukların"). Büyük harfli, harf aralığı açılmış etiketler kullanılmaz.
- Ünlem yok, "Oops" yok, "keşfet / yükselt / sorunsuz" gibi pazarlama dili yok. Kısa ve somut: "Bu sayfayı bulamadık."
- Örnek veride sayılar yuvarlak olmaz (417 üye, 420 değil); kişi adları kısaltılmış (Deniz A.).

## Erişilebilirlik kontrol listesi (teslimden önce)

- [ ] Metin kontrastı ≥ 4.5:1 (büyük başlık ≥ 3:1)
- [ ] Odak halkası görünür (`:focus-visible` ahududu), yapışkan menü odağı örtmüyor (`scroll-padding-top`)
- [ ] "İçeriğe atla" bağlantısı çalışıyor
- [ ] İkon düğmelerin `aria-label`'ı var; süs ikonları `aria-hidden`
- [ ] Form alanlarının görünür etiketi, yardım metni `aria-describedby` ile bağlı, şifre göster/gizle var
- [ ] Yalnızca renkle anlatılan bilgi yok (gün kutularındaki noktaların `sr-only` karşılığı var)
- [ ] 390 px genişlikte yatay kaydırma yok (ızgara çocuklarına `min-w-0`)
- [ ] Boş durumda açıklama ve bir çıkış yolu var ("Filtreleri temizle")

## Hallmark tabanı (esnetilmez)

- Bilgi satırlarında **ortanokta yok** ("Teknoloji · 417 üye" değil "Teknoloji, 417 üye"); virgül, satır sonu ya da ayrı öğe.
- **Metne yapışık ok yok** ("Haftanın tamamı →" değil "Haftanın tamamını gör"); geri bağlantı yerine "Topluluklar / Topluluk adı" konum satırı.
- **Rozetlerde süs noktası yok**; rozet rengi ve metniyle yeter.
- **Başlık öncesi küçük etiket (eyebrow) yok**: bilgi başlığın ya da altındaki cümlenin içine girer ("Sıradaki kaydın: bugün 15:30, Konferans Salonu.").
- **Kart içinde kart yok**: kartın içindeki durum renkli bir kutu değil, renkli başlık + simge.
- **Sayı uydurma yok**: üyelik toplamı "öğrenci sayısı" diye gösterilmez.
- **Sahte "gönderildi" yok**: sunucuya bağlı olmayan form başarı mesajı vermez, "henüz bağlı değil" der (`data-endpoint=""`).
- **Sayma düzeneği yok**: koltuk başına nokta yerine sayı yazıyla + tek parça çubuk.
- **Etkileşimsiz kutuda üzerine gelme efekti yok**; efekt yalnızca tıklanabilir öğede.
- Aralıklarda kısa tire: "7-13 Aralık", "15:30-17:30"; tırnaklar “ ”.
- Odak halkası anında görünür (geçişe girmez), öğenin kendi köşesini izler; arama kutusunda halka tek ve dışarıdadır (içteki alan `outline-none`), form alanları odakta kenar değil halka gösterir.

## unslop tabanı

- Başlıklar, düğmeler, etiketler ve boş durum başlıkları nokta ile bitmez; birden çok cümlelik açıklamalar biter.
- Selamlama başlığı yok ("Tekrar hoş geldin" değil "Giriş yap").
- Arama kutusunda kısa yer tutucu ("Topluluk adı ya da ilgi alanı"); tırnaklı örnek listesi yok.
- Doğrulanamayan söz yok ("Bir dakika sürer" gibi).
- Yeni kodda boşluklar 4 px ızgarasında; küçük öğelerin içinde (rozet, takvim yaprağı, çip) 2 px oynama serbest. Mevcut `py-2.5` gibi değerler dokunulan yerde düzeltilir. Aynı listedeki satırlar aynı yükseklikte.
- Tanımlı geçiş yazılır (`transition-colors`, `transition-[transform,opacity]`), `transition-all` yok.
- Şablon testi: topluluk adı ve BANÜ çıkarılınca ekran başka bir ürüne de uyuyorsa metne ve imzaya (takvim yaprağı, topluluk işareti) dön.

## Kaçınılacaklar

Büyük harfli etiketler · açık sayfada tek koyu blok · `#` bağlantılar · yuvarlak sahte sayılar · mor-mavi gradyan · cam efekti · parlayan bloblar · emoji ikon · "3 özellik kartı" hero · stok fotoğraf · her yerde gölge · aynı sayfada birden fazla ahududu düğme · Meetup'ın illüstrasyonlarını, logosunu ya da kırmızısını kopyalamak.
