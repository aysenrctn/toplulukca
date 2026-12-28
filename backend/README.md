# Toplulukça · Backend

NestJS + TypeScript, PostgreSQL 17, TypeORM. Ayrıntılı plan: [`docs/backend-plan.md`](../docs/backend-plan.md).

## Gereksinimler

- Node.js 22 (sürüm `.nvmrc` dosyasında)
- Docker Desktop (veritabanı için)

## İlk kurulum

```bash
# repo kökünde: yalnızca veritabanını ve Mailpit'i başlat
# (backend'i burada npm ile çalıştıracağız; "docker compose up -d" backend'i de 3000'de açar ve port çakışır)
cp .env.example .env
docker compose up -d db mailpit

# backend klasöründe
cd backend
cp .env.example .env      # kullanıcı adı/parola kökteki .env ile aynı olmalı
# .env içindeki JWT_SECRET satırını doldur (her geliştirici kendi anahtarını üretir):
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
npm install
npm run migration:run     # tabloları oluşturur
npm run seed              # platform yöneticisi; SEED_SAMPLE_DATA=true ise örnek veri (önce .env'de SEED_* satırları)
npm run start:dev         # http://localhost:3000/api/v1/health
```

API dokümanı (Swagger) geliştirmede `http://localhost:3000/api/docs` adresindedir; ham OpenAPI JSON `/api/docs-json`. Yalnızca `.env`'de `SWAGGER_ENABLED=true` yazılıysa açılır (örnek dosyada açık); canlıda (`NODE_ENV=production`) her durumda kapalıdır. DTO alanları, `nest-cli.json`'daki Swagger eklentisiyle derleme sırasında kendiliğinden belgelenir. Dokümandan yalnızca `GET` uçları denenebilir: durum değiştiren istekler CSRF kontrolü gereği yalnızca `APP_URL` adresinden kabul edilir.

## Docker ile çalıştırma

`docker-compose.yml` **yalnızca yerel geliştirme içindir**; canlıda kullanılmaz (içinde `NODE_ENV=development`, açık Swagger ve her açılışta değişebilen `JWT_SECRET` var). Site, backend, veritabanı ve Mailpit'i bilgisayara Node kurmadan birlikte açmak için repo kökünde:

```bash
cp .env.example .env      # .env zaten varsa atla
# örnek veri istiyorsan .env'de SEED_PLATFORM_ADMIN_PASSWORD ve SEED_SAMPLE_PASSWORD satırlarını şimdi doldur
docker compose up -d --build --wait
docker compose exec backend node dist/database/seed/seed.cli.js   # isteğe bağlı: yönetici ve örnek veri
```

| Servis | Adres |
|---|---|
| Site | `http://localhost:3001` (port: `WEB_PORT`; değişirse `APP_URL` de değişir) |
| API | `http://localhost:3000/api/v1/health` (port: `BACKEND_PORT`) |
| API dokümanı | `http://localhost:3000/api/docs` |
| Mailpit (gönderilen e-postalar) | `http://localhost:8025` |

