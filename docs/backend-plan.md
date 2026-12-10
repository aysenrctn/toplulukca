# Toplulukça · Backend Planı (v1)

> **Durum:** Taslak, ekip içinde tartışılacak · **Son güncelleme:** 10 Aralık 2026
> **Sahipleri:** Ahmet, Sefa (backend)
> **Kaynaklar:** PRD v2.0 (20 Kasım 2026), Frontend Önerisi (Aralık 2026), repodaki `README.md` ve `CONTRIBUTING.md`
>
> Bu dosyada **Kesin** yazanlar ekipçe karar verilmiş şeylerdir. **Öneri** yazanlar bizim önerimizdir, değişebilir. **Açık** yazanlar henüz karar verilmemiş konulardır (bkz. bölüm 13).

## İçindekiler

1. Kapsam
2. Teknoloji
3. Roller ve yetki modeli
4. Klasör yapısı
5. Veri modeli
6. API genel kuralları
7. Modüller
8. Modüller arası sözleşmeler
9. İş bölümü
10. Aşamalar
11. Git akışı
12. Test ve "bitti" tanımı
13. Açık kararlar
14. Yanıtlardaki `viewer` bloğu

---

## 1. Kapsam

### 1.1 v1'de backend ne yapar

Toplulukların etkinlik ve duyurularını paylaştığı, kullanıcıların bunları gördüğü, başvurup kayıt olduğu, **yetkilendirmeli** bir platformun API'si.

- Hesap açma, giriş, şifre sıfırlama, profil (US-01)
- Topluluk ve etkinlik keşfi, giriş yapmadan (US-02)
- Topluluk açma, ilk yöneticiyi atama, sayfa bilgilerini düzenleme (US-03)
- Üyelik başvurusu ve yöneticinin kabul/ret kararı (US-04, US-05)
- Duyurular: herkese açık ya da yalnızca üyelere (US-06)
- Etkinlik oluşturma, güncelleme, iptal (US-07)
- Etkinliğe kayıt ve kayıt iptali, kapasite kontrolü (US-08)
- Katılım (yoklama) işaretleme (US-09)
- Bildirimler: platform içi **ve e-posta** (US-10)
- Etkinliği takvime ekleme (.ics dosyası)
- Topluluk bazlı yetki: bir kişi A'da yönetici, B'de üye olabilir (US-11)

### 1.2 v1'de olmayanlar (PRD 3.3)

Sohbet, yorum, puan ve sıralama, aidat ve ödeme, sertifika, ayrıntılı raporlama, sponsor yönetimi, gelişmiş moderasyon. Bunlar için **tablo, endpoint ya da "ileride lazım olur" alanı açmıyoruz.**

### 1.3 v2 fikirleri (şimdi yapılmayacak, sadece not)

| Fikir | Not |
|---|---|
| Puanlama / sıralama | v1'de katılım verisi (`attended`) zaten tutuluyor; puan ileride bunun üzerine hesaplanabilir. Şimdi ek alan gerekmez. |
| Yorum, sohbet | Ayrı modül olarak eklenir; v1 modüllerine dokunmaz. |
| Bekleme listesi | Kapasite dolunca sıraya girme. PRD §8'de açık karar. |
| Genişletilmiş keşif (US-12) | İlgi alanı ve tarih filtreleri; "sonraki iyileştirme". |
| Topluluk takvimine abone olma | Topluluğun tüm etkinliklerini takvim uygulamasından takip etme (ICS beslemesi). v1'de yalnızca tek etkinlik için .ics var. |
| Anlık (push) bildirim | v1'de yok; ihtiyaç olursa değerlendirilir. |
| CSV dışa aktarma, QR ile yoklama | Frontend önerisinde geçiyor (P1). |

### 1.4 Öncelik etiketleri

- **P0:** v1 için olmazsa olmaz.
- **P1:** v1 çekirdeğinden sonra. P0'lar bitmeden başlanmaz.

---

## 2. Teknoloji

Bu bölümdeki seçimlerin hepsi kesinleşti (10 Aralık 2026). İleride sorun çıkarsa ilgili satır güncellenir ve nedeni buraya not edilir.

| Konu | Seçim | Durum |
|---|---|---|
| Backend çatısı | NestJS + TypeScript | **Kesin** |
| Veritabanı | PostgreSQL (repoda `postgres:17-alpine`) | **Kesin** |
| API tipi | REST + JSON | **Kesin** |
| ORM | TypeORM (`@nestjs/typeorm`, `pg` sürücüsü) | **Kesin** (gerekçesi aşağıda) |
| Kimlik doğrulama | JWT, `httpOnly` cookie içinde | **Kesin** |
| Şifre saklama | argon2 ile hash | **Kesin** |
| Doğrulama | `class-validator` + `class-transformer`, global `ValidationPipe` | **Kesin** |
| API dokümanı | `@nestjs/swagger` (OpenAPI), `/api/docs` | **Kesin** |
| Test | Jest (birim) + Supertest (e2e) | **Kesin** |
| E-posta | SMTP üzerinden, `nodemailer` ile; geliştirmede Docker'da Mailpit (sahte posta kutusu) | **Kesin** |
| Zamanlanmış iş | `@nestjs/schedule` (bekleyen e-postaları gönderen iş) | **Kesin** |
| Güvenlik | `helmet`, CORS (yalnızca frontend adresi), `@nestjs/throttler` | **Kesin** |

### 2.1 Neden TypeORM

- NestJS'in **resmî entegrasyonu** var (`@nestjs/typeorm`); modül, repository ve transaction yapısı NestJS'in kendi düzenine oturuyor.
- 2026'da 1.0 sürümü çıktı ve kararlı. Prisma ise tam şu sırada büyük bir sürüm geçişinde (8. sürüm; komutları ve NestJS'e bağlanma şekli değişti), rehberlerin çoğu eski sürüme göre. Projeye geçiş ortasındaki bir araçla başlamak istemedik.
- Bu projede bize lazım olan üç şeyi doğrudan destekliyor: kısmi benzersiz indeks (`@Index(..., { unique: true, where: ... })`), satır kilitleme (`setLock('pessimistic_write')`) ve transaction.

### 2.2 TypeORM kullanım kuralları

- **`synchronize: false`.** Tablolar otomatik değiştirilmez; her şema değişikliği bir **migration** dosyasıyla yapılır ve commit'lenir.
- Entity dosyaları ilgili modülün içinde durur (`modules/events/entities/event.entity.ts`), migration'lar `src/database/migrations/` altında.
- Entity'ler controller'dan **doğrudan dönülmez**; yanıtlar response DTO'dan üretilir (bkz. bölüm 6).
- `typeorm` ve `@nestjs/typeorm` sürümleri birbiriyle ve NestJS sürümüyle uyumlu olmalı; kurulumda resmî NestJS dokümanındaki "Database" sayfası izlenir.
- TypeORM 1.0'dan önce yazılmış rehberlerde kaldırılmış API'ler (ör. `Connection`) görülebilir; bunun yerine `DataSource` ve `@InjectRepository()` ile enjekte edilen repository kullanılır.

---

## 3. Roller ve yetki modeli

Projenin en kritik kısmı burası. PRD §6: *"Yetki kontrolleri yalnızca ekranda değil, işlemin kendisinde uygulanır."*

### 3.1 Roller

