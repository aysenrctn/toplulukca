# Toplulukça · web

Next.js (App Router) + TypeScript + Tailwind CSS 4.

```bash
cd web
npm install
npm run dev      # http://localhost:3001 (backend 3000'de çalışır, APP_URL 3001 bekler)
npm run build
npm run lint
```

## Örnek veri

Backend API hazır olana kadar sayfalar `src/mocks/data.ts` içindeki **örnek veriyle** çalışır.
Kulüpler, etkinlikler ve kişiler uydurmadır; kişi adları kısaltılmıştır (ör. "Deniz A."). Bu dosyaya gerçek kişi bilgisi eklemeyin.

| Klasör | İçerik |
|---|---|
| `src/lib/types.ts` | Alan türleri (Club, Event, …). API sözleşmesi netleşince güncellenir. |
| `src/lib/format.ts` | Tarih ve kapasite yardımcıları |
| `src/mocks/data.ts` | Örnek veri |

**Üyelere özel içerik:** Üyelere özel duyurunun gövdesi (`body`) ve üyelere özel etkinliğin yeri (`place`) üye olmayana gönderilmez. Bu süzme sunucu bileşenlerinde yapılır (`src/mocks/viewer.ts`, backend'in yapacağı işi taklit eder); istemci bileşenleri `@/mocks/data`'yı import etmez, yalnızca `@/mocks/today`'i kullanır. API bağlanınca süzmeyi NestJS yapar; istemcideki `loggedIn` / üyelik kontrolleri yalnızca görünüm içindir.

Giriş yapma şimdilik sahtedir: sağ alttaki "Ziyaretçi / Giriş yapmış" düğmesi ve sayfaların altındaki
"Önizleme" çubuğu yalnızca tasarım incelemesi içindir.

## Sayfalar

| Adres | Sayfa |
|---|---|
| `/` | Ziyaretçi: kulüp panosu (arama + kategori filtresi). Giriş yapmış: haftalık ajanda |
| `/bu-hafta` | Kampüste bu hafta (haftalık ajanda) |
| `/kulupler` | Kulüp panosu |
| `/k/[slug]` | Kulüp sayfası, ör. `/k/yazilim-bilisim` |
| `/e/[slug]` | Etkinlik sayfası, ör. `/e/git-github-atolyesi` |
| `/giris`, `/kayit` | Giriş yap, hesap aç |
| `/sifre-sifirla` | Şifre sıfırlama isteği (henüz sunucuya bağlı değil) |

Renkler `src/app/globals.css` içindeki `@theme` bloğunda; ortak parçalar `src/components/ui.tsx`.
