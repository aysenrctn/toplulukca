# Toplulukça · web

Next.js (App Router) + TypeScript + Tailwind CSS 4.

```bash
cd web
npm install
npm run dev      # http://localhost:3000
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

**API bağlanınca dikkat:** Üyelere özel duyuru içeriği ve üyelere özel etkinliğin konumu şu an örnek veride tam duruyor ve yalnızca tarayıcıda gizleniyor. API gelince bu filtreyi backend yapar (ziyaretçiye içerik hiç gönderilmez, yalnızca `membersOnlyCount` gelir); istemcideki `loggedIn` / üyelik kontrolleri yalnızca görünüm içindir, asıl yetki kontrolü NestJS'tedir.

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