| Rol | Nasıl temsil edilir | Ne yapar |
|---|---|---|
| Ziyaretçi | Oturum yok | Herkese açık topluluk, etkinlik ve duyuruları okur |
| Kullanıcı | `users` kaydı, geçerli oturum | Başvurur, kayıt olur, profilini yönetir |
| Üye | `memberships`: `status = APPROVED`, `role = MEMBER` | Üyelere özel içeriği görür |
| Topluluk yöneticisi | `memberships`: `status = APPROVED`, `role = ADMIN` | **Yalnızca o topluluğu** yönetir |
| Platform yöneticisi | `users.is_platform_admin = true` | Topluluk açar, yönetici atar |

Yöneticilik kullanıcının hesabına değil, **topluluk üyeliğine** bağlıdır. Platform yöneticisi olmak, toplulukların özel verisine erişim hakkı vermez; o iş topluluk yöneticisinindir (PRD §2).

### 3.2 Guard'lar

| Guard | Ne kontrol eder | Nerede kullanılır |
|---|---|---|
| `JwtAuthGuard` | Geçerli oturum var mı | Giriş gerektiren her endpoint |
| `OptionalJwtAuthGuard` | Oturum varsa kullanıcıyı ekler, yoksa hata vermez | Herkese açık ama kişiye göre değişen yanıtlar (bkz. 14) |
| `CommunityAdminGuard` | URL'deki `:communitySlug` topluluğunda `ADMIN` mi | `/manage/:communitySlug/...` altındaki **her şey** |
| `PlatformAdminGuard` | `is_platform_admin` mi | `/platform/...` altındaki her şey |

Üyelik kontrolü (ör. "yalnızca üyeler kayıt olabilir") guard ile değil, ilgili servisin içinde yapılır; çünkü kural kaynağa (etkinliğe, duyuruya) göre değişir.

### 3.3 Üç altın kural

1. **Yönetim endpoint'lerinin hepsi `/manage/:communitySlug/` altında durur** ve `CommunityAdminGuard` controller seviyesinde uygulanır. Tek tek endpoint'e eklemek unutulur.
2. **Alt kaynak her zaman topluluğuyla birlikte sorgulanır.** `/manage/a-toplulugu/events/42` isteğinde etkinlik `id = 42 AND community_id = (a-toplulugu)` diye aranır. Sadece `id` ile aranırsa A'nın yöneticisi B'nin etkinliğini değiştirebilir. Bulunamazsa `404` dönülür.
3. **Kullanıcı kimliği asla istek gövdesinden alınmaz.** "Kim başvuruyor, kim kayıt oluyor" bilgisi her zaman oturumdaki kullanıcıdan (`@CurrentUser()`) gelir.

---

## 4. Klasör yapısı

Backend kodu repo kökündeki **`backend/`** klasöründe durur (**Kesin**). Frontend klasörünün adını frontend ekibi belirler.

```
toplulukca/
├─ backend/                     # NestJS (bu dosyanın konusu)
│  ├─ src/
│  │  ├─ main.ts
│  │  ├─ app.module.ts
│  │  ├─ config/                # ortam değişkenleri, doğrulama
│  │  ├─ database/              # TypeORM bağlantısı, data-source, migrations/
│  │  ├─ common/                # guard, decorator, filter, pipe, dto
│  │  └─ modules/
│  │     ├─ auth/
│  │     ├─ users/
│  │     ├─ communities/
│  │     ├─ memberships/
│  │     ├─ announcements/
│  │     ├─ events/
│  │     ├─ registrations/
│  │     ├─ notifications/
│  │     ├─ mail/
│  │     ├─ platform/
│  │     ├─ meta/
│  │     └─ health/
│  ├─ test/                     # e2e testler
│  ├─ package.json
│  └─ Dockerfile
├─ (frontend klasörü)           # frontend ekibinin alanı
├─ docs/
│  └─ backend-plan.md           # bu dosya
├─ docker-compose.yml           # db (var) + backend servisi (eklenecek)
└─ ...
```

Her modülün içi aynı düzende olur:

```
modules/events/
├─ events.module.ts
├─ events.controller.ts          # herkese açık endpoint'ler
├─ events.manage.controller.ts   # /manage/:communitySlug/events
├─ events.service.ts
├─ entities/                    # event.entity.ts
├─ dto/
└─ events.service.spec.ts
```

`CONTRIBUTING.md` gereği kod, değişken ve dosya adları **İngilizce**; kullanıcıya dönen mesajlar **Türkçe**.

---

## 5. Veri modeli

Tüm tablolarda: `id` (UUID), `created_at`, `updated_at`. Tarihler `timestamptz` olarak **UTC** saklanır; API tarihleri UTC olarak döner, saat dilimi dönüşümü yapmaz.

### 5.1 `users`

| Alan | Tip | Not |
|---|---|---|
| email | text, benzersiz | Küçük harfe çevrilip saklanır |
| password_hash | text | Düz şifre asla saklanmaz, loglanmaz |
| full_name | text | |
| phone | text, boş olabilir | "Temel iletişim bilgisi" (US-01); zorunlu olup olmayacağı açık |
| city | text, boş olabilir | Keşifte varsayılan şehir için |
| is_platform_admin | boolean, varsayılan `false` | İlk platform yöneticisi seed ile oluşturulur |
| email_notifications_enabled | boolean, varsayılan `true` | Kapalıysa bildirim e-postası gitmez; platform içi bildirim yine oluşur |

### 5.2 `password_reset_tokens`

| Alan | Tip | Not |
|---|---|---|
| user_id | FK → users | |
| token_hash | text | Token'ın kendisi değil, hash'i saklanır |
| expires_at | timestamptz | 1 saat |
| used_at | timestamptz, boş olabilir | Tek kullanımlık |

### 5.3 `communities`

| Alan | Tip | Not |
|---|---|---|
| slug | text, benzersiz | Adreste kullanılır (`/t/kordon-doga`); Türkçe karaktersiz |
| name | text | |
| short_description | text | Listelerde görünen tek cümlelik tanıtım |
| description | text | |
| city | text | 81 il listesinden |
| category | text | Sabit ilgi alanı listesinden |
| cover_image_url | text, boş olabilir | Görsel yükleme yöntemi açık (bkz. 13) |
| brand_color | text, boş olabilir | Topluluğun rengi (hex kodu) |
| audience, join_condition, meeting_frequency | text, boş olabilir | Topluluğun "Kimler için / Katılım koşulu / Sıklık" bilgileri |
| is_active | boolean | Pasif topluluk keşifte görünmez |

### 5.4 `memberships` (başvuru ve üyelik tek tabloda)

| Alan | Tip | Not |
|---|---|---|
| community_id | FK → communities | |
| user_id | FK → users | |
| status | enum | `PENDING`, `APPROVED`, `REJECTED`, `LEFT` |
| role | enum | `MEMBER`, `ADMIN` |
| application_note | text, boş olabilir | Başvuruda istenecek bilgi açık (PRD §8) |
| decided_at | timestamptz, boş olabilir | |
| decided_by | FK → users, boş olabilir | Kararı veren yönetici |

"Başvuru yok" durumu = kullanıcının o toplulukta `PENDING` ya da `APPROVED` satırı olmaması. Reddedilen kullanıcı tekrar başvurursa **yeni satır** açılır; eski satır geçmiş olarak kalır.

### 5.5 `announcements`

