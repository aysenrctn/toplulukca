# Toplulukça · Backend

NestJS + TypeScript, PostgreSQL 17, TypeORM. Ayrıntılı plan: [`docs/backend-plan.md`](../docs/backend-plan.md).

## Gereksinimler

- Node.js 22 (sürüm `.nvmrc` dosyasında)
- Docker Desktop (veritabanı için)

## İlk kurulum

```bash
# repo kökünde: veritabanını başlat
cp .env.example .env
docker compose up -d db

# backend klasöründe
cd backend
cp .env.example .env      # kullanıcı adı/parola kökteki .env ile aynı olmalı
# .env içindeki JWT_SECRET satırını doldur (her geliştirici kendi anahtarını üretir):
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
npm install
npm run migration:run     # tabloları oluşturur
npm run start:dev         # http://localhost:3000/api/v1/health
```

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run start:dev` | Geliştirme sunucusu (değişiklikte yeniden başlar) |
| `npm run build` | `dist/` klasörüne derler |
| `npm run lint` | ESLint |
| `npm run format` | Prettier ile biçimlendirir |
| `npm test` | Birim testleri (veritabanına bağlanmaz) |
| `npm run test:e2e` | e2e testleri, gerçek PostgreSQL üzerinde |
| `npm run migration:run` | Bekleyen migration'ları çalıştırır |
| `npm run migration:revert` | Son migration'ı geri alır |
| `npm run migration:show` | Hangi migration'ların çalıştığını gösterir |
| `npm run migration:generate -- src/database/migrations/<Ad>` | Entity değişikliğinden migration üretir |

## Şema değişikliği nasıl yapılır

`synchronize` kapalıdır; tablolar yalnızca migration ile değişir (plan 2.2).

1. Entity dosyasını değiştir. Yeni entity ise `src/database/entities.ts` listesine ekle.
2. Geliştirme veritabanı güncel olmalı: `npm run migration:run`
3. Migration üret: `npm run migration:generate -- src/database/migrations/AddEventCoverImage`
4. Üretilen dosyayı oku, `npx prettier --write` ile biçimlendir ve sınıfı `src/database/migrations/index.ts` listesinin **sonuna** ekle.
5. `npm run migration:run` ve `npm run test:e2e` çalıştır.

**Canlıda geri alırken dikkat:** `AddAdminPermissions` geri alınıp yeniden uygulanırsa o anki bütün yöneticiler beş izni birden alır (kısıtlanmış izinler sıfırlanır). `AddApplicationQuestions` geri alınırsa başvuru soruları ve cevapları kalıcı olarak silinir.

Şema değişikliği ayrı, küçük bir PR ile gelir ve diğer backend geliştiriciye haber verilir (plan 9, 11.5). e2e testlerindeki "migration'lar entity'lerle birebir uyumlu" testi, migration'ı unutulmuş bir entity değişikliğini yakalar.

## Testler

- **Birim testleri** `src/**/*.spec.ts`; veritabanına bağlanmaz.
- **e2e testleri** `test/**/*.e2e-spec.ts`; `DATABASE_URL_TEST` ile ayrı bir veritabanı kullanır (`toplulukca_test`). Veritabanı yoksa ilk çalışmada oluşturulur, ardından migration'lar çalıştırılır. Adı `_test` ile bitmeyen bir veritabanında testler hiç başlamaz.
- Her test dosyası kendi verisini kurar (`test/utils/factories.ts`) ve başında tabloları boşaltır (`truncateAllTables`). Gerçek kişisel veri kullanılmaz.
- Proje ESM (`"type": "module"`) olduğu için Jest `--experimental-vm-modules` ile çalışır. Bağımlılıkları sahte sürümle değiştirmek için `jest.mock` yerine NestJS'in `Test.createTestingModule(...).overrideProvider(...)` yöntemi kullanılır.

## Ortak parçalar (`src/common`)

Her modülün kullandığı hazır parçalar. `CommonModule` global olduğu için ayrıca içe aktarmak gerekmez.

| İhtiyaç | Kullanılacak şey |
|---|---|
| Giriş şart | `@UseGuards(JwtAuthGuard)` + `@CurrentUser() user: User` |
| Giriş isteğe bağlı (`viewer` bloğu) | `@UseGuards(OptionalJwtAuthGuard)` + `@CurrentUser() user: User \| null` |
| Topluluk yönetimi (`/manage/:communitySlug/...`) | Controller'ın üstüne `@UseGuards(CommunityAdminGuard)` + `@CurrentCommunity() community: Community`. Her uç bir izin de bildirir: `@RequireCommunityPermission(CommunityPermission.Events)` ya da her yöneticiye açıksa `@AnyCommunityAdmin()`. İkisi de yoksa uç çalışmaz (500) |
| Platform yönetimi (`/platform/...`) | Controller'ın üstüne `@UseGuards(PlatformAdminGuard)` |
| İş kuralı hatası | `throw new AppException(ErrorCode.EventFull, 'Türkçe mesaj', HttpStatus.CONFLICT)` |
| Sayfalı liste | Sorgu DTO'su `PaginationQueryDto`'yu genişletir; yanıt `paginate(items, total, query)` |
| Slug | `slugify('Kordon Doğa')` → `kordon-doga`. Adresten gelen slug sorgudan önce `isSlug(value)` ile süzülür; biçime uymayan değer `404` döner |
| Kullanıcı bu topluluğun üyesi mi, durumu ne | Modüle `imports: [MembershipsModule]`; `memberships.isApprovedMember(userId, communityId)`, `getViewerState(...)`, liste için `getViewerStates(...)` (plan 8.2) |
| Yönetici üyeliği oluşturmak (seed, "yönetici ata") | Üyeliği yazdığın transaction'da `grantAllPermissions(manager, membership.id)` çağır; yoksa yöneticinin hiç izni olmaz (plan 3.4) |
| E-posta göndermek | Modüle `imports: [MailModule]`; `mail.send({ to, subject, template, data })` |
| Bildirim oluşturmak (üyelik kararı, etkinlik iptali, yönetici izni) | Modüle `imports: [NotificationsModule]`; kararı yazdığın transaction'da `notifications.notifyMembershipDecision(manager, { userId, communityId, approved })` (diğerleri plan 8.1). E-postayı zamanlanmış iş sonra gönderir |
| E-postaya site bağlantısı koymak | `src/config/app-links.ts` (`communityLink`, `eventLink`, ...) |
| Uca özel istek sınırı (giriş, kayıt, şifre sıfırlama) | `@RateLimit('login')`; işaretsiz uçlara genel sınır kendiliğinden uygulanır |

- Hata kodları `src/common/errors/error-codes.ts` dosyasındadır ve plandaki tabloyla (6.1) aynıdır. Yeni kod eklenirse ikisi birlikte güncellenir.
- DTO'daki her doğrulama kuralına Türkçe `message` yazılır; kullanıcı o metni görür. DTO'da olmayan alan kendiliğinden reddedilir.
- Yönetim uçlarında alt kaynak her zaman topluluğuyla birlikte aranır: `where: { id, communityId: community.id }` (plan 3.3).
- e2e testinde giriş yapmış gibi istek atmak için: `.set('Cookie', await sessionCookie(app, user))` (`test/utils/auth.ts`).
- e2e testlerinde e-posta gönderilmez; gönderilenler `testApp.mail.sent` içinde durur: `expect(testApp.mail.sentTo(user.email, 'password-reset')).toHaveLength(1)`. Posta sunucusu kapalıymış gibi denemek için `testApp.mail.failing = true`.

## Güvenlik ayarları

Bütün uçlara kendiliğinden uygulanır; modül yazarken ayrıca bir şey yapmak gerekmez (plan 7.2.2, 7.2.3).

- **Güvenlik başlıkları:** `helmet`.
- **CORS:** yalnızca `APP_URL` adresine, cookie ile izin verilir.
- **CSRF:** durum değiştiren isteklerde (`POST`, `PUT`, `PATCH`, `DELETE`) `Origin` başlığı `APP_URL` değilse `403 CSRF_ORIGIN_MISMATCH`. Gövdeli isteklerde yalnızca `Content-Type: application/json` kabul edilir.
- **İstek sınırı** (dakikada): giriş 10 ve kayıt 5 (IP + e-posta başına), şifremi unuttum ayrıca adres başına saatte 5; bu uçların toplamı IP başına 300; diğer uçlar oturum varsa kullanıcı başına 120, yoksa IP başına 600. Aşılınca `429 TOO_MANY_REQUESTS` ve `Retry-After` döner. Sayılar `RATE_LIMIT_*` değişkenleriyle değiştirilebilir. Sayaçlar bellekte tutulur; uygulama yeniden başlayınca sıfırlanır.
- **Gerçek IP:** uygulama bir ters vekilin (ya da Next.js sunucusunun) arkasındaysa `TRUST_PROXY` doldurulmalıdır; boş kalırsa bütün kullanıcılar tek IP gibi sayılır. Arkada değilse boş bırakılır; yoksa isteyen herkes `X-Forwarded-For` yazarak sınırı atlatabilir.
- **`TRUST_PROXY` sayı olarak verildiyse backend'in portu dışarıya açık olmamalıdır.** Uygulama, isteğin aradaki sunucudan geldiğini varsayar ve `X-Forwarded-For` başlığına güvenir. Port dışarıya açıksa biri aradaki sunucuyu atlayıp doğrudan istek atar, başlığı kendisi yazar ve istek sınırlarını atlatır. Port kapatılamıyorsa sayı yerine aradaki sunucunun adresini yazın (ör. `TRUST_PROXY=10.0.0.5`).

Geliştirirken frontend `APP_URL` adresinde açılmalıdır (örnekte `http://localhost:3001`; backend 3000'de çalıştığı için frontend `next dev -p 3001` ile başlatılır). Testlerde sınırlar yüksek tutulur (`test/setup/test-env.ts`); sınırı deneyen testler `createAppWithEnv` ile kendi değerlerini verir.

