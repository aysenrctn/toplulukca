# Toplulukça · web

Next.js (App Router) + TypeScript + Tailwind CSS 4.

```bash
cd web
npm ci
npm run dev      # http://localhost:3001 (backend 3000'de çalışır, APP_URL 3001 bekler)
npm run build
npm run lint
npm test         # Vitest: src/lib altındaki *.test.ts dosyaları
```

## Testler

Saf yardımcılar (tarih biçimleri, API yanıtlarının çevrilmesi, yönetim kuralları) Vitest ile test edilir; test dosyası test ettiği dosyanın yanında durur (`admin.ts` → `admin.test.ts`). CI'da `web.yml` her PR'da `npm test` çalıştırır.

## Örnek veri

Topluluk listesi, topluluk sayfası, oradaki başvuru işlemleri, etkinlik listeleri (ana sayfa, `/bu-hafta`, topluluk sayfası), etkinlik sayfası (kayıt, iptal ve takvim dosyası dahil), Hesabım, topluluk duyuruları, bildirimler ve bildirim ayarları, yönetim panelinin özeti, başvuruları, üyeleri, etkinlikleri (kayıtlar ve yoklama dahil), duyuruları, CSV dosyaları, yöneticileri ve topluluk sayfası formu ile platform paneli backend'den okunur (`src/lib/communities.ts`, `src/lib/event-api.ts`, `src/lib/manage-events.ts`, `src/lib/manage-announcements.ts`, `src/lib/platform.ts`, `src/lib/use-load.ts`). Diğer sayfalar bağlanana kadar `src/mocks/data.ts` içindeki **örnek veriyle** çalışır.
Topluluklar, etkinlikler ve kişiler uydurmadır; kişi adları kısaltılmıştır (ör. "Deniz A."). Bu dosyaya gerçek kişi bilgisi eklemeyin.

| Klasör | İçerik |
|---|---|
| `src/lib/types.ts` | Alan türleri (Club, Event, …). API sözleşmesi netleşince güncellenir. |
| `src/lib/format.ts` | Tarih yardımcıları |
| `src/mocks/data.ts` | Örnek veri |
| `src/config/institution.ts` | Kuruma özel metinler (kurum adı, site başlığı, alt bilgideki bağımsızlık ibaresi). Başka bir yerde kurum adı yazılmaz. |
| `src/config/pilot.ts` | Pilotta kapalı olan bölümler |
| `src/config/privacy.ts` | KVKK metninin henüz belli olmayan bilgileri. Hepsi dolup metin kontrol edilene kadar `/kvkk` yalnızca `npm run dev`'de görünür |
| `src/config/terms.ts` | Kullanım koşullarının yayın durumu. Metin kontrol edilene kadar `/kullanim-kosullari` yalnızca `npm run dev`'de görünür |
| `src/config/preview.ts` | Tasarım incelemesi ayarı (`NEXT_PUBLIC_PREVIEW`) |

**Üyelere özel içerik:** Üyelere özel duyurunun gövdesi (`body`) ve üyelere özel etkinliğin yeri (`place`) üye olmayana gönderilmez. Bu süzme sunucu bileşenlerinde yapılır (`src/mocks/viewer.ts`, backend'in yapacağı işi taklit eder); istemci bileşenleri `@/mocks/data`'yı import etmez, yalnızca `@/mocks/today`'i kullanır. Süzme örnek oturumdaki üyeliklere bakar, sağ alttaki “Ziyaretçi” önizlemesine bakmaz; bu yüzden ziyaretçi önizlemesinde de üye olunan topluluğun bilgileri tarayıcıya gider (yalnızca örnek veri için). API bağlanınca süzmeyi NestJS oturuma göre yapar; istemcideki `loggedIn` / üyelik kontrolleri yalnızca görünüm içindir.

## Backend bağlantısı ve tasarım incelemesi

Ayarlar `.env.local` dosyasındadır (`cp .env.example .env.local`); değişince `npm run dev` yeniden başlatılır.

- **Backend ile:** Repo kökünde `docker compose up -d --build backend` (ayrıntı ve örnek hesaplar `backend/README.md`; sondaki `backend` sitenin Docker'da da açılıp 3001 portunu tutmasını önler). Tarayıcı `/api/v1` adresini çağırır, Next bunu `API_ORIGIN`'e aktarır. İstekler `src/lib/api.ts` ile atılır, hata metinleri `src/lib/api-errors.ts` dosyasındadır, oturum `src/components/session.tsx` içinde `GET /auth/me` ile okunur.
- **Canlıda:** İstekler backend'e Next üzerinden gider ve Next ziyaretçinin IP'sini (`X-Forwarded-For`) kendisi yazmaz, gelen başlığı olduğu gibi geçirir. Bu yüzden önde bu başlığı kendisi yazan bir ters vekil (ör. Caddy, nginx) durmalı, Next ve backend portları dışarı açılmamalı ve backend'in `TRUST_PROXY` ayarı doldurulmalı. Yoksa bütün ziyaretçiler tek IP sayılır ya da sahte IP ile istek sınırı aşılabilir.
- **Backend'siz, tasarıma bakmak için:** `NEXT_PUBLIC_PREVIEW=1`. Oturum sahte olur; sağ altta "Ziyaretçi / Doğrulanmamış / Giriş yapmış" düğmesi, sayfaların altında "Önizleme" çubuğu görünür. Canlı derlemede yok sayılır.

## Sayfalar

| Adres | Sayfa |
|---|---|
| `/` | Ziyaretçi: topluluk panosu (arama + kategori filtresi). Giriş yapmış: haftalık ajanda |
| `/bu-hafta` | Kampüste bu hafta (haftalık ajanda) |
| `/topluluklar` | Topluluk panosu |
| `/topluluk-ac` | Topluluk açma tanıtımı ve iletişim adresi (`institution.contactEmail`). Talep formu pilotta kapalı (`src/config/pilot.ts`) |
| `/kullanim-kosullari` | Kullanım koşulları. "Bildir" bağlantıları (`src/components/report-link.tsx`) iletişim adresine hazır e-posta taslağı açar |
| `/yonetim/[slug]` | Topluluk yöneticisi paneli: özet, başvurular, üyeler, etkinlikler ve yoklama, duyurular, belgeler (CSV), topluluk sayfası, yöneticiler (örnek: `robotik` bütün izinler, `satranc` iki izin) |
| `/platform` | Platform yöneticisi paneli: topluluklar, topluluk açma, yönetici atama (açılma talepleri pilotta kapalı). Yalnızca platform yöneticisine açılır |
| `/k/[slug]` | Topluluk sayfası, başvuru, geri çekme ve ayrılma, ör. `/k/yazilim-bilisim` (etkinlik ve duyurularıyla) |
| `/e/[slug]` | Etkinlik sayfası, kayıt ve kayıt iptali. Örnek veride `/e/git-github-atolyesi` |
| `/giris`, `/kayit` | Giriş yap, hesap aç |
| `/hesap-bilgileri` | Ad ve şifre değiştirme (`PATCH /me`, `PATCH /me/password`) |
| `/sifre-sifirla` | Şifre sıfırlama isteği; e-postadaki bağlantıyla (`?token=`) yeni şifre formu |
| `/eposta-dogrula` | Kayıttan sonra “gelen kutuna bak”; e-postadaki bağlantıyla (`?token=`) doğrulama |

Renkler `src/app/globals.css` içindeki `@theme` bloğunda; ortak parçalar `src/components/ui.tsx`.