| Alan | Tip | Not |
|---|---|---|
| community_id | FK | |
| author_id | FK → users | |
| title, content | text | |
| visibility | enum | `PUBLIC`, `MEMBERS_ONLY` |
| status | enum | `PUBLISHED`, `UNPUBLISHED` |
| published_at | timestamptz | |

### 5.6 `events`

| Alan | Tip | Not |
|---|---|---|
| community_id | FK | |
| slug | text, benzersiz | Başlıktan üretilir + kısa rastgele ek |
| title, description | text | |
| starts_at, ends_at | timestamptz | `ends_at > starts_at` |
| location_type | enum | `IN_PERSON`, `ONLINE` |
| location_text | text, boş olabilir | Yüz yüze ise zorunlu |
| online_url | text, boş olabilir | Çevrim içi ise zorunlu; **yalnızca kayıtlı kullanıcıya** dönülür |
| capacity | integer, boş olabilir | Boş = sınırsız; doluysa `> 0` |
| registration_rule | enum | `OPEN` (her kullanıcı), `MEMBERS_ONLY` |
| registration_deadline | timestamptz, boş olabilir | |
| status | enum | `DRAFT`, `PUBLISHED`, `CANCELLED` |
| cancelled_at, cancel_reason | boş olabilir | |

"Yaklaşan / geçmiş" ayrımı ayrı bir alan değil, `starts_at` ile şimdiki zamanın karşılaştırmasıdır.

### 5.7 `event_registrations`

| Alan | Tip | Not |
|---|---|---|
| event_id | FK | |
| user_id | FK | |
| status | enum | `REGISTERED`, `CANCELLED` |
| cancelled_at | timestamptz, boş olabilir | |
| attended | boolean, boş olabilir | Boş = işaretlenmedi |
| attendance_marked_by, attendance_marked_at | boş olabilir | |

### 5.8 `notifications`

| Alan | Tip | Not |
|---|---|---|
| user_id | FK | Bildirimin sahibi |
| type | enum | `MEMBERSHIP_APPROVED`, `MEMBERSHIP_REJECTED`, `EVENT_CANCELLED`, `EVENT_UPDATED` |
| community_id | FK | Tıklanınca gidilecek topluluk |
| event_id | FK, boş olabilir | Tıklanınca gidilecek etkinlik |
| read_at | timestamptz, boş olabilir | |
| email_status | enum | `PENDING`, `SENT`, `FAILED`, `SKIPPED` |
| email_attempts | integer, varsayılan 0 | En fazla 3 deneme |

Bildirim metni saklanmaz; `type` + ilişkili kayıtlardan üretilir. Böylece bildirimde başka kullanıcıya ait bilgi yer alamaz (US-10).

### 5.9 Veritabanında garanti edilen kurallar

İş kuralları yalnızca kodda değil, veritabanında da korunur. Böylece aynı anda gelen iki istek kuralı bozamaz.

| Kural (PRD) | Veritabanı garantisi |
|---|---|
| Aynı topluluğa bekleyen ikinci başvuru açılamaz (US-04) | `memberships (community_id, user_id)` üzerinde **kısmi benzersiz indeks**: `WHERE status IN ('PENDING','APPROVED')` |
| Kullanıcı etkinlikte tek aktif kayıt oluşturabilir (US-08) | `event_registrations (event_id, user_id)` üzerinde kısmi benzersiz indeks: `WHERE status = 'REGISTERED'` |
| Kapasite doluysa kayıt alınmaz (US-08) | Kayıt bir **transaction** içinde yapılır: önce etkinlik satırı kilitlenir (`SELECT ... FOR UPDATE`), sonra aktif kayıtlar sayılır, yer varsa eklenir |
| Karar tekrar işlenemez (US-05) | Koşullu güncelleme: `UPDATE ... WHERE id = ? AND status = 'PENDING'`; etkilenen satır 0 ise `409` |
| Topluluk kimliği karışmaz (US-03) | `communities.slug` benzersiz |
| E-posta tekildir | `users.email` benzersiz (küçük harf) |

> TypeORM'de kısmi indeks entity üzerinde `@Index([...], { unique: true, where: "..." })` ile tanımlanır ve migration'a yansır. Satır kilidi için sorguda `setLock('pessimistic_write')` kullanılır.

---

## 6. API genel kuralları

- **Ön ek:** `/api/v1`. Sürüm numarası baştan konur; ileride eski istemciler kırılmaz.
- **Biçim:** JSON, alan adları `camelCase`.
- **Sayfalama:** `?page=1&limit=20` → `{ "items": [...], "meta": { "page": 1, "limit": 20, "total": 57 } }`. `limit` en fazla 50.
- **Doğrulama:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`). DTO'da tanımlı olmayan alan kabul edilmez.
- **Hata biçimi (tek tip):**

```json
{
  "statusCode": 409,
  "code": "MEMBERSHIP_ALREADY_PENDING",
  "message": "Bu topluluğa zaten bekleyen bir başvurunuz var."
}
```

`code` İngilizce ve sabittir (hata türünü ayırt etmek için), `message` Türkçedir (kullanıcıya gösterilebilir). Doğrulama hatalarında ek olarak `details: [{ field, message }]` döner.

- **Durum kodları:** `400` doğrulama, `401` oturum yok, `403` yetki yok, `404` bulunamadı, `409` iş kuralı çakışması, `429` çok fazla istek.
- **Yetkisiz kaynakta `404`:** Başka topluluğun kaynağına erişmeye çalışan yöneticiye `403` değil `404` dönülür; kaynağın var olduğu bile sızmaz.
- **Hassas alanlar:** `passwordHash`, başka kullanıcının `email` ve `phone` bilgisi hiçbir herkese açık yanıtta yer almaz. Yanıtlar entity'den değil, **açıkça yazılmış response DTO**'lardan üretilir.

---

## 7. Modüller

Her modülde: sorumluluk, endpoint'ler, iş kuralları, hata kodları. Endpoint'lerin başında `/api/v1` vardır.

### 7.1 `common` (ortak altyapı) · P0

Modül değil, herkesin kullandığı parçalar.

- Guard'lar: `JwtAuthGuard`, `OptionalJwtAuthGuard`, `CommunityAdminGuard`, `PlatformAdminGuard`
- Decorator'lar: `@CurrentUser()`, `@CurrentCommunity()` (guard'ın bulduğu topluluğu verir, ikinci sorgu gerekmez)
- `HttpExceptionFilter`: bölüm 6'daki tek tip hata biçimi
- `AppException(code, message, status)`: iş kuralı hataları için
- `PaginationQueryDto`, `paginate()` yardımcı fonksiyonu
- `slugify()`: Türkçe karakterleri çevirir (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c)

### 7.2 `auth` · P0 · US-01

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| POST | `/auth/register` | Herkes | Hesap açar, oturum başlatır |
| POST | `/auth/login` | Herkes | Oturum başlatır |
| POST | `/auth/logout` | Kullanıcı | Cookie'yi siler |
| GET | `/auth/me` | Kullanıcı | Oturumdaki kullanıcı |
| POST | `/auth/forgot-password` | Herkes | Sıfırlama bağlantısı üretir |
| POST | `/auth/reset-password` | Herkes | Token + yeni şifre |

Kurallar:
- Şifre en az 8 karakter. E-posta küçük harfe çevrilir.
- Yanlış girişte "e-posta ya da şifre hatalı" denir; hangisinin yanlış olduğu söylenmez.
- `forgot-password` e-posta kayıtlı olsun olmasın **aynı yanıtı** döner.
- Sıfırlama token'ı tek kullanımlık, 1 saat geçerli; kullanılınca kullanıcının eski oturumları geçersiz olur.
- `register`, `login`, `forgot-password` için istek sınırı (throttle).
- Sıfırlama e-postası `MailService` ile gönderilir (bkz. 7.13).

Hata kodları: `EMAIL_ALREADY_REGISTERED`, `INVALID_CREDENTIALS`, `RESET_TOKEN_INVALID`.

### 7.3 `users` · P0 · US-01

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| GET | `/me` | Kullanıcı | Kendi profili |
| PATCH | `/me` | Kullanıcı | Ad, telefon, şehir, e-posta bildirim tercihi |
| PATCH | `/me/password` | Kullanıcı | Mevcut şifreyle şifre değiştirme |
| DELETE | `/me` | Kullanıcı | **P1.** Hesabı silme/anonimleştirme (PRD §6 gizlilik) |

Kural: Başka kullanıcının profilini düzenleyen ya da e-postasını gösteren endpoint **yoktur**.

### 7.4 `communities` · P0 · US-02, US-03

Herkese açık:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/communities?q=&city=&category=&page=` | Keşif listesi; yalnızca `is_active` olanlar |
| GET | `/communities/:slug` | Topluluk sayfası + `viewer` bloğu (bkz. 14) |