## E-posta

- Gönderim SMTP ile yapılır (`nodemailer`); ayarlar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` değişkenlerindedir.
- **Geliştirirken `MAIL_TRANSPORT=console` yazın** (`.env.example`'da hazır): e-posta gönderilmez, içeriği konsola yazılır; şifre sıfırlama ya da doğrulama bağlantısı oradan kopyalanır. Bu ayar yoksa varsayılan SMTP'dir ve `SMTP_HOST` boşsa uygulama açılmaz. Canlıda `console` seçilemez ve `MAIL_FROM` zorunludur.
- Yeni şablon `src/modules/mail/templates/index.ts` dosyasına eklenir: önce verisinin tipi (`MailTemplateData`), sonra metni (`mailTemplates`). Ortak görünüm `renderLayout` ile gelir; kullanıcıdan gelen metinler HTML'e kendiliğinden güvenli yazılır.
- `mail.send` gönderim başarısız olursa hata fırlatır. İsteği bekletmemek gereken yerde (ör. şifre sıfırlama) beklenmeden çağrılır ve hata loglanır. Loga e-posta adresi ya da bağlantı yazılmaz: hatanın mesajı değil, `describeMailError(error)` ile yalnızca kodları yazılır (posta sunucusunun mesajı alıcı adresini içerebilir).

## Klasör yapısı

```
src/
├─ main.ts, app.module.ts
├─ app.setup.ts          # /api/v1 ön eki ve genel ayarlar (main.ts ve testler ortak kullanır)
├─ config/               # ortam değişkenleri ve doğrulaması
├─ database/             # TypeORM ayarı, data-source (komut satırı), migrations/
├─ common/               # guard'lar, decorator'lar, hata biçimi, oturum, doğrulama, yardımcılar
└─ modules/<modül>/      # her modül kendi klasöründe; entity'ler entities/ altında
```