- Portlar yalnızca bu bilgisayara açıktır. Veritabanı ve Mailpit her zaman öyle kalır; aynı ağdaki başkası veritabanına ya da Mailpit'teki şifre sıfırlama bağlantılarına ulaşamaz. Frontend'i telefondan denemek için yalnızca API ağa açılabilir: kökteki `.env`'de geçici olarak `BACKEND_BIND_ADDRESS=0.0.0.0`, iş bitince `127.0.0.1`.
- Seed, adresi doğrulanmamış bir hesabı platform yöneticisi yapmaz. Örnek topluluklar yalnızca `SEED_SAMPLE_DATA=true` iken oluşur (compose'da açık).
- Seed'den sonra `SEED_PLATFORM_ADMIN_PASSWORD` satırını kökteki `.env`'den silin ve `docker compose up -d` çalıştırın: şifre, konteyner yeniden oluşturulana kadar ortamında kalır (`docker inspect` ile görülebilir).
- Backend konteyneri açılışta bekleyen migration'ları çalıştırır, sonra API'yi başlatır.
- `JWT_SECRET` kökteki `.env`'de boşsa konteyner her başladığında rastgele üretilir; yeniden başlatınca oturumlar düşer.
- Backend'i Docker dışında (`npm run start:dev`) çalıştırırken e-postaları Mailpit'te görmek için `backend/.env`'de: `MAIL_TRANSPORT=smtp`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`.
- İmajda (`backend/Dockerfile`) `NODE_ENV=production` vardır ve migration çalıştırılmaz; canlıda migration ayrı bir adımdır.
- Site imajı (`web/Dockerfile`) derlenmiş siteyi çalıştırır; `web/` altında kod değişince `docker compose up -d --build web`. Siteyi `npm run dev` ile çalıştırıyorsan Docker'da yalnızca `docker compose up -d --build backend` aç, yoksa 3001 portu çakışır.

### Örnek veri

`SEED_SAMPLE_DATA=true` iken seed iki örnek topluluk (`yazilim-bilisim`, `denizcilik`) ve ekranların her durumunu gösterecek içerik ekler: yaklaşan, dolu, son kayıt tarihi geçmiş, üyelere özel, çevrim içi, iptal edilmiş, geçmiş (yoklamalı) ve taslak etkinlik; herkese açık, üyelere özel ve yayından kaldırılmış duyuru; bildirimler. Kişiler uydurmadır. Şifreleri `SEED_SAMPLE_PASSWORD` ile sen belirlersin (ilk seed'de zorunlu, hepsinde aynı):

| E-posta | Ne denenir |
|---|---|
| `uye@toplulukca.localhost` | Üye (Yazılım), başvurusu bekliyor (Denizcilik); kayıtları ve bildirimleri var |
| `basvuran@toplulukca.localhost` | Yazılım'a başvurusu bekliyor |
| `reddedilen@toplulukca.localhost` | Başvurusu reddedilmiş |
| `etkinlik-yoneticisi@toplulukca.localhost` | Yazılım yöneticisi; yalnızca etkinlik ve duyuru izni var |
| `dogrulanmamis@toplulukca.localhost` | E-postası doğrulanmamış |
| `SEED_PLATFORM_ADMIN_EMAIL` | Platform yöneticisi; iki toplulukta da bütün izinler |

- Tarihler seed'in çalıştığı güne göredir ve sonradan kaymaz. Yaklaşan etkinlikler geçmişte kaldıysa yerel veritabanını sıfırla: `docker compose down -v` (**bütün yerel veriyi siler**), sonra yeniden başlatıp seed'i çalıştır.
- Tekrar çalıştırmak güvenlidir: içerik bir kez eklenir. Daha önce yalnızca iki topluluğu oluşturduysan kökteki `.env`'ye `SEED_SAMPLE_PASSWORD` satırını ekle, `docker compose up -d --build --wait` ile konteyneri yenile ve seed'i yeniden çalıştır; içerik onlara da eklenir.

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
| `npm run seed` | Platform yöneticisini ve örnek toplulukları oluşturur; tekrar çalıştırmak güvenlidir (var olanı değiştirmez) |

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
| Topluluk yönetimi (`/manage/:communitySlug/...`) | Controller'ın üstüne `@UseGuards(CommunityAdminGuard)` + `@CurrentCommunity() community: Community`. Her uç bir izin de bildirir: `@RequireCommunityPermission(CommunityPermission.Events)`, izinlerden biri yetiyorsa `@RequireAnyCommunityPermission(...)`, her yöneticiye açıksa `@AnyCommunityAdmin()`. Hiçbiri yoksa uç çalışmaz (500) |
| Platform yönetimi (`/platform/...`) | Controller'ın üstüne `@UseGuards(PlatformAdminGuard)` |
| İş kuralı hatası | `throw new AppException(ErrorCode.EventFull, 'Türkçe mesaj', HttpStatus.CONFLICT)` |
| Sayfalı liste | Sorgu DTO'su `PaginationQueryDto`'yu genişletir; yanıt `paginate(items, total, query)` |
| Slug | `slugify('Kordon Doğa')` → `kordon-doga`. Adresten gelen slug sorgudan önce `isSlug(value)` ile süzülür; biçime uymayan değer `404` döner |
| Şehir, kategori, renk doğrulaması | `src/modules/meta/meta.constants.ts` (`isCity`, `isCategoryKey`, `categoryLabel`) ve `communities/brand-colors.ts` |
| Topluluğun adını, şehrini ya da kategorisini yazmak | `searchText` alanını `buildCommunitySearchText(community)` ile yeniden üret (`communities/search-text.ts`); yoksa topluluk eski bilgisiyle aranır |
| Kullanıcı bu topluluğun üyesi mi, durumu ne | Modüle `imports: [MembershipsModule]`; `memberships.isApprovedMember(userId, communityId)`, `getViewerState(...)`, liste için `getViewerStates(...)` (plan 8.2) |
| Yönetici üyeliği oluşturmak (seed, "yönetici ata") | Üyeliği yazdığın transaction'da `grantAllPermissions(manager, membership.id)` çağır; yoksa yöneticinin hiç izni olmaz (plan 3.4) |
| Yönetici kadrosunu değiştirmek (atama, izin, ayrılma) | Transaction'a `lockAdminRoster(tx, communityId)` ile başla, kararı onun döndürdüğü listeye göre ver (`memberships/admin-roster.ts`); değişikliği yazdıktan sonra `notifyAdminPermissionsChanged` çağır. Kilit alınmazsa son yönetici kuralları aynı anda gelen isteklerle delinir |
| E-posta göndermek | Modüle `imports: [MailModule]`; `mail.send({ to, subject, template, data })` |
| Bildirim oluşturmak (üyelik kararı, etkinlik iptali, yönetici izni) | Modüle `imports: [NotificationsModule]`; kararı yazdığın transaction'da `notifications.notifyMembershipDecision(manager, { userId, communityId, approved })` (diğerleri plan 8.1). E-postayı zamanlanmış iş sonra gönderir |
| E-postaya site bağlantısı koymak | `src/config/app-links.ts` (`communityLink`, `eventLink`, ...) |
| Etkinlik kaydı (7.8) yazarken | Etkinlik satırını yönetimle **aynı kilitle** al: `lock: { mode: 'for_no_key_update' }`; kontenjan ve iptal kontrolü bu kilide dayanır. Kayıt kuralları ve kimin neyi göreceği `src/modules/events/event-visibility.ts` içinde (`isRegistrationOpen`, `registrationBlockedReason`, `visibleLocationText`, `visibleOnlineUrl`) |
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
- **İstek sınırı** (dakikada): giriş 10 ve kayıt 5 (IP + e-posta başına), şifremi unuttum ayrıca adres başına saatte 5; bu uçların toplamı IP başına 300 (yalnızca başarısız denemeler sayılır; kayıt, şifremi unuttum ve doğrulama e-postasını yeniden gönderme istekleri her zaman sayılır); diğer uçlar oturum varsa kullanıcı başına 120, yoksa IP başına 3000. Aşılınca `429 TOO_MANY_REQUESTS` ve `Retry-After` döner. Sayılar `RATE_LIMIT_*` değişkenleriyle değiştirilebilir. Sayaçlar bellekte tutulur; uygulama yeniden başlayınca sıfırlanır.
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