Yönetim (`CommunityAdminGuard`):

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/overview` | Panel özeti: bekleyen başvuru sayısı, en eski başvurunun tarihi, üye sayısı, yaklaşan etkinlikler |
| PATCH | `/manage/:communitySlug/community` | Sayfa bilgilerini günceller |
| GET | `/me/managed-communities` | Kullanıcının yönettiği topluluklar (panel topluluk seçicisi) |

Kurallar:
- Arama ad, şehir ve ilgi alanına göre yapılır (US-02).
- Türkçe arama: `İ/I/ı/i` harfleri standart küçük harfe çevirmede sorun çıkarır. Arama metni `slugify` benzeri normalize edilip ayrı bir sütunda tutulabilir.
- `slug` ve `name` yönetici tarafından değiştirilemez; yalnızca platform yöneticisi değiştirir.
- Yanıtta üye **sayısı** döner, üye listesi dönmez.

### 7.5 `memberships` · P0 · US-04, US-05, US-11

Kullanıcı:

| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/communities/:slug/applications` | Başvuru yapar (`PENDING`) |
| DELETE | `/communities/:slug/applications/mine` | Bekleyen başvurusunu geri çeker |
| DELETE | `/communities/:slug/membership` | Topluluktan ayrılır (`LEFT`) |
| GET | `/me/memberships` | Tüm topluluklardaki durumları (Hesabım) |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/applications?status=PENDING` | Başvuru listesi; başvuru tarihi ve kullanıcı adıyla |
| POST | `/manage/:communitySlug/applications/:id/approve` | Kabul |
| POST | `/manage/:communitySlug/applications/:id/reject` | Ret |
| GET | `/manage/:communitySlug/members` | Üye listesi |
| DELETE | `/manage/:communitySlug/members/:id` | **P1.** Üyeyi çıkarma |

Kurallar:
- Başvuru için giriş gerekir. Zaten `PENDING` ya da `APPROVED` kaydı varsa `409`.
- Karar yalnızca `PENDING` başvuruya verilir; ikinci kez işlenemez (koşullu güncelleme).
- Karar verildiğinde **aynı transaction içinde** bildirim oluşturulur.
- Topluluğun **son yöneticisi** ayrılamaz.
- Yöneticiye başvuranın adı ve başvuru notu gösterilir. E-posta/telefon gösterilip gösterilmeyeceği açık.

Hata kodları: `MEMBERSHIP_ALREADY_PENDING`, `MEMBERSHIP_ALREADY_MEMBER`, `APPLICATION_ALREADY_DECIDED`, `LAST_ADMIN_CANNOT_LEAVE`.

### 7.6 `announcements` · P0 · US-06

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| GET | `/communities/:slug/announcements` | Herkes | Ziyaretçi: yalnızca `PUBLIC`. Üye: hepsi. |
| GET | `/manage/:communitySlug/announcements` | Yönetici | Yayından kaldırılanlar dahil |
| POST | `/manage/:communitySlug/announcements` | Yönetici | Yayımlar |
| PATCH | `/manage/:communitySlug/announcements/:id` | Yönetici | Günceller |
| POST | `/manage/:communitySlug/announcements/:id/unpublish` | Yönetici | Yayından kaldırır |
| POST | `/manage/:communitySlug/announcements/:id/publish` | Yönetici | Yeniden yayımlar |

Kurallar:
- `UNPUBLISHED` duyuru ziyaretçi ve üye görünümünde **hiç dönmez**.
- `MEMBERS_ONLY` duyurunun başlığı ve içeriği ziyaretçiye **dönmez**. Yanıtta yalnızca üyelere özel duyuru sayısı (`membersOnlyCount`) yer alabilir.

### 7.7 `events` · P0 · US-02, US-07

Herkese açık:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/events?q=&city=&page=` | Yaklaşan, yayımlanmış etkinlikler (keşif) |
| GET | `/events/:slug` | Etkinlik sayfası + `viewer` bloğu |
| GET | `/events/:slug/calendar.ics` | Etkinliği takvime eklemek için .ics dosyası |
| GET | `/communities/:slug/events?when=upcoming\|past` | Topluluğun etkinlikleri; iptal edilenler dahil |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/events` | Taslaklar dahil |
| POST | `/manage/:communitySlug/events` | Oluşturur (`DRAFT` ya da `PUBLISHED`) |
| PATCH | `/manage/:communitySlug/events/:id` | Günceller |
| POST | `/manage/:communitySlug/events/:id/publish` | Taslağı yayımlar |
| POST | `/manage/:communitySlug/events/:id/cancel` | İptal eder |

Kurallar:
- `DRAFT` etkinlik yalnızca yönetim endpoint'lerinde görünür.
- İptal edilen etkinlik **silinmez**; listelerde `CANCELLED` durumuyla kalır (US-07). Etkinlik silme endpoint'i yoktur (taslak hariç, P1).
- İptal edilince kayıtlı herkese `EVENT_CANCELLED` bildirimi oluşturulur.
- Yayımlanmış etkinlikte **tarih, saat ya da yer** değişirse kayıtlı herkese `EVENT_UPDATED` bildirimi oluşturulur. Başlık ya da açıklama değişikliği bildirim üretmez.
- Kapasite, mevcut kayıt sayısının altına düşürülemez.
- Geçmiş ya da iptal edilmiş etkinlik güncellenemez.
- `onlineUrl` yalnızca kayıtlı kullanıcıya ve yöneticiye döner.

Takvime ekleme (.ics) kuralları:
- Yalnızca `PUBLISHED` ve `CANCELLED` etkinlikler için döner; `DRAFT` için `404`.
- Yanıt `Content-Type: text/calendar; charset=utf-8` ve `Content-Disposition: attachment; filename="<slug>.ics"` başlıklarıyla döner.
- Dosyada tek bir `VEVENT` bulunur: `UID` (etkinlik kimliğinden üretilir, hiç değişmez), `DTSTAMP`, `DTSTART` ve `DTEND` (**UTC**, `Z` ile), `SUMMARY`, `DESCRIPTION`, `LOCATION`, `URL` (etkinlik sayfası). İptal edilmiş etkinlikte `STATUS:CANCELLED`.
- **`onlineUrl` dosyaya yazılmaz.** Dosya herkese açık olduğu için çevrim içi etkinlikte konum olarak "Çevrim içi" ve etkinlik sayfasının adresi yer alır; bağlantıyı kayıtlı kullanıcı sayfadan görür.
- Metin alanları iCalendar kurallarına göre kaçışlanır (virgül, noktalı virgül, satır sonu), satırlar `CRLF` ile biter ve uzun satırlar katlanır. Bunu elle yazmak yerine küçük bir yardımcı fonksiyonda toplayın ya da hazır bir kütüphane kullanın; Türkçe karakterler bozulmamalı.
- "Google Takvim'e ekle" bağlantısı backend gerektirmez; API'de bunun için ayrı bir endpoint yoktur.

Hata kodları: `EVENT_NOT_EDITABLE`, `CAPACITY_BELOW_REGISTRATIONS`.

### 7.8 `registrations` (kayıt ve katılım) · P0 · US-08, US-09

Kullanıcı:

| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/events/:slug/registrations` | Kayıt olur |
| DELETE | `/events/:slug/registrations/mine` | Kaydını iptal eder |
| GET | `/me/registrations?when=upcoming\|past` | Kayıtları (Hesabım); etkinliğin güncel durumu dahil |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/events/:id/registrations` | Kayıt listesi + sayılar (kayıtlı, katıldı, işaretlenmedi) |
| PATCH | `/manage/:communitySlug/events/:id/registrations/:regId/attendance` | `{ "attended": true \| false \| null }` |
| GET | `/manage/:communitySlug/events/:id/registrations.csv` | **P1.** CSV indirme |

Kayıt olurken sırayla kontrol edilenler (hepsi tek transaction içinde):

1. Etkinlik `PUBLISHED` mi? → değilse `EVENT_NOT_OPEN`
2. Etkinlik başlamış mı, son kayıt tarihi geçmiş mi? → `REGISTRATION_CLOSED`
3. `MEMBERS_ONLY` ise kullanıcı o topluluğun onaylı üyesi mi? → `MEMBERS_ONLY_EVENT`
4. Zaten aktif kaydı var mı? → `ALREADY_REGISTERED`
5. Kapasite dolu mu? (etkinlik satırı kilitlenerek sayılır) → `EVENT_FULL`

Diğer kurallar:
- İptal edip tekrar kayıt olan kullanıcı için yeni satır açılır.
- Kayıt listesi **yalnızca o topluluğun yöneticilerine** açıktır (US-09). Herkese açık yanıtta yalnızca `registeredCount` döner.
- Katılım, etkinlik sırasında ya da sonrasında işaretlenir ve düzeltilebilir. İptal edilmiş kayıtta katılım işaretlenemez.
- Etkinlik iptal edilince kayıt satırlarına dokunulmaz; `/me/registrations` yanıtı etkinliğin `CANCELLED` durumunu da taşır, böylece durum belirsiz kalmaz (US-08).

### 7.9 `notifications` (platform içi + e-posta) · P0 · US-10

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/me/notifications?page=` | En yeni önce |
| GET | `/me/notifications/unread-count` | Zil ikonundaki sayı |
| POST | `/me/notifications/:id/read` | Okundu işaretler |
| POST | `/me/notifications/read-all` | Hepsini okundu işaretler |

