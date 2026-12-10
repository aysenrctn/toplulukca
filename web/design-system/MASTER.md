# Toplulukça tasarım sistemi

Bu sayfa arayüzün ortak kurallarıdır. Yeni bir sayfa ya da bileşen yazmadan önce okuyun.
Bir sayfaya özel kural gerekirse `design-system/pages/<sayfa>.md` açın; o dosya bu belgeyi yalnızca o sayfa için geçersiz kılar.

Kaynaklar: [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) veri seti ("Membership/Community" ve "Local Events & Discovery" ürün tipleri) ekibin istekleriyle birleştirildi. Veri setinin önerdiği mor/turuncu/mavi paletler ve Glassmorphism/Aurora stilleri bilinçli olarak alınmadı. Ardından [taste-skill](https://github.com/Leonxlnx/taste-skill) `redesign-skill` denetim listesiyle "AI izi" taraması yapıldı; sürekli animasyon, mıknatıslı düğme, cam efekti, film greni gibi "ajans" önerileri sadelik ve erişilebilirlik gereği alınmadı. Son olarak [Hallmark](https://github.com/Nutlope/hallmark) "cila" derinliğinde uygulandı: görünüm ve sayfa düzenleri korundu, Hallmark'ın "Taban" kurallarına takılanlar düzeltildi. Damga ve muafiyetler `src/app/globals.css`'in ilk satırlarında.

## Yön

- **Sade, sıcak, öğrenci işi.** Kurumsal değil, "AI şablonu" gibi değil.
- **Stil:** Yumuşatılmış "renk blokları" (Vibrant & Block-based) + hafif gölgeli kartlar (Soft UI) + kategori kutularında Bento ızgara.
- **Desen:** Topluluk kanıtı önde (kaç öğrenci, kaç kulüp), tek ana aksiyon, durum her yerde görünür.

## Renkler (`src/app/globals.css` → `@theme`)

| Token | Değer | Kullanım |
|---|---|---|
| `paper` / `surface` | `#ffffff` | Zemin ve kartlar (zemin tamamen beyaz) |
| `soft` | `#fbf6f4` | Üzerine gelme, pasif alan |
| `ink` | `#2a1f24` | Metin, koyu düğme, "Bu hafta" bloğu |
| `ink-2` | `#5a4950` | İkincil metin (pembe zeminde de bu) |
| `muted` | `#75646b` | Açıklama, tarih. Beyazda 5.5:1. **Pembe zeminde kullanmayın** (4.1:1) |
| `berry` | `#c4304f` | Yalnızca ana aksiyon ve küçük vurgular. Beyaz yazıyla 5.4:1 |
| `on-accent` | `#ffffff` | Ahududu ve koyu zemin üstündeki yazı. Bileşende `text-white` / `bg-white` yazmayın; `surface` ve `on-accent` kullanın |
| `field` | `#958389` | Form alanı kenarı (beyazda 3.6:1). Pembe zeminde `muted` |
| `pink`, `peach`, `sage`, `butter`, `lilac`, `coral`, `mint`, `sand` | pasteller | Kulüp ve kategori renkleri, renk blokları |

**Mavi yok.** Bilgi rozetleri dahil.

Kategori renkleri (`categoryTint`, `src/components/ui.tsx`): Teknoloji lila · Sanat ve kültür şeftali · Spor ve doğa adaçayı · Sosyal sorumluluk mercan · Kariyer tereyağı · Denizcilik nane.

Durum rozetleri (`Pill`): üye/kayıtlı yeşil, bekliyor sarı, olumsuz/iptal gül, yönetici mürdüm, "yer kaldı" şeftali. Rozette her zaman metin olur; renk tek başına anlam taşımaz.

## Yazı

- Başlık: **Bricolage Grotesque** 700, sıkı harf aralığı (`-0.02em`), h1'de `text-wrap: balance`.
- Metin: **Figtree**, gövde 16 px, satır yüksekliği 1.5.
- Saat, sayı, kapasite: `tabular-nums`.
- 12 px altı yazı yok (takvim yaprağındaki ay etiketi 11 px, büyük harf ve kalın; istisna).
- Veri setinin önerdiği Poppins / Plus Jakarta Sans çok yaygın olduğu için seçilmedi.

## Biçim

- Köşe: kart `rounded-3xl`, büyük blok `rounded-[32px]`, düğme ve çip `rounded-full`.
- Gölge: yalnızca iki seviye. `shadow-soft` (arama kutusu), `shadow-lift` (kart üzerine gelince). Rastgele gölge yok.
- Kenarlık: `border-line` (#ece2de).
- İkon: tek set, 1.8 çizgi kalınlığı (`Icon`). Emoji ikon yok.

## Etkileşim

- Dokunma alanı: düğmeler en az 36 px (`sm`), varsayılan 44 px (`md`). Üst menü ikonları 44 px.
- Basınca `active:scale-[0.97]`. Geçişler tek ayardan gelir: 200 ms, `cubic-bezier(0.16, 1, 0.3, 1)` (`--default-transition-*`). Bileşende ayrıca `duration-*` / `ease-*` yazmayın. Yalnızca `transform`, `opacity`, renk ve gölge animasyonu.
- Listeler ilk açılışta hafifçe sırayla girer: `className="stagger"` ve `style={{ "--i": index }}` (40 ms aralık). Sürekli dönen, nabız atan animasyon yok.
- `prefers-reduced-motion` açıksa tüm animasyonlar kapanır (`globals.css`).
- Pencereler Esc ile ve dışına tıklayınca kapanır (`useEscape`).
- Ziyaretçi bir işlem yapmak isterse önce hesap istenir (`AuthPrompt`); keşif hesapsız çalışır.
- Geri alınamaz işlemler (kulüpten ayrılmak) önce yerinde onay ister.
- Hazır olmayan özelliğe `#` bağlantısı verilmez: ya pasif düğme + "yakında" notu ya da hiç gösterilmez.

## Durumlar

- **Yükleniyor:** Sayfanın şeklini taklit eden iskelet (`Skeleton`, `loading.tsx`). Dönen çember yok.
- **Boş:** Açıklama + bir çıkış yolu ("Filtreleri temizle").
- **Hata (form):** Alan terk edilince kontrol; hata alanın altında, neden ve nasıl düzeltileceğiyle ("Şifre en az 8 karakter olmalı."). `aria-invalid` + `aria-describedby`.
- **Gönderiliyor:** Düğme pasif, metni "Gönderiliyor…".
- **404:** Markalı sayfa (`app/not-found.tsx`), kulüplere ve haftaya dönüş.

## Metin

- Ara başlıklar **cümle düzeninde** ("Kulüplerin"). Büyük harfli, harf aralığı açılmış etiketler kullanılmaz.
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
- **Metne yapışık ok yok** ("Haftanın tamamı →" değil "Haftanın tamamını gör"); geri bağlantı yerine "Kulüpler / Kulüp adı" konum satırı.
- **Rozetlerde süs noktası yok**; rozet rengi ve metniyle yeter.
- **Başlık öncesi küçük etiket (eyebrow) yok**: bilgi başlığın ya da altındaki cümlenin içine girer ("Sıradaki kaydın: bugün 15:30, Konferans Salonu.").
- **Kart içinde kart yok**: kartın içindeki durum renkli bir kutu değil, renkli başlık + simge.
- **Sayı uydurma yok**: üyelik toplamı "öğrenci sayısı" diye gösterilmez.
- **Sahte "gönderildi" yok**: sunucuya bağlı olmayan form başarı mesajı vermez, "henüz bağlı değil" der (`data-endpoint=""`).
- **Sayma düzeneği yok**: koltuk başına nokta yerine sayı yazıyla + tek parça çubuk.
- **Etkileşimsiz kutuda üzerine gelme efekti yok**; efekt yalnızca tıklanabilir öğede.
- Aralıklarda kısa tire: "7-13 Aralık", "15:30-17:30"; tırnaklar “ ”.
- Odak halkası anında görünür (geçişe girmez), form alanları odakta kenar değil halka gösterir.

## Kaçınılacaklar

Büyük harfli etiketler · açık sayfada tek koyu blok · `#` bağlantılar · yuvarlak sahte sayılar · mor-mavi gradyan · cam efekti · parlayan bloblar · emoji ikon · "3 özellik kartı" hero · stok fotoğraf · her yerde gölge · aynı sayfada birden fazla ahududu düğme · Meetup'ın illüstrasyonlarını, logosunu ya da kırmızısını kopyalamak.