Kurallar:
- Kullanıcı yalnızca **kendi** bildirimlerini görür ve işaretler.
- Yanıtta topluluğun ve (varsa) etkinliğin `slug`'ı döner (bildirimin ilgili olduğu yer bilinsin diye).
- Bildirimi başka modüller oluşturur (bkz. bölüm 8).

E-posta gönderimi:
- Her bildirim iki kanaldan gider: platform içi kayıt **ve** e-posta. Dört tür için de geçerlidir: üyelik kabul, üyelik ret, etkinlik iptali, etkinlikte tarih/yer değişikliği.
- **E-posta isteğin içinde gönderilmez.** Bildirim satırı `email_status = PENDING` olarak yazılır; arka planda çalışan zamanlanmış iş (dakikada bir) bekleyenleri alır, gönderir ve `SENT` yapar. Böylece e-posta sunucusu yavaş ya da kapalıyken yöneticinin "onayla" isteği beklemez ve hata vermez.
- Gönderim başarısız olursa `email_attempts` artar; 3 denemeden sonra `FAILED` olur ve loglanır. Platform içi bildirim bundan etkilenmez.
- Kullanıcı `email_notifications_enabled = false` yaptıysa satır `SKIPPED` olarak yazılır.
- Aynı bildirim için e-posta **bir kez** gider: iş, satırı gönderimden önce kilitleyerek alır (aynı anda iki kopya çalışsa bile çift gönderim olmaz).
- E-posta metni Türkçedir ve bildirimle aynı kuralı izler: başka kullanıcıya ait bilgi içermez. İçinde ilgili topluluk ya da etkinlik sayfasına bağlantı ve bildirim tercihlerine giden bir bağlantı bulunur.
- 100 kişilik bir etkinlik iptalinde 100 satır oluşur; iş bunları küçük gruplar hâlinde gönderir.

### 7.10 `platform` · P0 · US-03

Hepsi `PlatformAdminGuard` ile korunur.

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/platform/communities` | Tüm topluluklar (pasifler dahil) |
| POST | `/platform/communities` | Topluluk açar + ilk yöneticiyi atar |
| PATCH | `/platform/communities/:id` | Ad, slug, aktif/pasif |
| POST | `/platform/communities/:id/admins` | E-postayla yönetici ekler |
| DELETE | `/platform/communities/:id/admins/:userId` | Yöneticiliği alır (üye olarak kalır) |

Kurallar:
- Topluluk açma ve ilk yöneticinin `memberships` kaydı (`APPROVED`, `ADMIN`) **tek transaction** içinde oluşturulur. Yöneticisiz topluluk oluşamaz.
- İlk yönetici, kayıtlı bir kullanıcının e-postasıyla seçilir. Kullanıcı yoksa `USER_NOT_FOUND`.
- Topluluğun son yöneticisinin yetkisi alınamaz.
- İlk platform yöneticisi seed komutuyla, ortam değişkenindeki e-postadan oluşturulur.

### 7.11 `meta` · P0

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/meta` | Şehir listesi (81 il) ve ilgi alanı listesi |

Listeler backend kodunda sabit tutulur ve yalnızca bu endpoint üzerinden sunulur.

### 7.12 `health` · P0

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/health` | Uygulama ve veritabanı ayakta mı (Docker ve CI için) |

### 7.13 `mail` · P0

Endpoint'i olmayan, başka modüllerin kullandığı servis.

```ts
MailService.send({ to, subject, template, data }): Promise<void>
```

- Kullananlar: `auth` (şifre sıfırlama, anında gönderilir) ve `notifications` (zamanlanmış iş üzerinden).
- Gönderim SMTP ile yapılır; sağlayıcı ortam değişkenleriyle değişir, koda gömülmez: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_URL` (e-postalardaki bağlantılar için).
- **Geliştirmede** `docker-compose.yml`'a Mailpit servisi eklenir (sahte posta kutusu): gönderilen e-postalar gerçek adrese gitmez, tarayıcıdan görüntülenir.
- **Testlerde** gerçek gönderim yapılmaz; `MailService` sahte sürümle değiştirilir ve "şu adrese şu şablon gönderildi" diye kontrol edilir.
- Şablonlar (Türkçe): `password-reset`, `membership-approved`, `membership-rejected`, `event-cancelled`, `event-updated`. Düz metin + sade HTML.
- SMTP parolası gibi gizli bilgiler yalnızca `.env`'de durur; `.env.example`'a yalnızca anahtar adları eklenir.

### 7.14 `uploads` · P1

Topluluk kapağı ve etkinlik görseli yükleme. Yöntem açık (bkz. 13). v1'in ilk hâlinde görsel alanları boş bırakılabilir.

---

## 8. Modüller arası sözleşmeler

İki kişinin birbirini beklemeden çalışabilmesi için, başka modülden çağrılan fonksiyonların imzası baştan sabitlenir.

### 8.1 `NotificationsService` (sahibi: Sefa, çağıran: Ahmet ve Sefa)

```ts
notifyMembershipDecision(tx, { userId, communityId, approved: boolean }): Promise<void>
notifyEventCancelled(tx, { eventId }): Promise<void>   // kayıtlı herkese
notifyEventUpdated(tx, { eventId }): Promise<void>     // kayıtlı herkese
```

`tx` çağıranın transaction'ına ait `EntityManager`'dır; bildirim, kararla birlikte ya hep ya hiç yazılır. Sefa bu servisi bitirene kadar Ahmet aynı imzayla boş bir sürüm (stub) kullanır.

### 8.2 `MembershipsService` (sahibi: Ahmet, çağıran: Sefa)

```ts
isApprovedMember(userId, communityId): Promise<boolean>
getViewerState(userId | null, communityId): Promise<{ membershipStatus, role }>
```

Sefa bunları `MEMBERS_ONLY` etkinlik kaydında ve üyelere özel duyuru filtresinde kullanır.

### 8.3 `MailService` (sahibi: Sefa, çağıran: Ahmet ve Sefa)

İmzası 7.13'te. Ahmet şifre sıfırlamada kullanır; Sefa bitirene kadar bağlantıyı konsola yazan boş bir sürümle çalışır.

### 8.4 Ortak kullanılan guard ve decorator'lar (sahibi: Ahmet)

`JwtAuthGuard`, `OptionalJwtAuthGuard`, `CommunityAdminGuard`, `@CurrentUser()`, `@CurrentCommunity()`. Bunlar Aşama 1'in **ilk işi**dir, çünkü Sefa'nın yönetim endpoint'leri bunlara bağlı.

---

## 9. İş bölümü (Öneri)

Bölüm, PRD'deki akışlara göre yapıldı: Ahmet **Akış A** (keşif ve üyelik) ile yetki çekirdeğini, Sefa **Akış B** (etkinlik ve katılım) ile bildirim ve e-postayı alır.

| Modül | Sahibi | Gözden geçiren |
|---|---|---|
| Proje iskeleti, `config`, `database` (entity'ler, ilk migration) | Ahmet | Sefa |
| `common` (guard, decorator, filter) | Ahmet | Sefa |
| `auth` | Ahmet | Sefa |
| `users` | Ahmet | Sefa |
| `communities` | Ahmet | Sefa |
| `memberships` | Ahmet | Sefa |
| `platform` | Ahmet | Sefa |
| Docker `backend` servisi, seed verisi, Swagger, `health`, `meta` | Sefa | Ahmet |
| `events` (takvime ekleme .ics dahil) | Sefa | Ahmet |
| `registrations` | Sefa | Ahmet |
| `announcements` | Sefa | Ahmet |
| `notifications` (platform içi + e-posta işi) | Sefa | Ahmet |
| `mail` | Sefa | Ahmet |
| e2e yetki testleri | Birlikte | — |

Notlar:
- **Veri şeması ortaktır.** Entity'ler ilk hâliyle Aşama 0'da birlikte gözden geçirilir. Sonradan şema değişikliği gereken kişi bunu yeni bir migration içeren küçük, ayrı bir PR ile yapar ve diğerine haber verir.
- Her PR'ı diğer backend geliştirici inceler; ardından proje yürütücüleri `main`'e alır. Dal ve issue listesi bölüm 11.3'te.
- Kendi P0 işleri biten kişi P1 listesinden iş alır.

---

## 10. Aşamalar

Aşamalar bir **sırayı** gösterir, takvim değildir. Bir aşamanın "bitti sayılır" koşulu sağlanmadan sonrakine geçilmez. Her madde bir daldır (bkz. 11.3).

### Aşama 0 · Temel

- [ ] `docs/backend-plani` — Ahmet: bu planın `docs/backend-plan.md` olarak eklenmesi
- [ ] `chore/backend-iskeleti` — Ahmet: `backend/` altında NestJS, `config`, TypeORM bağlantısı, tüm entity'ler ve ilk migration (bölüm 5'teki tablolar ve indeksler)
- [ ] Entity'lerin birlikte gözden geçirilmesi (iskelet PR'ının incelemesinde)
- [ ] `chore/backend-altyapi` — Sefa: `docker-compose.yml`'a `backend` ve Mailpit servisleri, `.env.example`, `health`, Swagger, seed komutu (platform yöneticisi + 2 örnek topluluk), `meta`

**Bitti sayılır:** `docker compose up` ile API ayağa kalkıyor, `/api/v1/health` yanıt veriyor.

### Aşama 1 · Kimlik, yetki ve bildirim altyapısı

- [ ] `feature/us-01-hesap-ve-yetki` — Ahmet: `common` (guard'lar, decorator'lar, hata filtresi), `auth`, `users`. **Önce guard'lar yazılır**; Sefa'nın yönetim endpoint'leri bunlara bağlı.
- [ ] `feature/mail-servisi` — Sefa: `mail` modülü ve şablon altyapısı (**ilk iş**; şifre sıfırlama buna bağlı)
- [ ] `feature/us-10-bildirimler` — Sefa: `notifications` servisi, `/me/notifications`, bekleyen e-postaları gönderen zamanlanmış iş, e-posta şablonları

**Bitti sayılır:** Kullanıcı hesap açıp giriş yapabiliyor; şifre sıfırlama e-postası geliştirme posta kutusuna düşüyor; korumalı endpoint oturumsuz `401` dönüyor.

### Aşama 2 · Çekirdek akışlar

- [ ] `feature/us-03-topluluklar` — Ahmet: `platform` (topluluk açma, yönetici atama) ve `communities` (keşif, topluluk sayfası, sayfa yönetimi, panel özeti)
- [ ] `feature/us-04-uyelik` — Ahmet: `memberships` (başvuru, kabul/ret, üyeler, `/me/memberships`)
- [ ] `feature/us-07-etkinlikler` — Sefa: `events` (keşif, etkinlik sayfası, oluşturma, güncelleme, yayımlama, iptal, `calendar.ics`)
- [ ] `feature/us-08-kayit-ve-katilim` — Sefa: `registrations` (kayıt, iptal, kapasite, kayıt listesi, katılım işaretleme)

**Bitti sayılır:** PRD'deki Akış A ve Akış B uçtan uca API üzerinden tamamlanabiliyor.

### Aşama 3 · Duyuru ve bağlama

- [ ] `feature/us-06-duyurular` — Sefa: `announcements`
- [ ] Bildirim çağrılarındaki boş sürümlerin (stub) gerçek servisle değiştirilmesi — birlikte
- [ ] `viewer` bloklarının frontend ile kontrolü — birlikte

**Bitti sayılır:** v1'deki tüm P0 endpoint'ler çalışıyor; üyelik kararı ve etkinlik iptali hem platform içi bildirim hem e-posta üretiyor.

### Aşama 4 · Sağlamlaştırma

- [ ] `test/yetki-e2e` — birlikte: bölüm 12'deki testler
- [ ] Frontend entegrasyonunda çıkan düzeltmeler (`fix/...` dalları)
- [ ] README'ye backend kurulum adımları (README'deki "teknoloji yığını henüz belirlenmedi" notunun güncellenmesi dahil)
- [ ] P1 işleri: CSV, hesap silme, üye çıkarma, görsel yükleme

---

## 11. Git akışı

### 11.1 Kural: her başlık için tek dal

Repodaki `CONTRIBUTING.md` kurallarına uyuyoruz: kişiye göre değil, **işe göre** dal açılır. Dal karmaşası olmasın diye her küçük iş için ayrı dal açmıyoruz; **aynı başlık (modül) altındaki işler tek dalda toplanır.** Örneğin başvuru yapma, başvuruyu karara bağlama ve üye listesi ayrı dallar değil, hepsi `feature/us-04-uyelik` dalındadır.

- Dal adı: `<tür>/<kısa-açıklama>`; küçük harf, tire ile, Türkçe karakter yok.
- Türler: `feature/`, `fix/`, `docs/`, `chore/`, `refactor/`, `test/`.
- PRD'deki bir kullanıcı hikâyesine bağlı işte numara yazılır. Dal birden fazla hikâyeyi kapsıyorsa **ana hikâyenin** numarası kullanılır; diğerleri issue ve PR açıklamasında belirtilir.
- `main`'e doğrudan push yoktur; birleştirmeyi proje yürütücüleri yapar.
- Dal kısa ömürlüdür; PR birleşince silinir.

### 11.2 Bir işin baştan sona akışı

1. **Issue aç** ("Özellik / kullanıcı hikâyesi" şablonuyla) ve kendine ata.
2. Güncel `main`'den dal aç:

```bash
git checkout main
git pull
git checkout -b feature/us-04-basvuru
```

3. Küçük, anlamlı commit'lerle çalış. Commit mesajları Conventional Commits biçiminde ve Türkçe: `feat: üyelik başvuru API'si eklendi`.
4. Dalı gönder ve `main`'e PR aç:

```bash
git push -u origin feature/us-04-basvuru
```

5. PR başlığı da Conventional Commits biçiminde olur; açıklamaya `Closes #<issue no>` yazılır, şablondaki kontrol listesi doldurulur.
6. Diğer backend geliştirici inceler, proje yürütücüleri birleştirir. En az 1 onay gerekir.
7. Birleşince dal silinir; sıradaki iş için yine güncel `main`'den yeni dal açılır.

Ek kurallar:
- **Bir dal = bir başlık = bir issue = bir PR.** Issue'da o başlığın alt işleri kontrol listesi olarak yazılır.
- Dal sayısını az tutmanın bedeli PR'ların büyümesidir. Bir PR incelenemeyecek kadar büyürse (kabaca 15-20 dosyayı geçerse) başlık ikiye bölünür; kural amaç değil, araçtır.
- Dal açıkken sık commit at ve sık push et; iş bitmeden de "taslak PR" açılabilir, böylece diğer kişi gidişatı görür.
- Başka bir PR'a bağlı iş, o PR birleşmeden açılmaz. Beklerken bölüm 8'deki imzalarla boş sürüm (stub) kullanılır.
- Uzun süren dalda `main` ilerlediyse dalı güncelle: `git pull origin main`.
- `.env` asla commit'lenmez.

### 11.3 Dal listesi (iş sırasına göre)

Toplam 12 dal. Her satır bir issue ve bir PR'dır.

**Ahmet (5 dal)**

| Dal | Kapsadığı modül ve işler | Aşama |
|---|---|---|
| `docs/backend-plani` | Bu dosyanın `docs/backend-plan.md` olarak eklenmesi | 0 |
| `chore/backend-iskeleti` | `backend/` altında NestJS, `config`, TypeORM bağlantısı, tüm entity'ler, ilk migration | 0 |
| `feature/us-01-hesap-ve-yetki` | `common` (guard'lar, decorator'lar, hata filtresi), `auth`, `users` · US-01, US-11 | 1 |
| `feature/us-03-topluluklar` | `platform` ve `communities`: topluluk açma, yönetici atama, keşif, topluluk sayfası, sayfa yönetimi, panel özeti · US-02, US-03 | 2 |
| `feature/us-04-uyelik` | `memberships`: başvuru, geri çekme, ayrılma, kabul/ret, üyeler, `/me/memberships` · US-04, US-05, US-11 | 2 |

**Sefa (6 dal)**

| Dal | Kapsadığı modül ve işler | Aşama |
|---|---|---|
| `chore/backend-altyapi` | Compose'a `backend` ve Mailpit servisleri, `.env.example`, `health`, Swagger, seed, `meta` | 0 |
| `feature/mail-servisi` | `mail` modülü ve şablon altyapısı | 1 |
| `feature/us-10-bildirimler` | `notifications`: servis, `/me/notifications`, zamanlanmış e-posta işi, e-posta şablonları · US-10 | 1 |
| `feature/us-07-etkinlikler` | `events`: keşif, etkinlik sayfası, oluşturma, güncelleme, yayımlama, iptal, `calendar.ics` · US-02, US-07 | 2 |
| `feature/us-08-kayit-ve-katilim` | `registrations`: kayıt, iptal, kapasite, kayıt listesi, katılım işaretleme · US-08, US-09 | 2 |
| `feature/us-06-duyurular` | `announcements` · US-06 | 3 |

**Birlikte (1 dal)**

| Dal | Kapsadığı işler | Aşama |
|---|---|---|
| `test/yetki-e2e` | Bölüm 12'deki yetki testleri | 4 |

Sonradan çıkan düzeltmeler için kısa `fix/...` dalları açılır; bunlar listeye yazılmaz.

### 11.4 CI kontrolleri

`ci/temel-kontroller` dalı `main`'e alındığında her PR'da şunlar otomatik çalışır:

| Kontrol | Ne yapar | Bizim dikkat edeceğimiz |
|---|---|---|
| Repo hijyeni | `.env`, `node_modules` ve `.pdf` dosyası varsa PR'ı reddeder | Yalnızca `.env.example` commit'lenir |
| Docker ortamı | `docker compose up -d --wait` ile tüm servislerin 120 saniyede sağlıklı olmasını bekler | `backend` servisine **sağlık kontrolü** (`/api/v1/health`) tanımlanmalı; imaj derlemesi kısa tutulmalı |
| PR başlığı | Conventional Commits biçimini denetler | `feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`, `test: ...` |

Backend'e özel kontroller (lint, birim testleri, derleme) iskelet kurulduktan sonra ayrı bir `ci/backend-kontrolleri` PR'ı ile eklenir.

### 11.5 Çakışma çıkarması en olası dosyalar

| Dosya | Kural |
|---|---|
| Entity dosyaları ve migration'lar | Değişiklik ayrı, küçük PR ile; önce diğerine haber ver. Migration dosya adları zaman damgalı olduğu için sıra karışmaz |
| `app.module.ts` | Her modül yalnızca kendi satırını ekler |
| `package.json` | Yeni paket eklerken haber ver |
| `common/` | Sahibi Ahmet; Sefa değişiklik gerekirse PR'da belirtir |

---

## 12. Test ve "bitti" tanımı

### 12.1 Bir endpoint ne zaman bitmiştir

- [ ] DTO ile doğrulama var, Swagger'da görünüyor
- [ ] Doğru guard uygulanmış
- [ ] Yanıt, açıkça yazılmış response DTO'dan üretiliyor (hassas alan sızmıyor)
- [ ] İş kuralı hataları `code` + Türkçe `message` ile dönüyor
- [ ] En az bir başarılı ve bir yetkisiz senaryo test edilmiş
- [ ] Diğer backend geliştirici PR'ı incelemiş

### 12.2 Mutlaka yazılacak e2e testler

PRD §7: *"özel üye ve katılım verilerinin çapraz görünmesi kabul edilmez."*

| # | Senaryo | Beklenen |
|---|---|---|
| 1 | A'nın yöneticisi `/manage/b/...` altındaki her endpoint'i çağırır | `404` |
| 2 | A'nın yöneticisi `/manage/a/events/{B'nin etkinliği}` çağırır | `404` |
| 3 | Üye olmayan kullanıcı yönetim endpoint'i çağırır | `404` |
| 4 | Ziyaretçi `MEMBERS_ONLY` duyuruyu ister | Başlık ve içerik dönmez |
| 5 | Kullanıcı aynı topluluğa ikinci kez başvurur | `409` |
| 6 | Karar verilmiş başvuru tekrar onaylanır | `409` |
| 7 | Kapasitesi 1 olan etkinliğe aynı anda 2 kayıt isteği | Biri `201`, diğeri `409 EVENT_FULL` |
| 8 | Kullanıcı aynı etkinliğe iki kez kayıt olur | `409` |
| 9 | Üye olmayan kullanıcı `MEMBERS_ONLY` etkinliğe kayıt olur | `403` |
| 10 | Kullanıcı başka birinin bildirimini okundu işaretler | `404` |
| 11 | Normal kullanıcı `/platform/...` çağırır | `403` |
| 12 | Etkinlik iptal edilir | Kayıtlı herkese bildirim oluşur |
| 13 | Başvuru onaylanır, zamanlanmış iş çalışır | Başvurana bir e-posta gider, satır `SENT` olur |
| 14 | E-posta bildirimi kapalı kullanıcıya karar verilir | Platform içi bildirim oluşur, e-posta gitmez (`SKIPPED`) |
| 15 | Posta sunucusu kapalıyken başvuru onaylanır | İstek başarılı döner; e-posta sonra yeniden denenir |
| 16 | Zamanlanmış iş iki kez üst üste çalışır | Aynı bildirim için tek e-posta |
| 17 | `calendar.ics` yayımlanmış çevrim içi etkinlik için istenir | Geçerli dosya döner, `onlineUrl` içinde yoktur |
| 18 | `calendar.ics` taslak etkinlik için istenir | `404` |

---

## 13. Açık kararlar

| # | Konu | Kim karar verir | Varsayılan önerimiz |
|---|---|---|---|
| 1 | Başvuruda hangi bilgiler istenecek (PRD §8) | Proje yürütücüleri | Yalnızca isteğe bağlı kısa not |
| 2 | Ret gerekçesi kullanıcıya gösterilecek mi (PRD §8) | Proje yürütücüleri | v1'de gerekçe yok |
| 3 | Reddedilen kullanıcı tekrar başvurabilir mi | Proje yürütücüleri | Evet |
| 4 | `MEMBERS_ONLY` etkinlik ziyaretçiye görünür mü (PRD §8) | Proje yürütücüleri | Görünür, kayıt olamaz |
| 5 | Bekleme listesi (PRD §8) | Proje yürütücüleri | v1'de yok |
| 6 | Yöneticiye başvuranın e-posta/telefonu gösterilecek mi | Proje yürütücüleri | Yalnızca ad |
| 7 | Topluluk yöneticisi başka üyeyi yönetici yapabilir mi | Proje yürütücüleri | v1'de yalnızca platform yöneticisi |
| 8 | Canlıda e-postalar hangi servisle ve hangi gönderen adresiyle gidecek (alan adı gerekir) | Backend + yürütücüler | Kod SMTP ile sağlayıcıdan bağımsız; karar yayından önce verilmeli |
| 9 | Görsel yükleme: sunucu diski mi, harici depolama mı | Backend + yürütücüler | v1'de görselsiz; P1 |
| 10 | Telefon zorunlu mu | Proje yürütücüleri | İsteğe bağlı |
| 11 | Kayıtta e-posta doğrulaması olacak mı | Proje yürütücüleri + backend | Evet. Artık e-posta gönderdiğimiz için, doğrulanmamış adrese bildirim gitmemeli; yoksa biri başkasının adresiyle kayıt olup ona e-posta gönderttirebilir |
| 12 | Etkinlik kaydında "kaydınız alındı" e-postası gidecek mi | Proje yürütücüleri | v1'de yok; yalnızca PRD'deki dört durum |
| 13 | API ve site aynı alan adında mı yayınlanacak | Backend + yürütücüler | Aynı alan adı; cookie ve CORS ayarları buna göre yapılır, farklıysa önceden bilinmeli |

---

## 14. Yanıtlardaki `viewer` bloğu

Herkese açık yanıtlar, oturum varsa kişiye özel bir `viewer` bloğu taşır (`OptionalJwtAuthGuard`). Böylece kullanıcının o topluluktaki ya da etkinlikteki durumu ayrı bir istek gerekmeden öğrenilir. Oturum yoksa `viewer: null`.

### 14.1 Topluluk yanıtında

```json
{
  "slug": "kordon-doga",
  "name": "Kordon Doğa Yürüyüşleri",
  "memberCount": 128,
  "viewer": { "membershipStatus": "PENDING", "role": null }
}
```

| `membershipStatus` | Anlamı |
|---|---|
| `NONE` | Başvuru yok |
| `PENDING` | Başvuru bekliyor |
| `MEMBER` | Onaylı üye (`role: "ADMIN"` ise topluluk yöneticisi) |
| `REJECTED` | Başvuru reddedildi |

### 14.2 Etkinlik yanıtında

```json
{
  "slug": "acik-kaynak-katki-gunu-x7k2",
  "status": "PUBLISHED",
  "capacity": 40,
  "registeredCount": 37,
  "viewer": {
    "registrationStatus": "NONE",
    "canRegister": false,
    "blockedReason": "MEMBERS_ONLY"
  }
}
```

`blockedReason` değerleri: `LOGIN_REQUIRED`, `MEMBERS_ONLY`, `EVENT_FULL`, `REGISTRATION_CLOSED`, `EVENT_CANCELLED`, `EVENT_PAST`. Bu alan bilgi amaçlıdır; kural kayıt isteğinde sunucuda tekrar kontrol edilir.
