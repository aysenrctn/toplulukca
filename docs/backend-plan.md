# Toplulukça · Backend Planı (v1)

> **Durum:** Kabul edildi (v1); açık kararlar bölüm 13'te · **Son güncelleme:** 14 Aralık 2026
> **Sahipleri:** Ahmet, Sefa (backend)
> **Kaynaklar:** PRD v2.0 (20 Kasım 2026), Frontend Önerisi (Aralık 2026), repodaki `README.md` ve `CONTRIBUTING.md`
>
> Bu dosyada **Kesin** yazanlar ekipçe karar verilmiş şeylerdir. **Açık** yazanlar henüz karar verilmemiş konulardır (bkz. bölüm 13).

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
| Kimlik doğrulama | JWT, `httpOnly` cookie içinde; süre ve oturum iptali 7.2.1'de | **Kesin** |
| Şifre saklama | argon2 ile hash | **Kesin** |
| Doğrulama | `class-validator` + `class-transformer`, global `ValidationPipe` | **Kesin** |
| API dokümanı | `@nestjs/swagger` (OpenAPI), `/api/docs` | **Kesin** |
| Test | Jest (birim) + Supertest (e2e); e2e testleri gerçek PostgreSQL üzerinde çalışır (bkz. 12.3) | **Kesin** |
| E-posta | SMTP üzerinden, `nodemailer` ile; geliştirmede Docker'da Mailpit (sahte posta kutusu) | **Kesin** |
| Zamanlanmış iş | Uygulama içinde `setInterval` (bekleyen e-postaları gönderen tek iş için yeterli; ek paket yok) | **Kesin** |
| Güvenlik | `helmet`, CORS (yalnızca frontend adresi), istek sınırı (kendi guard'ımız, bkz. 7.2.3 ve aşağıdaki not), CSRF koruması (bkz. 7.2.2) | **Kesin** |

> **Not (12 Aralık 2026), istek sınırı:** İlk seçim `@nestjs/throttler` idi. Paketin güncel sürümü (6.8) yalnızca CommonJS olarak yayımlanıyor; NestJS 12 ise ESM. Bu yüzden paket, testlerde (Jest, Node 22) yüklenemiyor. İstek sınırı, 7.2.3'teki kurallarla küçük bir guard ve bellek içi sayaç olarak kendi kodumuzda yazıldı (`backend/src/common/rate-limit/`). Paketin ESM sürümü çıkarsa geri dönülebilir; kurallar ve testler aynı kalır.

### 2.1 Neden TypeORM

- NestJS'in **resmî entegrasyonu** var (`@nestjs/typeorm`); modül, repository ve transaction yapısı NestJS'in kendi düzenine oturuyor.
- 2026'da 1.0 sürümü çıktı ve kararlı. Prisma ise tam şu sırada büyük bir sürüm geçişinde (8. sürüm; komutları ve NestJS'e bağlanma şekli değişti), rehberlerin çoğu eski sürüme göre. Projeye geçiş ortasındaki bir araçla başlamak istemedik.
- Bu projede bize lazım olan üç şeyi doğrudan destekliyor: kısmi benzersiz indeks (`@Index(..., { unique: true, where: ... })`), satır kilitleme (`setLock('pessimistic_write')`) ve transaction.

Kaynaklar:
- TypeORM 1.0 duyurusu (19 Mayıs 2026): https://typeorm.io/blog/typeorm-1-0
- TypeORM 1.0 sürüm notları (kaldırılan API'ler dahil): https://typeorm.io/docs/releases/1.0/release-notes/
- NestJS dokümanındaki Prisma sayfası (npm'deki `latest` etiketinin Prisma 8 ön sürümünü gösterdiği uyarısı): https://docs.nestjs.com/recipes/prisma
- Prisma 8'in sürüm durumu (release candidate): https://www.prisma.io/docs/orm/release-status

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
| Topluluk yöneticisi | `memberships`: `status = APPROVED`, `role = ADMIN` + `admin_permissions` satırları | **Yalnızca o topluluğu**, yalnızca sahip olduğu izinler ölçüsünde yönetir (bkz. 3.4) |
| Platform yöneticisi | `users.is_platform_admin = true` | Topluluk açar, yönetici atar |

Yöneticilik kullanıcının hesabına değil, **topluluk üyeliğine** bağlıdır. Platform yöneticisi olmak, toplulukların özel verisine erişim hakkı vermez; o iş topluluk yöneticisinindir (PRD §2).

### 3.2 Guard'lar

| Guard | Ne kontrol eder | Nerede kullanılır |
|---|---|---|
| `JwtAuthGuard` | Geçerli oturum var mı | Giriş gerektiren her endpoint |
| `OptionalJwtAuthGuard` | Oturum varsa kullanıcıyı ekler, yoksa hata vermez | Herkese açık ama kişiye göre değişen yanıtlar (bkz. 14) |
| `CommunityAdminGuard` | URL'deki `:communitySlug` topluluğunda `ADMIN` mi | `/manage/:communitySlug/...` altındaki **her şey** |
| `@RequireCommunityPermission(...)` | Yöneticinin o topluluktaki izinleri arasında istenen izin var mı; yoksa `403 COMMUNITY_PERMISSION_REQUIRED`. Kontrolü `CommunityAdminGuard` yapar; birden çok izin yazılırsa hepsi istenir | `/manage/:communitySlug/...` altındaki her endpoint (hangi izin, 3.4'teki tabloda) |
| `@AnyCommunityAdmin()` | İzin istemez; topluluğun her yöneticisine açıktır | Yalnızca 3.4'te "her yöneticiye açık" denen endpoint'ler (panel özeti, yönetici listesi, izin geri alma, yöneticiliği bırakma) |
| `PlatformAdminGuard` | `is_platform_admin` mi | `/platform/...` altındaki her şey |

**İzin bildirmeyen yönetim endpoint'i çalışmaz.** `/manage/...` altındaki her endpoint ya `@RequireCommunityPermission(...)` ya da `@AnyCommunityAdmin()` taşır (controller'a yazılan bütün endpoint'lerine uygulanır, endpoint'e yazılan onu ezer). İkisi de yoksa `CommunityAdminGuard` isteği geçirmez ve hata fırlatır (`500`); böylece izin yazmayı unutmak o endpoint'i her yöneticiye açmaz, ilk testte fark edilir. Yönetici olmayan kullanıcı böyle bir endpoint'te de `404`, oturumsuz istek `401` alır. Bunun istek gelmeden de yakalanması için bir test (`manage-routes.e2e-spec.ts`, `auditManageRoutes`) uygulamadaki bütün yönetim endpoint'lerini tarar: yolu `manage/` ile başlayıp `CommunityAdminGuard` taşımayan controller'ı ve izin bildirmeyen endpoint'i, o endpoint için ayrıca test yazılmamış olsa da yakalar.

Üyelik kontrolü (ör. "yalnızca üyeler kayıt olabilir") guard ile değil, ilgili servisin içinde yapılır; çünkü kural kaynağa (etkinliğe, duyuruya) göre değişir.

### 3.3 Üç altın kural

1. **Yönetim endpoint'lerinin hepsi `/manage/:communitySlug/` altında durur** ve `CommunityAdminGuard` controller seviyesinde uygulanır. Tek tek endpoint'e eklemek unutulur.
2. **Alt kaynak her zaman topluluğuyla birlikte sorgulanır.** `/manage/a-toplulugu/events/42` isteğinde etkinlik `id = 42 AND community_id = (a-toplulugu)` diye aranır. Sadece `id` ile aranırsa A'nın yöneticisi B'nin etkinliğini değiştirebilir. Bulunamazsa `404` dönülür.
3. **Kullanıcı kimliği asla istek gövdesinden alınmaz.** "Kim başvuruyor, kim kayıt oluyor" bilgisi her zaman oturumdaki kullanıcıdan (`@CurrentUser()`) gelir.

### 3.4 Yönetici izinleri (karar #7, 13 Aralık 2026)

Bir toplulukta birden çok yönetici olabilir ve her yöneticinin izinleri ayrı tutulur. Bir yönetici, **kendisinde olan** izinleri başka bir yöneticiye kendi onayıyla verebilir. Örnek: Yönetici 1 bütün izinlere sahiptir; Yönetici 2'ye yalnızca etkinlik ve duyuru izinlerini verir.

| İzin | Ne yaptırır | Kapsadığı endpoint'ler |
|---|---|---|
| `MEMBERS` | Başvuruları ve başvuru cevaplarını görme, başvuruya karar verme, üye listesi, üye çıkarma | `/manage/:communitySlug/applications/...`, `/manage/:communitySlug/members/...` (yönetici işlemleri hariç) |
| `EVENTS` | Etkinlik oluşturma, düzenleme, yayımlama, iptal; kayıt listesi ve katılım işaretleme | `/manage/:communitySlug/events/...` |
| `ANNOUNCEMENTS` | Duyuru yazma, düzenleme, yayından kaldırma | `/manage/:communitySlug/announcements/...` |
| `COMMUNITY` | Topluluk sayfası bilgileri ve başvuru soruları | `GET` ve `PATCH /manage/:communitySlug/community` |
| `ADMINS` | Üyeyi yönetici yapma ve yöneticilere izin verme; üyeyi seçmek için üye listesi | `GET /manage/:communitySlug/members`, `POST /manage/:communitySlug/members/:id/admin`, `POST /manage/:communitySlug/admins/:id/permissions` |

`GET /manage/:communitySlug/members` için `MEMBERS` ya da `ADMINS` izninden biri yeter: yanıtta yalnızca ad, rol ve katılma tarihi vardır, "Yönetici ekle" ekranı da üyeyi buradan seçer. Başvurular yalnızca `MEMBERS` iznine açıktır.

`GET /manage/:communitySlug/overview` ve `GET /manage/:communitySlug/admins` her yöneticiye açıktır; özet, yöneticinin izni olmayan bölümlerin sayılarını içermez. İki silme endpoint'i de (`DELETE .../admins/:id/permissions/:permission`, `DELETE .../admins/me`) guard'da izin istemez: herkes kendi iznini bırakabilir ve `ADMINS` iznini sonradan yitiren yönetici de kendi verdiği izni geri alabilir. Başkasının iznini kimin geri alabileceğine servis aşağıdaki kurallarla karar verir.

Kurallar:
- **Kimse sahip olmadığı izni veremez.** Verilmek istenen izinler, verenin izinlerinin alt kümesi olmalıdır; değilse `403 PERMISSION_NOT_GRANTABLE`. Böylece hiçbir yönetici izin vererek kendi yetkisini dolaylı yoldan artıramaz.
- **Üyeyi yönetici yapmak** `ADMINS` izni ister ve aynı istekte en az bir izin verilir. Yalnızca o topluluğun onaylı (`APPROVED`) ve e-postası doğrulanmış üyesi yönetici yapılabilir.
- **İzni önce veren geri alır.** Her izin satırı onu verenin kimliğini (`granted_by`) taşır. Veren kişi o topluluğun yöneticisi olduğu sürece verdiği izni yalnızca o geri alabilir: Yönetici 1, Yönetici 2'ye verdiği izni geri alabilir; Yönetici 2'nin başkasından aldığı izne dokunamaz (`403 PERMISSION_NOT_GRANTABLE`). Platform yöneticisinin verdiği izinleri (`granted_by` boş) yalnızca platform yöneticisi geri alır.
- **Veren ayrılınca izin sahipsiz kalmaz (karar #21, 13 Aralık 2026).** İzni veren kişi topluluktan ayrıldıysa ya da yöneticiliği bittiyse, o izni `ADMINS` iznine sahip başka bir yönetici geri alabilir. Toplulukta böyle bir yönetici de yoksa izni platform yöneticisi geri alır. "Veren hâlâ yönetici mi" sorusu istek anında üyelik tablosundan okunur; `granted_by` alanı değiştirilmez.
- **Bir yönetici başka bir yöneticinin yöneticiliğini alamaz.** Bu, tek bir kötü niyetli ya da hesabı çalınmış yöneticinin diğerlerini çıkarıp topluluğu ele geçirmesini önler. Bir yönetici kendi izinlerini ya da yöneticiliğini bırakabilir. Bir yöneticinin elindeki bütün izinleri onu veren kişi geri aldıysa, o kişi yöneticilikten üyeliğe döner (izni olmayan yönetici kalmaz).
- **Topluluğun her zaman `ADMINS` iznine sahip en az bir yöneticisi olur.** Bu iznin son sahibi onu bırakamaz, yöneticilikten ayrılamaz ve topluluktan çıkamaz (`409 LAST_ADMIN_MANAGER`). Aksi hâlde kimse yönetici atayamazdı.
- **İzin değişikliği bildirim üretir.** Biri yönetici yapıldığında, izni verildiğinde ya da geri alındığında ya da yöneticiliği bıraktığında, ilgili kişiye ve topluluğun diğer bütün yöneticilerine `ADMIN_PERMISSIONS_CHANGED` bildirimi oluşturulur. Bildirim metni hangi iznin değiştiğini taşımaz; ayrıntı yönetici listesinde görülür.
- **İzinler her istekte veritabanından okunur**, oturum token'ına yazılmaz. Geri alınan izin bir sonraki istekte geçersizdir (12.2 #35 ile aynı ilke).
- Platform yöneticisinin atadığı yönetici bütün izinlerle başlar (bkz. 7.10). Yönetici üyeliği oluşturan her kod yolu (platformun "yönetici ata" endpoint'i, seed) üyeliği yazdığı transaction içinde `grantAllPermissions(manager, membershipId, grantedById = null)` fonksiyonunu çağırır (`src/modules/memberships/grant-all-permissions.ts`). Çağırmayan yol izinsiz bir yönetici üretir; tek yöneticiyse topluluk yönetici atayamaz hâle gelir. Fonksiyon tekrar çağrılabilir: var olan izne ve onu verene dokunmaz.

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
| phone | text, boş olabilir | Toplanmaz, kaldırılacak (karar #10) |
| city | text, boş olabilir | Toplanmaz, kaldırılacak (karar #10) |
| is_platform_admin | boolean, varsayılan `false` | İlk platform yöneticisi seed ile oluşturulur |
| email_notifications_enabled | boolean, varsayılan `true` | Kapalıysa bildirim e-postası gitmez; platform içi bildirim yine oluşur |
| token_version | integer, varsayılan 0 | Artırılınca kullanıcının tüm eski oturumları geçersiz olur (bkz. 7.2.1) |
| email_verified_at | timestamptz, boş olabilir | E-posta doğrulandığı an yazılır; boşsa adres doğrulanmamıştır (karar #11) |
| deleted_at | timestamptz, boş olabilir | Hesap silme (P1) için; doluysa hesap anonimleştirilmiştir ve giriş yapılamaz (bkz. 7.3) |

### 5.2 `password_reset_tokens`

| Alan | Tip | Not |
|---|---|---|
| user_id | FK → users | |
| token_hash | text | Token'ın kendisi değil, hash'i saklanır |
| expires_at | timestamptz | 1 saat |
| used_at | timestamptz, boş olabilir | Tek kullanımlık |

`email_verification_tokens` tablosu aynı yapıdadır (karar #11); tek farkı sürenin 24 saat olmasıdır.

### 5.3 `communities`

| Alan | Tip | Not |
|---|---|---|
| slug | text, benzersiz | Adreste kullanılır (`/k/kordon-doga`); Türkçe karaktersiz |
| name | text | |
| short_description | text | Listelerde görünen tek cümlelik tanıtım |
| description | text | |
| city | text | 81 il listesinden |
| category | text | Sabit kategori listesinden bir anahtar (bkz. 7.11) |
| cover_image_url | text, boş olabilir | Görsel yükleme yöntemi açık (bkz. 13) |
| brand_color | text | 8 sabit değerden biri: `pink`, `peach`, `sage`, `butter`, `lilac`, `coral`, `mint`, `sand`. Hex kodu değil, renk adı saklanır ve döner. Topluluk açılırken seçilmezse sunucu listeden birini atar |
| audience, join_condition, meeting_frequency | text, boş olabilir | Topluluğun "Kimler için / Katılım koşulu / Sıklık" bilgileri |
| is_active | boolean | Pasif topluluk keşifte görünmez |
| application_questions | jsonb, varsayılan `[]` | Başvuru soruları: `[{ id, text }]`. Topluluk 0 ile 5 arasında soru seçer; soru metni en fazla 200 karakter (karar #1) |
| search_text | text | Ad, şehir ve kategori adının arama için normalize edilmiş hâli (bkz. 7.4); her kayıt/güncellemede yeniden üretilir |

### 5.4 `memberships` (başvuru ve üyelik tek tabloda)

| Alan | Tip | Not |
|---|---|---|
| community_id | FK → communities | |
| user_id | FK → users | |
| status | enum | `PENDING`, `APPROVED`, `REJECTED`, `LEFT` |
| role | enum | `MEMBER`, `ADMIN` |
| application_answers | jsonb, varsayılan `[]` | Başvurudaki cevaplar: `[{ questionId, question, answer }]`. Sorunun **o anki metni** cevapla birlikte saklanır; topluluk soruları sonradan değiştirse de eski başvurular doğru okunur. Cevap en fazla 1000 karakter (karar #1). `application_note` alanı kaldırıldı; yerini sorular aldı |
| decided_at | timestamptz, boş olabilir | |
| decided_by | FK → users, boş olabilir | Kararı veren yönetici |

"Başvuru yok" durumu = kullanıcının o toplulukta `PENDING` ya da `APPROVED` satırı olmaması. Reddedilen kullanıcı tekrar başvurursa **yeni satır** açılır; eski satır geçmiş olarak kalır. Başvuru tarihi ayrı bir alan değildir; satırın `created_at` değeridir (API'de `appliedAt`).

#### `admin_permissions` (yönetici izinleri, bkz. 3.4)

| Alan | Tip | Not |
|---|---|---|
| membership_id | FK → memberships | `role = ADMIN` olan üyelik |
| permission | enum | `MEMBERS`, `EVENTS`, `ANNOUNCEMENTS`, `COMMUNITY`, `ADMINS` |
| granted_by | FK → users, boş olabilir | İzni veren yönetici; boşsa platform yöneticisi verdi |
| granted_at | timestamptz | |

`(membership_id, permission)` benzersizdir: aynı izin iki kez verilmez. Geri alınan izin satırı silinir; satır güncellenmediği için `updated_at` yoktur, `created_at` yerine `granted_at` kullanılır.

Tabloyu ekleyen migration, o an yönetici olan (`APPROVED` + `ADMIN`) bütün üyeliklere beş izni de verir (`granted_by` boş). Böylece izinler devreye girdiğinde mevcut yöneticilerin yetkisi değişmez.

### 5.5 `announcements`

| Alan | Tip | Not |
|---|---|---|
| community_id | FK | |
| author_id | FK → users | |
| title, content | text | Başlık en fazla 160, metin en fazla 4000 karakter |
| visibility | enum | `PUBLIC`, `MEMBERS_ONLY` |
| status | enum | `PUBLISHED`, `UNPUBLISHED` |
| published_at | timestamptz | İlk yayın anı; yeniden yayımlamada değişmez |

### 5.6 `events`

| Alan | Tip | Not |
|---|---|---|
| community_id | FK | |
| slug | text, benzersiz | Başlıktan üretilir + kısa rastgele ek |
| title, description | text | |
| bring | text, boş olabilir | "Yanına alman gerekenler"; en fazla 200 karakter (karar #24) |
| program | jsonb, boş olabilir | `[{ "time": "HH:MM", "text": "..." }]`; 1–20 adım (`CHK_events_program_steps`), program yoksa `null` (karar #24) |
| starts_at, ends_at | timestamptz | `ends_at > starts_at` |
| location_type | enum | `IN_PERSON`, `ONLINE` |
| location_text | text, boş olabilir | Yüz yüze ise zorunlu |
| online_url | text, boş olabilir | Çevrim içi ise zorunlu; **yalnızca kayıtlı kullanıcıya** dönülür |
| capacity | integer, boş olabilir | Boş = sınırsız; doluysa `> 0` |
| registration_rule | enum | `OPEN` (her kullanıcı), `MEMBERS_ONLY` |
| registration_deadline | timestamptz, boş olabilir | `<= starts_at` olmalı |
| status | enum | `DRAFT`, `PUBLISHED`, `CANCELLED` |
| cancelled_at, cancel_reason | boş olabilir | `status = CANCELLED` ise `cancelled_at` dolu olmalı (`CHK_events_cancelled_at`) |
| search_text | text | Başlığın arama için normalize edilmiş hâli (bkz. 7.4) |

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
| type | enum | `MEMBERSHIP_APPROVED`, `MEMBERSHIP_REJECTED`, `EVENT_CANCELLED`, `EVENT_UPDATED`, `ADMIN_PERMISSIONS_CHANGED` (bkz. 3.4) |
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
| Aynı izin bir yöneticiye iki kez verilmez (karar #7) | `admin_permissions (membership_id, permission)` benzersiz |
| Topluluk en fazla 5 başvuru sorusu sorar (karar #1) | `communities` üzerinde `CHECK`: `application_questions` bir dizidir ve en fazla 5 öğesi vardır |

> TypeORM'de kısmi indeks entity üzerinde `@Index([...], { unique: true, where: "..." })` ile tanımlanır ve migration'a yansır. Satır kilidi için sorguda `setLock('pessimistic_write')` kullanılır.

---

## 6. API genel kuralları

- **Ön ek:** `/api/v1`. Sürüm numarası baştan konur; ileride eski istemciler kırılmaz.
- **Biçim:** JSON, alan adları `camelCase`. Gövdesi olan isteklerde yalnızca `Content-Type: application/json` kabul edilir.
- **Tarihler:** ISO 8601, UTC, `Z` ile (`2026-12-14T09:00:00Z`). Sorgu parametrelerindeki tarihler de aynı biçimdedir.
- **Sayfalama:** `?page=1&limit=20` → `{ "items": [...], "meta": { "page": 1, "limit": 20, "total": 57 } }`. `limit` en fazla 50.
- **Doğrulama:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`). DTO'da tanımlı olmayan alan kabul edilmez.
- **Ada göre sıralama:** Ada göre sıralanan listeler (üye listesi, yönettiğim topluluklar) Türkçe alfabeye göre sıralanır (`ç, ğ, ı, i, ö, ş, ü` doğru yerde). Veritabanının varsayılan sıralaması bunu sağlamadığı için sorguda `COLLATE "tr-x-icu"` kullanılır; sayfalanmayan kısa listeler uygulamada sıralanabilir. Canlı veritabanı seçilirken `tr-x-icu` sıralamasının bulunduğu doğrulanır (`SELECT 1 FROM pg_collation WHERE collname = 'tr-x-icu'`); yoksa üye listesi hata verir.
- **Adresteki slug:** Yoldan gelen topluluk slug'ı sorgudan önce biçim olarak denetlenir (küçük harf, rakam ve tek tire; `isSlug()`). Biçime uymayan değer hiçbir kayıtla eşleşemeyeceği için doğrudan `404` döner; böylece NUL gibi veritabanının kabul etmediği karakterler `500` hatasına dönüşmez.
- **Hata biçimi (tek tip):**

```json
{
  "statusCode": 409,
  "code": "MEMBERSHIP_ALREADY_PENDING",
  "message": "Bu topluluğa zaten bekleyen bir başvurun var."
}
```

`code` İngilizce ve sabittir (hata türünü ayırt etmek için; tam liste 6.1'de), `message` Türkçedir (kullanıcıya gösterilebilir). Doğrulama hatalarında ek olarak `details: [{ field, message }]` döner.

- **Hitap (karar #22, 13 Aralık 2026):** Kullanıcıya dönen mesajlar ve e-postalar "sen" diye hitap eder, frontend ile aynı: "Bu topluluğun zaten üyesisin." "Siz" kullanılmaz.

- **Durum kodları:** `400` doğrulama, `401` oturum yok, `403` yetki yok, `404` bulunamadı, `409` iş kuralı çakışması, `429` çok fazla istek.
- **Yetkisiz kaynakta `404`:** Başka topluluğun kaynağına erişmeye çalışan yöneticiye `403` değil `404` dönülür; kaynağın var olduğu bile sızmaz.
- **Hassas alanlar:** `passwordHash`, başka kullanıcının `email` ve `phone` bilgisi hiçbir herkese açık yanıtta yer almaz. Yanıtlar entity'den değil, **açıkça yazılmış response DTO**'lardan üretilir.

### 6.1 Hata kodu listesi (sabit)

API'yi kullanan taraf ekranda gösterilecek metni `code` değerine göre kendisi seçebilir; bu yüzden liste bir sözleşmedir:

- Listedeki bir kodun **adı değişmez ve kod kaldırılmaz**.
- Yeni kod yalnızca **eklenir**; ekleyen PR bu tabloyu da günceller ve açıklamasında belirtir.
- `message` alanı yedek metindir; içeriği değişebilir, ona göre karar verilmez.

| Kod | Durum | Ne zaman |
|---|---|---|
| `VALIDATION_ERROR` | 400 | DTO doğrulaması geçmedi (`details` ile birlikte) |
| `INVALID_DATE_RANGE` | 400 | `from`/`to` hatalı, `ends_at <= starts_at` ya da son kayıt tarihi başlangıçtan sonra |
| `RESET_TOKEN_INVALID` | 400 | Sıfırlama token'ı yanlış, süresi dolmuş ya da daha önce kullanılmış |
| `VERIFICATION_TOKEN_INVALID` | 400 | E-posta doğrulama token'ı yanlış, süresi dolmuş ya da daha önce kullanılmış |
| `WRONG_CURRENT_PASSWORD` | 400 | Şifre değiştirirken mevcut şifre yanlış |
| `UNAUTHENTICATED` | 401 | Oturum yok, süresi dolmuş ya da geçersiz kılınmış |
| `INVALID_CREDENTIALS` | 401 | Girişte e-posta ya da şifre hatalı |
| `FORBIDDEN` | 403 | Oturum var ama bu işlem için yetki yok |
| `CSRF_ORIGIN_MISMATCH` | 403 | İstek izinli olmayan bir adresten geldi (bkz. 7.2.2) |
| `EMAIL_NOT_VERIFIED` | 403 | E-postasını doğrulamamış kullanıcı başvuru ya da etkinlik kaydı yapmak istedi (karar #11); ya da adresi doğrulanmamış biri yönetici yapılmak istendi (3.4, 7.10) |
| `COMMUNITY_PERMISSION_REQUIRED` | 403 | Yönetici, sahip olmadığı bir izin gerektiren yönetim işlemini yapmak istedi (bkz. 3.4) |
| `PERMISSION_NOT_GRANTABLE` | 403 | Yönetici sahip olmadığı bir izni vermek ya da geri alma hakkı olmayan bir izni geri almak istedi (bkz. 3.4) |
| `MEMBERS_ONLY_EVENT` | 403 | Yalnızca üyelere açık etkinliğe üye olmayan kayıt olmak istedi |
| `NOT_FOUND` | 404 | Kaynak yok ya da bu kullanıcıya görünür değil |
| `USER_NOT_FOUND` | 404 | Yönetici atanırken verilen e-postayla kullanıcı yok |
| `EMAIL_ALREADY_REGISTERED` | 409 | Bu e-postayla hesap var |
| `COMMUNITY_SLUG_TAKEN` | 409 | Bu slug başka bir toplulukta kullanılıyor |
| `MEMBERSHIP_ALREADY_PENDING` | 409 | Bekleyen başvuru varken yeniden başvuru |
| `MEMBERSHIP_ALREADY_MEMBER` | 409 | Zaten üyeyken başvuru |
| `MEMBERSHIP_ALREADY_ADMIN` | 409 | Zaten yönetici olan kişi yönetici yapılmak istendi (3.4, 7.10) |
| `APPLICATION_ALREADY_DECIDED` | 409 | Karar verilmiş başvuruya yeniden karar |
| `LAST_ADMIN_CANNOT_LEAVE` | 409 | Topluluğun son yöneticisi ayrılmak ya da hesabını silmek istedi |
| `LAST_ADMIN_CANNOT_BE_REMOVED` | 409 | Platform yöneticisi son yöneticinin yetkisini almak istedi |
| `LAST_ADMIN_MANAGER` | 409 | `ADMINS` iznine sahip son yönetici bu izni bırakmak, yöneticilikten ayrılmak ya da topluluktan çıkmak istedi (bkz. 3.4) |
| `EVENT_NOT_EDITABLE` | 409 | Başlamış yayımlanmış ya da iptal edilmiş etkinlik güncellenmek istendi |
| `CAPACITY_BELOW_REGISTRATIONS` | 409 | Kapasite mevcut kayıt sayısının altına düşürülmek istendi |
| `EVENT_NOT_OPEN` | 409 | İptal edilmiş etkinliğe kayıt ya da bu etkinlikteki kaydın iptali |
| `REGISTRATION_CLOSED` | 409 | Etkinlik başlamış ya da son kayıt tarihi geçmiş; başlamış etkinlikte kayıt iptali de bunu döner |
| `ALREADY_REGISTERED` | 409 | Aktif kaydı varken yeniden kayıt |
| `EVENT_FULL` | 409 | Kapasite dolu |
| `REGISTRATION_NOT_ACTIVE` | 409 | İptal edilmiş kayıtta katılım işaretlenmek istendi |
| `ATTENDANCE_NOT_OPEN` | 409 | Etkinlik gününden önce ya da iptal edilmiş etkinlikte katılım işaretlenmek istendi (bkz. 7.8) |
| `TOO_MANY_REQUESTS` | 429 | İstek sınırı aşıldı |
| `INTERNAL_ERROR` | 500 | Beklenmeyen hata; ayrıntı yanıta yazılmaz, yalnızca loglanır |
| `SERVICE_UNAVAILABLE` | 503 | Uygulama ayakta ama veritabanına ulaşamıyor (`/health`) |

`viewer.blockedReason` değerleri (bkz. 14.2) ayrı bir listedir; onlar hata değil, bilgidir.

---

## 7. Modüller

Her modülde: sorumluluk, endpoint'ler, iş kuralları, hata kodları. Endpoint'lerin başında `/api/v1` vardır.

### 7.1 `common` (ortak altyapı) · P0

Modül değil, herkesin kullandığı parçalar.

- Guard'lar: `JwtAuthGuard`, `OptionalJwtAuthGuard`, `CommunityAdminGuard`, `PlatformAdminGuard`; izin kontrolü için `@RequireCommunityPermission(...)` ve `@AnyCommunityAdmin()` (bkz. 3.2, 3.4)
- Decorator'lar: `@CurrentUser()`, `@CurrentCommunity()` (guard'ın bulduğu topluluğu verir, ikinci sorgu gerekmez), `@CurrentPermissions()` (yöneticinin o topluluktaki izinleri; yanıtı izne göre daraltan endpoint'ler için)
- `HttpExceptionFilter`: bölüm 6'daki tek tip hata biçimi
- `AppException(code, message, status)`: iş kuralı hataları için
- `PaginationQueryDto`, `paginate()` yardımcı fonksiyonu
- `slugify()`: Türkçe karakterleri çevirir (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c)
- `normalizeSearch()`: arama metnini normalize eder (kural 7.4'te)
- `OriginCheckGuard`: CSRF için `Origin` kontrolü (bkz. 7.2.2); global uygulanır

### 7.2 `auth` · P0 · US-01

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| POST | `/auth/register` | Herkes | Hesap açar, oturum başlatır |
| POST | `/auth/login` | Herkes | Oturum başlatır |
| POST | `/auth/logout` | Herkes | Cookie'yi siler; oturum varsa kullanıcının tüm oturumlarını geçersiz kılar. Oturum yoksa (süresi dolmuş cookie) da `204` döner |
| GET | `/auth/me` | Kullanıcı | Oturumdaki kullanıcı |
| POST | `/auth/forgot-password` | Herkes | Sıfırlama bağlantısı üretir |
| POST | `/auth/reset-password` | Herkes | Token + yeni şifre |
| POST | `/auth/verify-email` | Herkes | E-postadaki token'la adresi doğrular |
| POST | `/auth/resend-verification` | Kullanıcı | Doğrulama e-postasını yeniden gönderir |

Kurallar:
- Şifre en az 8 karakter. E-posta küçük harfe çevrilir.
- Yanlış girişte "e-posta ya da şifre hatalı" denir; hangisinin yanlış olduğu söylenmez.
- `forgot-password` e-posta kayıtlı olsun olmasın **aynı yanıtı** döner.
- Sıfırlama token'ı tek kullanımlık, 1 saat geçerli. Kullanıldığı anda `used_at` yazılır (koşullu güncelleme: `WHERE used_at IS NULL`); aynı token ikinci kez gelirse `RESET_TOKEN_INVALID`. Yeni sıfırlama istenince kullanıcının önceki kullanılmamış token'ları da geçersiz olur. Sıfırlama başarılı olunca e-posta adresi de doğrulanmış sayılır (`email_verified_at` boşsa yazılır), çünkü bağlantıyı açan kişi adresin sahibidir; bekleyen doğrulama bağlantıları kapanır.
- İstek sınırı vardır; aşılırsa `429 TOO_MANY_REQUESTS` döner. Sayaçların neye göre tutulduğu ve sınırlar 7.2.3'te.
- Sıfırlama e-postası `MailService` ile gönderilir (bkz. 7.13). Gönderim isteği bekletmez: posta sunucusu kapalıyken de yanıt aynıdır, hata loglanır.
- `forgot-password`, `reset-password`, `verify-email` ve `resend-verification` başarılıysa gövdesiz `204` döner. `reset-password` oturum başlatmaz; kullanıcı yeni şifresiyle giriş yapar.
- **E-posta doğrulama (karar #11):** kayıtta doğrulama e-postası gönderilir; posta sunucusu kapalı olsa da hesap açılır. Doğrulama token'ı tek kullanımlık, 24 saat geçerli; sıfırlama token'ıyla aynı kurallara uyar (hash saklanır, yeni bağlantı eskisini geçersiz kılar). Adres zaten doğrulanmışsa `resend-verification` e-posta göndermeden `204` döner. Doğrulanmamış kullanıcı giriş yapabilir; neleri yapamayacağı açık karardır (bkz. 13.1 #11).

Hata kodları: `EMAIL_ALREADY_REGISTERED`, `INVALID_CREDENTIALS`, `RESET_TOKEN_INVALID`, `VERIFICATION_TOKEN_INVALID`, `UNAUTHENTICATED`, `CSRF_ORIGIN_MISMATCH`, `TOO_MANY_REQUESTS`.

#### 7.2.1 Oturum: süre ve eski oturumların geçersiz olması

- Giriş ya da kayıt başarılı olunca sunucu bir JWT üretir ve `toplulukca_session` adlı cookie'ye koyar. Cookie ayarları: `HttpOnly`, `Secure` (canlıda), `SameSite=Lax`, `Path=/`.
- **JWT süresi 7 gündür**; cookie'nin `Max-Age` değeri de aynıdır. v1'de yenileme (refresh) token'ı yoktur; süre dolunca kullanıcı yeniden giriş yapar.
- JWT içinde yalnızca şunlar bulunur: `sub` (kullanıcı kimliği), `tv` (`token_version`), `iat`, `exp`. **Rol ya da yöneticilik bilgisi token'a yazılmaz**; her istekte veritabanından okunur. Böylece yöneticiliği alınan kişinin yetkisi anında biter.
- `JwtAuthGuard` her istekte kullanıcıyı veritabanından yükler. Token'daki `tv` ile `users.token_version` eşit değilse ya da `deleted_at` doluysa `401 UNAUTHENTICATED` döner.
- **Eski oturumlar `token_version` bir artırılarak geçersiz kılınır.** Artırıldığı yerler:

| Olay | Ne olur |
|---|---|
| Şifre sıfırlama (`reset-password`) | `token_version` artar; tüm cihazlardaki oturumlar düşer, kullanıcı yeni şifreyle giriş yapar |
| Şifre değiştirme (`PATCH /me/password`) | `token_version` artar; isteği yapan cihaza yeni cookie verilir, diğer cihazlar düşer |
| Çıkış (`logout`) | Cookie silinir ve `token_version` artar; v1'de çıkış **tüm cihazlardan** çıkış demektir (cihaz bazlı oturum listesi yok) |
| Hesap silme (P1) | `token_version` artar |

- İmza anahtarı `JWT_SECRET` ortam değişkenindedir; `.env.example`'a yalnızca anahtar adı yazılır.

#### 7.2.2 CSRF koruması

Oturum cookie ile taşındığı için, başka bir sitenin kullanıcının tarayıcısından bizim API'ye istek attırmasına karşı üç katman vardır:

1. **`SameSite=Lax` cookie.** Başka siteden tetiklenen `POST`/`PATCH`/`DELETE` isteklerinde tarayıcı cookie'yi göndermez.
2. **`Origin` kontrolü.** `POST`, `PUT`, `PATCH`, `DELETE` isteklerinde `Origin` başlığı varsa ve izinli site adresi (`APP_URL`) değilse istek `403 CSRF_ORIGIN_MISMATCH` ile reddedilir (`OriginCheckGuard`, global).
3. **Yalnızca JSON gövde.** `application/json` dışındaki gövdeler reddedilir; düz HTML formuyla istek atılamaz. CORS yalnızca `APP_URL` adresine `credentials: true` ile izin verir.

Ek kurallar:
- Durum değiştiren hiçbir işlem `GET` ile yapılmaz.
- Frontend API'ye Next.js sunucusu üzerinden gider (yürütücülerin notu). Tarayıcı bu yüzden yalnızca site adresini görür; cookie o adrese yazılır ve `SameSite=Lax` yeterlidir.
- Backend'in aradaki sunucudan beklediği: tarayıcıdan gelen `Cookie` ve `Origin` başlıklarını değiştirmeden iletmesi, API'nin `Set-Cookie` yanıtını tarayıcıya aktarması ve kullanıcının IP adresini `X-Forwarded-For` ile göndermesi (bkz. 7.2.3).
- İleride tarayıcı API'ye **farklı bir alan adından doğrudan** bağlanacak olursa cookie `SameSite=None` olmak zorunda kalır; o durumda ayrıca CSRF token'ı (double submit cookie) eklenir (bkz. 13. bölüm, 13. madde).

#### 7.2.3 İstek sınırı ve gerçek IP

İki durum tek IP'ye göre saymayı yanlış yapar: kampüs Wi-Fi'sinde herkes dışarıya aynı IP'yle çıkar, ve frontend API'ye Next.js üzerinden geldiği için backend bütün istekleri o sunucunun IP'sinden görür.

Gerçek IP'nin okunması:
- Uygulamada `trust proxy` açılır ve kullanıcının IP'si `X-Forwarded-For` başlığından okunur.
- `trust proxy` **yalnızca bilinen aradaki sunucular için** açılır (`TRUST_PROXY` ortam değişkeni: aradaki sunucu sayısı ya da adresleri). `true` yapılmaz; yoksa isteyen herkes başlığı elle yazıp sınırı atlatabilir.
- Aradaki sunucu `X-Forwarded-For` göndermezse bütün kullanıcılar tek IP sayılır; bu yüzden canlıya çıkmadan önce başlığın geldiği doğrulanır.

Sayaçlar ve sınırlar:

| Endpoint | Sayaç neye göre | Sınır |
|---|---|---|
| `POST /auth/login` | IP **+ e-posta** | dakikada 10 |
| `POST /auth/register` | IP + e-posta | dakikada 5 |
| `POST /auth/forgot-password` | IP + e-posta | dakikada 3 |
| `POST /auth/forgot-password` | E-posta (IP'den bağımsız) | **saatte** 5: farklı IP'lerden tek adrese e-posta yağdırılmasın |
| `POST /auth/reset-password` | IP | dakikada 20 |
| `POST /auth/resend-verification` | Kullanıcı | dakikada 3 |
| `PATCH /me/password` | Kullanıcı | dakikada 10 (giriş sınırıyla aynı ayar: mevcut şifreyi deneme yanılmayla bulmak girişle aynı saldırıdır) |
| Yukarıdaki altısı birlikte | IP | dakikada 300; **yalnızca başarısız denemeler** sayılır (aşağıdaki karar notu) |
| `POST /auth/verify-email` | Oturum varsa kullanıcı, yoksa IP | genel sınır (aşağıdaki satır) |
| Diğer endpoint'ler | Oturum varsa kullanıcı, yoksa IP | kullanıcı başına dakikada 120, IP başına dakikada 3000 |

> **Adres başına saatlik sınırın bilinen yan etkisi:** biri bir adrese saatte 5 sıfırlama isteği atarak o kişinin şifre sıfırlamasını bir saatliğine engelleyebilir (o saat içinde gönderilmiş son bağlantı geçerli kalır). Bu, tek bir adresin gelen kutusunun sıfırlama e-postalarıyla doldurulmasını önlemenin bedeli olarak kabul edildi. Sorun yaşanırsa sınır `RATE_LIMIT_FORGOT_PASSWORD_PER_EMAIL_HOURLY` ile yükseltilir.

> **Karar (13 Aralık 2026, karar #20), IP başına toplam sayaç:** Toplam sayaca yalnızca başarısız denemeler yazılır; doğru şifreyle giren kullanıcı ortak IP'nin (kampüs, yurt) payını tüketmez. İstek gelince sayılır, yanıt başarılıysa (durum kodu 400'den küçük) sayaçtan geri düşülür; böylece aynı anda gönderilen istekler sınırı aşamaz. Üç uç her zaman sayılır: `register`, `forgot-password` ve `resend-verification`. Üçü de e-posta gönderir; `forgot-password` ayrıca adres kayıtlı olmasa da `204` döndüğü için başarısız deneme diye ayırt edilemez. Sayılmasalardı tek bir IP sınırsız hesap açabilir, birden çok hesapla doğrulama e-postasını tekrar tekrar isteyebilir ve e-posta gönderim kotasını tüketebilirdi. Sınır dolduğunda o IP'den gelen bütün denemeler (doğru şifreyle olanlar da) pencere bitene kadar reddedilir; sunucu şifreyi denemeden isteğin başarılı olacağını bilemez. Aynı kararla giriş yapmamış ziyaretçilerin IP sınırı 600'den 3000'e çıkarıldı (tanıtım standı gibi kalabalık anlar için).

- Giriş sınırı IP + e-posta ikilisine göre sayıldığı için aynı ağdaki farklı kişiler birbirini engellemez; tek bir hesaba şifre deneyen kişi yine durdurulur. E-posta, sayaç anahtarında küçük harfe çevrilmiş hâliyle kullanılır.
- Yalnızca IP'ye göre sayılan sınırlar ortak IP'ler (kampüs, yurt) düşünülerek **bilerek geniş** tutuldu; amaçları normal kullanımı değil, tek kaynaktan gelen toplu denemeyi durdurmaktır.
- Bütün sayılar ortam değişkeniyle ayarlanabilir; tanıtım günü gibi yoğun günlerde kod değişmeden yükseltilir.

### 7.3 `users` · P0 · US-01

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| GET | `/me` | Kullanıcı | Kendi profili |
| PATCH | `/me` | Kullanıcı | Ad, telefon, şehir, e-posta bildirim tercihi |
| PATCH | `/me/password` | Kullanıcı | Mevcut şifreyle şifre değiştirme; diğer cihazlardaki oturumları düşürür (bkz. 7.2.1) |
| GET | `/me/managed-communities` | Kullanıcı | Kullanıcının yönettiği topluluklar (ad, slug, renk); yönetim panelindeki topluluk seçimi için |
| DELETE | `/me` | Kullanıcı | **P1.** Hesabı silme/anonimleştirme (PRD §6 gizlilik) |

Kural: Başka kullanıcının profilini düzenleyen ya da e-postasını gösteren endpoint **yoktur**.

Hata kodu: `WRONG_CURRENT_PASSWORD`.

Ayrıntılar:
- `GET /me` ve `PATCH /me` yanıtı `/auth/me` ile aynı biçimdedir. `PATCH /me` yalnızca gönderilen alanları değiştirir; `phone` ve `city` `null` ya da boş metinle silinir. E-posta bu uçtan değiştirilemez. v1'de e-posta değiştirme yoktur; eklenirse kurallar 13.1 #11'de.
- `PATCH /me/password` gövdesi `{ currentPassword, newPassword }`; başarılıysa gövdesiz `204` döner ve yanıtla birlikte yeni oturum cookie'si gelir. Daha önce istenmiş şifre sıfırlama bağlantıları da geçersiz olur.
- `GET /me/managed-communities` yanıtı `{ "items": [{ id, slug, name, brandColor, permissions, isActive }] }` biçimindedir (`permissions`: kullanıcının o topluluktaki izinleri; panel yalnızca bunlara ait bölümleri gösterir, kontrol yine sunucudadır), ada göre sıralıdır ve sayfalanmaz. Yöneticilik `CommunityAdminGuard` ile aynı koşulla aranır; pasif topluluklar da listede yer alır. `isActive` pasif topluluğu ayırt etmek içindir (panelde "pasif" etiketi). `permissions` alanı yönetici izinleriyle (3.4) birlikte eklenecek; o zamana kadar yanıtta yer almaz.

Hesap silme (P1) nasıl çalışır:
- Kullanıcı satırı **silinmez, anonimleştirilir**: `email` rastgele ve kullanılamaz bir değere, `full_name` "Silinmiş kullanıcı"ya çevrilir; `phone`, `city` ve `password_hash` boşaltılır; `deleted_at` yazılır; `token_version` artar.
- Satır yerinde kaldığı için ona bağlı alanlar bozulmaz: `memberships.decided_by`, `announcements.author_id` ve `event_registrations.attendance_marked_by` aynı kimliği göstermeye devam eder. Bu alanların kullanıldığı yanıtlarda ad olarak "Silinmiş kullanıcı" döner; e-posta ya da başka kişisel bilgi zaten dönmüyordu.
- Kullanıcının kendi kayıtları: bekleyen başvuruları geri çekilir, üyelikleri `LEFT` olur, gelecekteki etkinlik kayıtları `CANCELLED` olur, bildirimleri silinir. **Karar (24 Aralık 2026, KAN-40):** bütün üyelik satırlarındaki `application_answers` boşaltılır (`[]`); cevapta kişiyi tanıtan bilgi olabilir. Geçmiş etkinliklerdeki kayıt ve katılım satırları sayıları bozmamak için kalır; ad olarak "Silinmiş kullanıcı" görünür.
- Bir topluluğun **son yöneticisi** olan kullanıcı hesabını silemez (`LAST_ADMIN_CANNOT_LEAVE`); önce platform yöneticisi başka bir yönetici atar.

Saklama süreleri (**karar, 26 Aralık 2026, KAN-40**; temizlik işi henüz yazılmadı):

| Veri | Süre dolunca |
|---|---|
| Karara bağlanan başvurunun cevapları | Karardan 6 ay sonra `application_answers` boşaltılır (`[]`); üyelik sürse de |
| Karara bağlanmayan başvuru (`PENDING`) | Başvuru tarihinden 6 ay sonra satır silinir |
| Reddedilen başvuru (`REJECTED`) | Karardan 6 ay sonra satır silinir |
| Biten üyelik (`LEFT`) | Ayrıldıktan 1 yıl sonra satır silinir |
| Etkinlik kaydı | Etkinlikten 1 yıl sonra `event_registrations.user_id` boşaltılır, satır sayılar için kalır. Alan boş olabilir hâle getirilir (migration); kayıt listesi `leftJoin` kullanır |
| Bildirim | 1 yıl sonra satır silinir |

### 7.4 `communities` · P0 · US-02, US-03

Herkese açık:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/communities?q=&city=&category=&page=` | Keşif listesi; yalnızca `is_active` olanlar. Yanıtta kategori başına topluluk sayısı da döner |
| GET | `/communities/:slug` | Topluluk sayfası + `viewer` bloğu (bkz. 14) |

Yönetim (`CommunityAdminGuard`):

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/overview` | Panel özeti: bekleyen başvuru sayısı, en eski başvurunun tarihi, üye sayısı, yaklaşan etkinlikler |
| GET | `/manage/:communitySlug/community` | Düzenleme formunun bilgileri; pasif toplulukta da çalışır; `COMMUNITY` izni gerekir |
| PATCH | `/manage/:communitySlug/community` | Sayfa bilgilerini ve başvuru sorularını (`applicationQuestions`) günceller; `COMMUNITY` izni gerekir |

Kurallar:
- Arama ad, şehir ve kategoriye göre yapılır (US-02).
- **Türkçe arama.** Veritabanının küçük harfe çevirmesi `İ/I/ı/i` harflerinde yanlış sonuç verir; bu yüzden arama `search_text` sütunu üzerinden yapılır. `normalizeSearch()` hem saklanan metne hem aranan metne aynı şekilde uygulanır: (1) `toLocaleLowerCase('tr-TR')` ile küçük harf (`İ→i`, `I→ı`), (2) `ı→i`, `ş→s`, `ğ→g`, `ü→u`, `ö→o`, `ç→c`, şapkalı harfler sade hâline, (3) baştaki ve sondaki boşluklar atılır, art arda boşluklar teke iner. Sonuç: "ISPARTA", "ısparta" ve "isparta" aynı kayıtları, "Çiçek" ve "cicek" aynı kayıtları bulur. Eşleşme `LIKE '%metin%'` ile yapılır; aranan metindeki `%`, `_` ve `\` kaçışlanır. Saklanan metin her yerde `buildCommunitySearchText()` ile üretilir. Aranan metin en fazla 100 karakterdir.
- `category` filtresi kategori anahtarıyla, `city` filtresi il adıyla yapılır (ikisi de `/meta` listesinden). Listede olmayan değer `400` döner; boş bırakılan filtre (`?city=`) yok sayılır.
- **Sıralama.** Üye sayısı çok olan önce gelir; eşitlikte ad, Türkçe alfabeye göre.
- **Kategori sayıları.** Liste yanıtının `meta` bloğunda `categoryCounts` döner: `{ "teknoloji": 12, "kariyer": 4, ... }`. Sayılar aktif toplulukları sayar; `q` ve `city` filtreleri uygulanır, `category` filtresi uygulanmaz (seçili kategori değişse de diğerlerinin sayısı görünsün diye). Sıfır olan kategoriler de `0` olarak döner.
- **Liste öğeleri.** Her öğede `name`, `slug`, `shortDescription`, `city`, `category`, `brandColor`, `memberCount` ve oturum varsa `viewer: { membershipStatus, role }` bulunur. `viewer` sayfadaki tüm topluluklar için **tek toplu sorguyla** hesaplanır; öğe başına ayrı sorgu atılmaz (bkz. 14.3).
- `slug` ve `name` yönetici tarafından değiştirilemez; yalnızca platform yöneticisi değiştirir.
- Yanıtta üye **sayısı** döner, üye listesi dönmez.
- **Topluluk sayfası yanıtı:** `id`, `slug`, `name`, `shortDescription`, `description`, `city`, `category` (anahtar), `coverImageUrl`, `brandColor`, `audience`, `joinCondition`, `meetingFrequency`, `memberCount`, `applicationQuestions`, `viewer`. Pasif topluluk, yöneticisi dahil herkese `404` döner (yöneticisi paneli kullanır).
- **Panel özeti yanıtı:** `{ memberCount, applications: { pendingCount, oldestPendingAppliedAt } | null, upcomingEvents: [{ slug, title, startsAt, status }] | null }`. `applications` yalnızca `MEMBERS`, `upcomingEvents` yalnızca `EVENTS` izni olan yöneticiye dolu döner; izni yoksa `null`. Yaklaşan etkinlikler: bitmemiş ve iptal edilmemiş (taslaklar dahil) en yakın 5 etkinlik.
- **`PATCH /manage/:communitySlug/community`** yalnızca gönderilen alanları değiştirir: `shortDescription` (1–160 karakter, tek satır), `description` (1–3000 karakter, çok satırlı olabilir), `city`, `category`, `brandColor`, `audience`, `joinCondition`, `meetingFrequency` (her biri en fazla 120 karakter; `null` ya da boş metin siler) ve `applicationQuestions`. `coverImageUrl` yükleme yöntemi belli olana kadar (13. bölüm, 9. madde) bu endpoint'te yoktur. Yanıt, düzenlenebilen bu alanların hepsinin son hâlidir. `GET /manage/:communitySlug/community` aynı biçimi döner: herkese açık sayfa pasif toplulukta `404` verdiği için panel formu oradan doldurulmaz.
- **Başvuru soruları** (karar #1): `applicationQuestions` 0 ile 5 arasında sorudan oluşur; 0 soru seçen topluluk başvuruda hiçbir şey sormaz. Soru metni boş olamaz, en fazla 200 karakterdir. Sorular herkese açık topluluk yanıtında döner (başvuru formu için). Soru değiştirmek, bekleyen başvuruların cevaplarına dokunmaz. Güncellemede gövde `[{ id?, text }]` biçimindedir ve listenin tamamının yerine geçer: `id` var olan bir soruyla eşleşiyorsa o soru düzenlenmiş sayılır ve kimliğini korur; `id` yoksa ya da eşleşmiyorsa soru yenidir ve kimliğini sunucu verir.

### 7.5 `memberships` · P0 · US-04, US-05, US-11

Kullanıcı:

| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/communities/:slug/applications` | Başvuru yapar (`PENDING`); gövde `{ answers: [{ questionId, answer }] }` |
| DELETE | `/communities/:slug/applications/mine` | Bekleyen başvurusunu geri çeker |
| DELETE | `/communities/:slug/membership` | Topluluktan ayrılır (`LEFT`) |
| GET | `/me/memberships` | Tüm topluluklardaki durumları (Hesabım); her öğede topluluğun adı, slug'ı, rengi, `isActive`, `status`, `role`, `appliedAt` |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/applications?status=PENDING` | Başvuru listesi; başvuru tarihi ve kullanıcı adıyla |
| POST | `/manage/:communitySlug/applications/:id/approve` | Kabul |
| POST | `/manage/:communitySlug/applications/:id/reject` | Ret |
| GET | `/manage/:communitySlug/members?q=&role=&sort=&page=` | Üye listesi; adda arama, rol süzgeci ve sayılar (`MEMBERS` ya da `ADMINS` izni) |
| DELETE | `/manage/:communitySlug/members/:id` | **P1.** Üyeyi çıkarma |
| GET | `/manage/:communitySlug/admins` | Yöneticiler, izinleri ve her izni kimin verdiği (her yöneticiye açık) |
| POST | `/manage/:communitySlug/members/:id/admin` | Üyeyi yönetici yapar; gövde `{ permissions: [...] }` (`ADMINS` izni) |
| POST | `/manage/:communitySlug/admins/:id/permissions` | Yöneticiye izin verir; gövde `{ permissions: [...] }` (`ADMINS` izni) |
| DELETE | `/manage/:communitySlug/admins/:id/permissions/:permission` | Kendi verdiği izni geri alır; veren artık yönetici değilse `ADMINS` izni olan yönetici geri alır (3.4). Kendi iznini bırakmak için `:id` kendi kimliğidir |
| DELETE | `/manage/:communitySlug/admins/me` | Kendi yöneticiliğini bırakır (üye olarak kalır) |

Kurallar:
- Başvuru için giriş ve **doğrulanmış e-posta** gerekir; doğrulanmamışsa `403 EMAIL_NOT_VERIFIED` (karar #11). Zaten `PENDING` ya da `APPROVED` kaydı varsa `409`.
- Topluluğun sorusu varsa hepsi cevaplanır (karar #1: sorular zorunlu). Cevap sayısı ve `questionId` değerleri topluluğun **o anki** sorularıyla birebir eşleşmeli, her cevap 1–1000 karakter olmalı; değilse `400 VALIDATION_ERROR`. Sorusu olmayan toplulukta `answers` boş dizidir.
- Karar yalnızca `PENDING` başvuruya verilir; ikinci kez işlenemez (koşullu güncelleme).
- Karar verildiğinde **aynı transaction içinde** bildirim oluşturulur.
- Topluluğun **son yöneticisi** ayrılamaz.
- Yöneticiye başvuranın adı ve başvuru cevapları gösterilir; e-posta ve telefon gösterilmez (karar #6). Cevaplar kişisel veridir: yalnızca o topluluğun `MEMBERS` iznine sahip yöneticilerine ve başvuran kişinin kendisine döner.
- Yönetici işlemlerinin kuralları 3.4'te.
- **Karar yanıtı:** kabul ve ret `200` ile başvurunun son hâlini döner (liste öğesiyle aynı biçim). Karar verilmiş başvuru `409 APPLICATION_ALREADY_DECIDED`; geri çekilmiş, olmayan ya da başka topluluğa ait başvuru `404`.
- **Yönetici listesi:** `{ items: [{ id, fullName, isMe, permissions: [{ permission, source, grantedBy }] }] }`; ada göre sıralı, sayfalanmaz. `id` üyelik kimliğidir (üye listesindekiyle aynı). `source`: `PLATFORM` (platform verdi), `ADMIN` (veren hâlâ yönetici; `grantedBy` onun listedeki `id` değeri) ya da `FORMER_ADMIN` (veren artık yönetici değil). Üyeyi yönetici yapma ve izin verme `200` ile bu listeyi, iki silme endpoint'i `204` döner. Zaten sahip olunan izni vermek hata değildir; izni kimin verdiği değişmez, bildirim oluşmaz.
- Yönetici topluluktan ayrılınca yöneticiliği de bittiği için kendisine ve kalan yöneticilere `ADMIN_PERMISSIONS_CHANGED` bildirimi oluşur (3.4).
- **Başvuru yanıtı** `viewer` bloğuyla aynı biçimdedir: `{ membershipStatus, role, appliedAt }` (bkz. 14.1). Pasif topluluğa başvuru `404` döner.
- **Geri çekilen başvurunun satırı silinir**; kullanıcı yeniden başvurabilir. Satır silindiği için kullanıcının o topluluktaki bir önceki satırı geçerli olur: ilk kez başvurup geri çeken `viewer` bloğunda `NONE`, daha önce reddedilmiş olan yine `REJECTED` görür (arayüz "daha önce reddedildin, yeniden başvurabilirsin" diyebilir). Gerekçe: geri çekilen başvurunun cevapları kişisel veridir, saklanması için neden yok; ayrıca "başvur, geri çek" döngüsü tabloyu büyütmez. Silme koşulu `status = 'PENDING'` olduğu için karar verilmiş başvuru ya da onaylı üyelik bu yolla silinemez. Geri çekme ve ayrılma `204` döner; bekleyen başvuru ya da onaylı üyelik yoksa `404`.
- **Yönetici ayrılırken** rolü `MEMBER` olur ve izin satırları silinir. Yönetici kadrosunu değiştiren işlemler topluluk satırını kilitler (`SELECT ... FOR NO KEY UPDATE`); aynı anda ayrılmak isteyen son iki yöneticiden yalnızca biri ayrılabilir. Sıradan üyenin ayrılması kilit almaz. **Yönetici atama, izin verme ve geri alma, yöneticiliği alma ve hesap silme de aynı kilidi kullanmak zorundadır**; yoksa son yönetici kuralları yarış durumunda delinir.
- **Ayrılmada hata önceliği:** topluluğun tek yöneticisi ayrılmak isterse `LAST_ADMIN_CANNOT_LEAVE` döner (bu kişi `ADMINS` iznine sahip olsa da). Başka yönetici var ama `ADMINS` izni yalnızca ayrılmak isteyendeyse `LAST_ADMIN_MANAGER` döner. İkisi de `409`'dur.
- **Başvuruda kontrol sırası:** e-posta doğrulaması → topluluk → "zaten başvurusu ya da üyeliği var mı" (`409`) → cevapların sorularla eşleşmesi (`400`).
- **`GET /me/memberships`** sayfalanır, en yeni başvuru önce gelir. Topluluk başına kullanıcının **en son** satırı döner; ayrıldığı topluluklar listede yer almaz. Pasif topluluktaki üyelik de listelenir; sayfası `404` döndüğü için öğedeki `community.isActive` ile ayırt edilir.
- **Üye listesi öğesi:** `{ id, fullName, role, joinedAt }`; ada göre sıralı, sayfalı. `id` üyelik kimliğidir (üyeyle ilgili yönetim işlemlerinde yolda kullanılır). E-posta ve telefon dönmez.
- **Üye listesi süzgeçleri:** `q` üyenin adında arar (7.4'teki Türkçe arama kuralı; en fazla 100 karakter), `role` `MEMBER` ya da `ADMIN` olabilir, `sort` `name` (varsayılan) ya da `newest` (en son katılan önce) olabilir. Boş bırakılan parametre (`?sort=`) gönderilmemiş sayılır. Kişi adının normalize edilmiş hâli saklanmaz; aynı kural sorguda uygulanır (`normalizeSearchSql()`).
- **Üye sayıları:** liste yanıtında `counts: { members, admins, joinedThisMonth }` döner. Sayılar topluluğun bütün üyelerine aittir; arama, süzgeç ve sayfadan etkilenmez. Ay, Türkiye saatiyle başlar.
- **Başvuru listesi öğesi:** `{ id, status, appliedAt, decidedAt, applicant: { fullName }, answers: [{ questionId, question, answer }] }`. `status` süzgeci `PENDING` (varsayılan), `APPROVED` ya da `REJECTED` olabilir; bekleyenlerde en eski, diğerlerinde en yeni başvuru önce gelir.

Hata kodları: `MEMBERSHIP_ALREADY_PENDING`, `MEMBERSHIP_ALREADY_MEMBER`, `APPLICATION_ALREADY_DECIDED`, `LAST_ADMIN_CANNOT_LEAVE`, `EMAIL_NOT_VERIFIED`, `COMMUNITY_PERMISSION_REQUIRED`, `PERMISSION_NOT_GRANTABLE`, `LAST_ADMIN_MANAGER`.

### 7.6 `announcements` · P0 · US-06

| Metot | Yol | Kim | Açıklama |
|---|---|---|---|
| GET | `/communities/:slug/announcements` | Herkes | Ziyaretçi: yalnızca `PUBLIC`. Onaylı üye: hepsi. Sayfalı, en yeni önce |
| GET | `/manage/:communitySlug/announcements` | Yönetici | Yayından kaldırılanlar dahil |
| GET | `/manage/:communitySlug/announcements/:id` | Yönetici | Tek duyuru (düzenleme formu için) |
| POST | `/manage/:communitySlug/announcements` | Yönetici | Yayımlar |
| PATCH | `/manage/:communitySlug/announcements/:id` | Yönetici | Günceller |
| POST | `/manage/:communitySlug/announcements/:id/unpublish` | Yönetici | Yayından kaldırır |
| POST | `/manage/:communitySlug/announcements/:id/publish` | Yönetici | Yeniden yayımlar |

Kurallar:
- `UNPUBLISHED` duyuru ziyaretçi ve üye görünümünde **hiç dönmez**.
- `MEMBERS_ONLY` duyurunun başlığı ve içeriği ziyaretçiye **dönmez**. Onaylı üye olmayan herkes (bekleyen, reddedilmiş, ayrılmış dahil) ziyaretçi gibidir.
- `membersOnlyCount`: o kişiden **gizlenen** üyelere özel duyuru sayısı; `items` ve `meta` ile yan yana döner. Onaylı üyede 0'dır. `meta.total` gizlenenleri saymaz. Frontend bu sayıyla "üyelere özel N duyuru" kartını gösterir.
- Herkese açık öğe: `{ id, title, content, visibility, publishedAt }`. Yazanın adı dönmez (karar #15). Yönetim öğesinde ek olarak `status`, `createdAt`, `updatedAt` bulunur.
- Yönetim uçlarının hepsi `ANNOUNCEMENTS` izni ister. Duyuru `id` **ve** topluluk kimliğiyle aranır; başka topluluğun duyurusu ya da biçimi bozuk kimlik `404` döner.
- `title` (en fazla 160), `content` (en fazla 4000, çok satırlı) ve `visibility` zorunludur. `visibility` için varsayılan yoktur: alan unutulursa üyelere özel duyuru herkese açılmasın diye `400 VALIDATION_ERROR`.
- Taslak yoktur; oluşturulan duyuru hemen yayımlanır. Silme ucu da yoktur, yayından kaldırılır.
- Yayımlama ve yayından kaldırma ikinci kez çağrılınca değişiklik yapmadan döner. Yeniden yayımlanan duyuru `published_at` değerini **korur**, listenin başına çıkmaz. Yayından kaldırılmış duyuru düzenlenebilir.
- Duyurular bildirim ya da e-posta üretmez (bildirim türleri 7.9'da).

### 7.7 `events` · P0 · US-02, US-07

Herkese açık:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/events?q=&city=&from=&to=&page=` | `from`/`to` yoksa: yaklaşan, yayımlanmış etkinlikler (keşif). `from`/`to` varsa: o aralıktaki etkinlikler (ajanda; kurallar aşağıda) |
| GET | `/events/:slug` | Etkinlik sayfası + `viewer` bloğu |
| GET | `/events/:slug/calendar.ics` | Etkinliği takvime eklemek için .ics dosyası |
| GET | `/communities/:slug/events?when=upcoming\|past` | Topluluğun etkinlikleri; iptal edilenler dahil |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/events` | Taslaklar dahil |
| GET | `/manage/:communitySlug/events/:id` | Tek etkinlik (düzenleme formu için) |
| POST | `/manage/:communitySlug/events` | Oluşturur (`DRAFT` ya da `PUBLISHED`) |
| PATCH | `/manage/:communitySlug/events/:id` | Günceller |
| POST | `/manage/:communitySlug/events/:id/publish` | Taslağı yayımlar |
| POST | `/manage/:communitySlug/events/:id/cancel` | İptal eder |

Kurallar:
- `DRAFT` etkinlik yalnızca yönetim endpoint'lerinde görünür.
- İptal edilen etkinlik **silinmez**; listelerde `CANCELLED` durumuyla kalır (US-07). Etkinlik silme endpoint'i yoktur (taslak hariç, P1).
- Yönetim uçlarının hepsi `EVENTS` izni ister. Etkinlik `id` **ve** topluluk kimliğiyle aranır; başka topluluğun etkinliği ya da biçimi bozuk kimlik `404` döner.
- Slug başlıktan + 4 karakterlik rastgele ekten üretilir ve başlık değişse de **değişmez** (paylaşılmış bağlantı bozulmasın).
- Yüz yüze etkinlikte `locationText`, çevrim içi etkinlikte `onlineUrl` (yalnızca `https://`) zorunludur; eksikse `400 VALIDATION_ERROR`. Diğer türün alanı boşaltılır.
- `bring` ("Yanına alman gerekenler") ve `program` isteğe bağlıdır; oluştururken ve güncellerken gönderilebilir, `PATCH`'te `null` ile silinir. Kurallar (aksi `400 VALIDATION_ERROR`):
  - `bring`: tek satır, en fazla 200 karakter; boş metin `null` olur.
  - `program`: en fazla 20 adım; `time` 24 saat biçiminde `HH:MM` ve **kesin artan** (eşit saat reddedilir), `text` 1–120 karakter. Gönderilen liste programın tamamının yerine geçer; boş liste `null` olur. Saatler etkinliğin yerel saatidir (Europe/Istanbul) ve etkinliğin başlangıç-bitişiyle karşılaştırılmaz.
  - Açıklama gibi herkese açıktır (`MEMBERS_ONLY` etkinlikte de): `GET /events/:slug` ve yönetim yanıtlarında döner, liste öğelerinde dönmez. `search_text`'e girmez.
- Yayımlama: yalnızca taslak; başlangıcı geçmişse ya da son kayıt anı geçmişse `400 INVALID_DATE_RANGE` (önce düzeltilir). Oluştururken `status: PUBLISHED` gönderilirse aynı kontrol yapılır. Zaten yayımlanmışsa değişiklik yapmadan döner.
- İptal: yalnızca yayımlanmış, başlamamış etkinlik (taslak iptal edilemez, `EVENT_NOT_EDITABLE`). `cancelled_at` her zaman doldurulur; veritabanı da denetler (`CHK_events_cancelled_at`). İsteğe bağlı gerekçe (`reason`, en fazla 500 karakter) etkinlik sayfasında görünür. Zaten iptal edilmişse değişiklik yapmadan döner, bildirim ikinci kez gitmez.
- İptal edilince kayıtlı herkese `EVENT_CANCELLED` bildirimi oluşturulur.
- Yayımlanmış etkinlikte **tarih, saat ya da yer** (yer türü, adres, çevrim içi bağlantı) gerçekten değişirse kayıtlı herkese `EVENT_UPDATED` bildirimi oluşturulur; aynı değeri yeniden göndermek değişiklik sayılmaz. Başlık, açıklama, program, "yanına al" ya da kontenjan değişikliği bildirim üretmez. Bildirim, değişiklikle aynı transaction'da yazılır.
- Kapasite, mevcut aktif kayıt sayısının altına düşürülemez (`CAPACITY_BELOW_REGISTRATIONS`); kayıt sayısına **eşit** bir değere düşürülebilir. Kontrol, kayıtla aynı satır kilidi altında yapılır; böylece aynı anda gelen bir kayıt kuralı bozamaz.
- Başlamış yayımlanmış ya da iptal edilmiş etkinlik güncellenemez (`EVENT_NOT_EDITABLE`). Taslak hariç: başlangıcı geçmiş taslak yeni tarihle düzeltilebilir; yeni başlangıç her güncellemede gelecekte olmalı (`INVALID_DATE_RANGE`).
- `onlineUrl` yalnızca kayıtlı kullanıcıya ve yöneticiye döner.
- **`MEMBERS_ONLY` etkinliğin yeri** (`locationText`) yalnızca o topluluğun onaylı üyelerine, yöneticilerine ve etkinliğe kayıtlı kişiye döner (karar #4). Kayıtlı kişi kuralı, etkinlik sonradan `MEMBERS_ONLY` yapıldığında üye olmayan kayıtlının nereye gideceğini bilmesi içindir (karar, 19 Aralık 2026, PR #28). Diğer üye olmayana ve ziyaretçiye alan `null` döner; tekil yanıt ve bütün listeler için aynıdır. Kişiye göre değişmeyen `.ics` dosyasına `MEMBERS_ONLY` etkinliğin yeri hiç yazılmaz. Gizleme frontend'e bırakılmaz: alan yanıta hiç yazılmaz.

Tarih aralığıyla listeleme (ajanda):
- `from` ve `to` **birlikte** verilir; ikisi de UTC zaman damgasıdır (`2026-12-14T00:00:00Z`). Hafta ya da günün nerede başladığına API karışmaz; yalnızca verilen aralığa bakar.
- Dönenler: `starts_at >= from` ve `starts_at < to` olan etkinlikler (`from` dahil, `to` hariç), `starts_at` sırasıyla.
- **İptal edilenler ve geçmiş tarihler dahildir**: `PUBLISHED` ve `CANCELLED` etkinlikler döner, her öğe `status` taşır. `DRAFT` hiçbir zaman dönmez.
- Aralık en fazla 31 gündür; `to <= from`, eksik parametre ya da daha uzun aralık `400 INVALID_DATE_RANGE` döner. Bu kipte `limit` en fazla 100 olabilir.
- `q` ve `city` filtreleri bu kipte de çalışır.

Liste öğeleri (keşif, ajanda ve topluluğun etkinlikleri için ortak):
- Her öğede etkinlik alanlarının yanında `community: { name, slug, brandColor }` ve oturum varsa `viewer: { membershipStatus, registrationStatus }` bulunur.
- Her öğe `registrationDeadline` taşır (yoksa `null`): son kayıt anı geçmiş etkinlik listede de "Kayıt kapandı" görünebilsin (KAN-49).
- Topluluk bilgisi ve `viewer`, sayfadaki tüm etkinlikler için **tek toplu sorguyla** getirilir; öğe başına ayrı sorgu atılmaz (bkz. 14.3).
- `q` araması `search_text` üzerinden, 7.4'teki normalizasyonla yapılır.

Tarih sınırları (her yerde aynı):
- Yaklaşan: `starts_at > şimdi`. Geçmiş: `starts_at <= şimdi`.
- Oluştururken ve güncellerken: `ends_at > starts_at`, `registration_deadline <= starts_at`, `starts_at` gelecekte olmalı; aksi `400 INVALID_DATE_RANGE`.
- Kayıt açık: `şimdi < starts_at` ve (son kayıt tarihi yoksa ya da `şimdi <= registration_deadline`). Yani son kayıt anının kendisi dahildir, etkinliğin başladığı an dahil değildir.
- "Şimdi" her zaman sunucu saatidir; istekle gelen saat kullanılmaz.

Takvime ekleme (.ics) kuralları:
- Yalnızca `PUBLISHED` ve `CANCELLED` etkinlikler için döner; `DRAFT` için `404`.
- Yanıt `Content-Type: text/calendar; charset=utf-8` ve `Content-Disposition: attachment; filename="<slug>.ics"` başlıklarıyla döner.
- Dosyada tek bir `VEVENT` bulunur: `UID` (etkinlik kimliğinden üretilir, hiç değişmez), `DTSTAMP`, `DTSTART` ve `DTEND` (**UTC**, `Z` ile), `SUMMARY`, `DESCRIPTION`, `LOCATION`, `URL` (etkinlik sayfası: `APP_URL` + `/e/:slug`). İptal edilmiş etkinlikte `STATUS:CANCELLED`.
- `MEMBERS_ONLY` etkinlikte `LOCATION` satırına yer yazılmaz; dosya herkese açıktır ve kişiye göre değişmez.
- `UID` etkinlik kimliğinden üretilir ve değişmez; `SEQUENCE` son güncellenme anıdır (Unix saniyesi), her değişiklikte artar. Takvim uygulaması yeniden içe aktarılan dosyadaki tarih değişikliğini ve `STATUS:CANCELLED`'ı böylece uygular.
- **`onlineUrl` dosyaya yazılmaz.** Dosya herkese açık olduğu için çevrim içi etkinlikte konum olarak "Çevrim içi" ve etkinlik sayfasının adresi yer alır; bağlantıyı kayıtlı kullanıcı sayfadan görür.
- Metin alanları iCalendar kurallarına göre kaçışlanır (virgül, noktalı virgül, satır sonu), satırlar `CRLF` ile biter ve uzun satırlar katlanır. Bunu elle yazmak yerine küçük bir yardımcı fonksiyonda toplayın ya da hazır bir kütüphane kullanın; Türkçe karakterler bozulmamalı.
- "Google Takvim'e ekle" bağlantısı backend gerektirmez; API'de bunun için ayrı bir endpoint yoktur.

Hata kodları: `EVENT_NOT_EDITABLE`, `CAPACITY_BELOW_REGISTRATIONS`, `INVALID_DATE_RANGE`.

### 7.8 `registrations` (kayıt ve katılım) · P0 · US-08, US-09

Kullanıcı:

| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/events/:slug/registrations` | Kayıt olur; yanıt `GET /events/:slug` ile aynıdır (güncel kalan yer, `viewer`, artık görünen yer ve bağlantı) |
| DELETE | `/events/:slug/registrations/mine` | Kaydını iptal eder (`204`); aktif kaydı yoksa `404` |
| GET | `/me/registrations?when=upcoming\|past` | Kayıtları (Hesabım); etkinliğin güncel durumu ve topluluğun adı, slug'ı, rengi dahil |

Yönetim:

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/manage/:communitySlug/events/:id/registrations` | Aktif kayıtlar, ada göre: `id`, `fullName`, `registeredAt`, `attended`. Yanında `counts: { registered, attended, notAttended, unmarked }`; sayılar sayfaya değil bütün etkinliğe aittir |
| PATCH | `/manage/:communitySlug/events/:id/registrations/:regId/attendance` | `{ "attended": true \| false \| null }` |
| GET | `/manage/:communitySlug/events/:id/registrations.csv` | **P1.** CSV indirme. Ad, kayıt zamanı ve katılım yer alır. Başvuru listesi için CSV eklenirse başvuru cevapları **yer almaz** (karar, 24 Aralık 2026, KAN-40) |

Kayıt olurken sırayla kontrol edilenler (hepsi tek transaction içinde):

1. Kullanıcının e-postası doğrulanmış mı? → değilse `EMAIL_NOT_VERIFIED` (karar #11)
2. Etkinlik var mı? → taslak ya da pasif topluluğun etkinliği, sayfasındaki gibi `404`; iptal edilmişse `EVENT_NOT_OPEN`
3. Etkinlik başlamış mı, son kayıt tarihi geçmiş mi? → `REGISTRATION_CLOSED`
4. Zaten aktif kaydı var mı? → `ALREADY_REGISTERED`
5. `MEMBERS_ONLY` ise kullanıcı o topluluğun onaylı üyesi mi? → `MEMBERS_ONLY_EVENT`
6. Kapasite dolu mu? (etkinlik satırı kilitlenerek sayılır) → `EVENT_FULL`

3-6 etkinlik sayfasındaki `blockedReason` ile aynı fonksiyondan gelir (`registrationBlockedReason`), sıra da aynıdır (14.2). Üyelik, kilitten önce sorulur: kilit beklerken ikinci bir veritabanı bağlantısı istemek, kalabalık kayıtta istekleri birbirine kilitlerdi.

İç içe kimlik kontrolü (yönetim endpoint'leri):
- Adreste üç kimlik vardır: `:communitySlug`, etkinlik `:id` ve kayıt `:regId`. Guard yalnızca ilkini doğrular; diğer ikisinin **zincirin devamı** olduğu serviste kontrol edilir.
- Kayıt tek sorguda şu koşullarla aranır: `registration.id = :regId` **ve** `registration.event_id = :id` **ve** `event.community_id = (communitySlug'ın topluluğu)`.
- Halkalardan biri tutmazsa `404` dönülür: kayıt başka bir etkinliğe aitse de, etkinlik başka bir topluluğa aitse de. Kaydı yalnızca `:regId` ile aramak yasaktır.
- Aynı kural kayıt listesi ve CSV için de geçerlidir (etkinlik `id` + `community_id` ile aranır). Testleri 12.2'de.

Diğer kurallar:
- İptal edip tekrar kayıt olan kullanıcı için yeni satır açılır.
- Kişi kaydını etkinlik başlayana kadar iptal edebilir; son kayıt tarihinin geçmesi ya da topluluğun pasifleşmesi engel değildir. Başladıktan sonra `REGISTRATION_CLOSED`: yoksa gelmeyen kişi kaydını silip katılım listesini bozabilirdi. İptal edilmiş etkinlikte kayıt yerinde kalır (`EVENT_NOT_OPEN`).
- `/me/registrations` yalnızca aktif kayıtları döner. Bitmemiş etkinlik `upcoming`, bitmiş olan `past` sayılır (`ends_at`): süren etkinlik "sona erdi" görünmez. Topluluk etkinlik listesi (7.7) ise başlangıca göre ayrılır.
- Kayıt listesi **yalnızca o topluluğun yöneticilerine** açıktır (US-09). Herkese açık yanıtta yalnızca kalan yer (`remainingSpots`) döner; kayıt sayısı dönmez (13. bölüm #23).
- Katılım, etkinlik gününün başından (Europe/Istanbul) itibaren işaretlenir ve sonradan düzeltilebilir; yoklama çoğu zaman kapıda, etkinlik başlamadan alınır. Daha önce ve iptal edilmiş etkinlikte `ATTENDANCE_NOT_OPEN`, iptal edilmiş kayıtta `REGISTRATION_NOT_ACTIVE`.
- Etkinlik iptal edilince kayıt satırlarına dokunulmaz; `/me/registrations` yanıtı etkinliğin `CANCELLED` durumunu da taşır, böylece durum belirsiz kalmaz (US-08).

Hata kodları: `EMAIL_NOT_VERIFIED`, `EVENT_NOT_OPEN`, `REGISTRATION_CLOSED`, `MEMBERS_ONLY_EVENT`, `ALREADY_REGISTERED`, `EVENT_FULL`, `REGISTRATION_NOT_ACTIVE`, `ATTENDANCE_NOT_OPEN`.

### 7.9 `notifications` (platform içi + e-posta) · P0 · US-10

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/me/notifications?page=` | En yeni önce |
| GET | `/me/notifications/unread-count` | Zil ikonundaki sayı |
| POST | `/me/notifications/:id/read` | Okundu işaretler |
| POST | `/me/notifications/read-all` | Hepsini okundu işaretler |

Kurallar:
- Kullanıcı yalnızca **kendi** bildirimlerini görür ve işaretler.
- Her bildirimde `type`, `createdAt`, `readAt`, `communityName`, `communitySlug` ve etkinlikle ilgiliyse `eventTitle`, `eventSlug` döner. Ad ve başlık saklanmaz; okuma anında ilişkili kayıtlardan, sayfa için tek sorguyla getirilir.
- Bildirimi başka modüller oluşturur (bkz. bölüm 8). Silinmiş hesaba bildirim yazılmaz.
- `unread-count` yanıtı `{ "count": 3 }`; iki işaretleme ucu `204` döner. Zaten okunmuş bildirimi yeniden işaretlemek okunma tarihini değiştirmez. Başkasının bildirimi ya da biçimsiz kimlik `404` döner.

E-posta gönderimi:
- Her bildirim iki kanaldan gider: platform içi kayıt **ve** e-posta. Beş tür için de geçerlidir: üyelik kabul, üyelik ret, etkinlik iptali, etkinlikte tarih/yer değişikliği ve yönetici izinlerinde değişiklik.
- **Karar (16 Aralık 2026):** Yönetici izni değişikliği de e-posta üretir; hesabı çalınan yönetici siteye girmese de fark edebilsin. E-posta hangi iznin ya da kimin izninin değiştiğini yazmaz (3.4); topluluk adı, sayfa bağlantısı ve "bu değişikliği beklemiyorsan şifreni değiştir" uyarısı içerir.
- **Karar (16 Aralık 2026):** Etkinlik iptali e-postasına iptal gerekçesi yazılmaz; gerekçe yalnızca etkinlik sayfasında görünür. Gerekçe serbest metindir, içine kişisel bilgi yazılabilir ve giden e-posta geri alınamaz.
- Doğrulanmamış adrese e-posta gitmez (13.1, #11): satır `SKIPPED` yazılır. Gönderim anında da bakılır; kullanıcı bu arada e-posta bildirimini kapattıysa ya da hesabını sildiyse satır `SKIPPED` olur.
- **E-posta isteğin içinde gönderilmez.** Bildirim satırı `email_status = PENDING` olarak yazılır; arka planda çalışan zamanlanmış iş (dakikada bir) bekleyenleri alır, gönderir ve `SENT` yapar. Böylece e-posta sunucusu yavaş ya da kapalıyken yöneticinin "onayla" isteği beklemez ve hata vermez.
- Gönderim başarısız olursa `email_attempts` artar; 3 denemeden sonra `FAILED` olur ve loglanır. Platform içi bildirim bundan etkilenmez.
- Kullanıcı `email_notifications_enabled = false` yaptıysa satır `SKIPPED` olarak yazılır.
- Aynı bildirim için e-posta **bir kez** gider: iş, satırı gönderimden önce kilitleyerek alır (aynı anda iki kopya çalışsa bile çift gönderim olmaz).
- E-posta metni Türkçedir ve bildirimle aynı kuralı izler: başka kullanıcıya ait bilgi içermez. İçinde ilgili topluluk ya da etkinlik sayfasına bağlantı bulunur (adresler 7.13'te). Bildirim ayarları sayfasına giden bağlantı, o sayfanın adresi iletilince eklenir (bkz. 13. bölüm, 14. madde).
- 100 kişilik bir etkinlik iptalinde 100 satır oluşur; iş bunları **birer birer**, her satırı kendi kısa transaction'ında kilitleyerek gönderir. Böylece posta sunucusu yavaşken yalnızca o an gönderilen satır kilitli kalır; diğer kullanıcıların "okundu" istekleri beklemez.
- Uygulama kapanırken süren gönderim bitirilir, yeni satır alınmaz.

### 7.10 `platform` · P0 · US-03

Hepsi `PlatformAdminGuard` ile korunur.

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/platform/communities?q=&isActive=&page=` | Tüm topluluklar (pasifler dahil) |
| GET | `/platform/communities/:id` | Tek topluluk; paneldeki ayrıntı sayfası için |
| POST | `/platform/communities` | Topluluk açar + ilk yöneticiyi atar |
| PATCH | `/platform/communities/:id` | Ad, slug, aktif/pasif |
| POST | `/platform/communities/:id/admins` | E-postayla yönetici ekler |
| DELETE | `/platform/communities/:id/admins/:userId` | Yöneticiliği alır (üye olarak kalır) |
| DELETE | `/platform/communities/:id/admins/:userId/permissions/:permission` | Tek bir izni geri alır (3.4, karar #21) |

Kurallar:
- Topluluk açma ve ilk yöneticinin `memberships` kaydı (`APPROVED`, `ADMIN`) **tek transaction** içinde oluşturulur. Yöneticisiz topluluk oluşamaz.
- İlk yönetici, kayıtlı bir kullanıcının e-postasıyla seçilir. Kullanıcı yoksa (ya da hesabı silinmişse) `USER_NOT_FOUND`, e-postası doğrulanmamışsa `403 EMAIL_NOT_VERIFIED`: doğrulanmamış hesap yönetici yapılmaz (3.4), yoksa başkasının adresiyle kayıt olan biri topluluğu ele geçirebilirdi. İki durumda da topluluk oluşmaz.
- Topluluğun son yöneticisinin yetkisi alınamaz (`LAST_ADMIN_CANNOT_BE_REMOVED`).
- Platform yöneticisinin atadığı yönetici **bütün izinlerle** başlar; bu izinlerin `granted_by` alanı boştur ve yalnızca platform yöneticisi geri alabilir (bkz. 3.4). İzni veren yönetici ayrıldıysa ve toplulukta `ADMINS` iznine sahip başka yönetici yoksa, o izni de platform yöneticisi geri alır (karar #21). Topluluktaki bir yöneticinin geri alabileceği izin için istek `403 PERMISSION_NOT_GRANTABLE` döner. Platform yöneticisi bir yöneticinin yöneticiliğini aldığında, `ADMINS` iznine sahip başka yönetici kalmıyorsa istek `409 LAST_ADMIN_MANAGER` döner.
- Slug başka toplulukta kullanılıyorsa `COMMUNITY_SLUG_TAKEN`.
- İlk platform yöneticisi seed komutuyla, ortam değişkenindeki e-postadan oluşturulur.
- **Topluluk açma gövdesi:** `name` (1–120 karakter), `slug` (en fazla 80 karakter; küçük harf, rakam ve tek tire), `shortDescription` (1–160), `city`, `category` ve `adminEmail` zorunlu; `description` (en fazla 3000; gönderilmezse kısa tanıtımla başlar) ve `brandColor` (gönderilmezse sunucu atar) isteğe bağlıdır. Topluluk hemen aktiftir; sayfanın geri kalanını ilk yönetici kendi panelinden tamamlar. Yanıt `201` ve topluluk öğesidir.
- **Topluluk öğesi** (liste, tek topluluk, açma ve güncelleme yanıtı aynıdır): `{ id, name, slug, shortDescription, city, category, isActive, admins: [{ userId, fullName, permissions: [{ permission, source }] }] }` (`source` için bkz. 7.5). `userId` kullanıcı kimliğidir (üyelik kimliği değil) ve yönetici çıkarma adresinde kullanılır. Yöneticinin e-postası dönmez; başvuru, üye ve kayıt bilgisi burada hiç yer almaz (3.1).
- **Yönetici ekleme** gövdesi `{ email }`. Kişinin topluluğa üye olması gerekmez: üye değilse onaylı üyeliği de oluşur, bekleyen başvurusu varsa kabul edilmiş sayılır (başvuru kabul bildirimi de gider). Hesap kuralları topluluk açmadaki gibidir; kişi zaten yöneticiyse `409 MEMBERSHIP_ALREADY_ADMIN`. Ekleme, çıkarma ve izin geri alma `200` ile topluluk öğesini döner; hepsi ve topluluk açma, ilgili kişiye ve bütün yöneticilere bildirim yazar (3.4).
- **Liste** ada göre sıralı (Türkçe alfabe) ve sayfalıdır. `q` ad, şehir, kategori ve adreste arar (7.4'teki Türkçe arama kuralıyla); `isActive=true|false` süzer. `meta.statusCounts: { active, passive }` aramaya uyar, `isActive` süzgecine uymaz.
- **`PATCH`** yalnızca gönderilen alanları (`name`, `slug`, `isActive`) değiştirir; `null` kabul edilmez. Adres değişince eski adres `404` döner, yönlendirme yapılmaz. Sayfanın içeriğini platform yöneticisi değiştiremez; onu topluluğun yöneticisi düzenler (7.4).

### 7.11 `meta` · P0

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/meta` | Şehir listesi (81 il), kategori listesi ve renk listesi |

Listeler backend kodunda sabit tutulur ve yalnızca bu endpoint üzerinden sunulur.

Kategoriler (`{ key, label }` olarak döner; veritabanında ve filtrelerde `key` kullanılır):

| key | label |
|---|---|
| `teknoloji` | Teknoloji |
| `sanat-kultur` | Sanat ve kültür |
| `spor-doga` | Spor ve doğa |
| `sosyal-sorumluluk` | Sosyal sorumluluk |
| `kariyer` | Kariyer |
| `denizcilik` | Denizcilik |

Renkler (`brandColor` için izinli değerler): `pink`, `peach`, `sage`, `butter`, `lilac`, `coral`, `mint`, `sand`.

Listede olmayan kategori ya da renk gönderilirse `400 VALIDATION_ERROR` döner.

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
- Gönderim SMTP ile yapılır; sağlayıcı ortam değişkenleriyle değişir, koda gömülmez: `MAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_URL` (e-postalardaki bağlantılar için).
- **E-posta ve .ics içindeki bağlantılar** site adreslerine gider; `APP_URL` ile aşağıdaki yollar birleştirilerek üretilir:

| Bağlantı | Yol | Kullanıldığı yer |
|---|---|---|
| Kulüp (topluluk) sayfası | `/k/:slug` | Üyelik kabul ve ret e-postaları |
| Etkinlik sayfası | `/e/:slug` | Etkinlik iptal ve güncelleme e-postaları, `.ics` dosyasındaki `URL` |
| Şifre sıfırlama | `/sifre-sifirla?token=...` | Şifre sıfırlama e-postası |
| E-posta doğrulama | `/eposta-dogrula?token=...` (kesin, 13 Aralık 2026) | Doğrulama e-postası |
| Bildirim ayarları | Adres bekleniyor (bkz. 13. bölüm, 14. madde) | Bildirim e-postalarının altı |

- Yollar kodda tek bir dosyada sabit tutulur (`config/app-links.ts`); adres değişirse tek yerden düzeltilir.
- **Token taşıyan sayfalar** (`/sifre-sifirla`, `/eposta-dogrula`) için frontend kuralları: sayfa token'ı okuduktan hemen sonra adres çubuğundan siler (tarayıcı geçmişinde kalmasın); bu sayfalarda dış kaynak (analitik, dış font, harici script) yüklenmez ve `Referrer-Policy: no-referrer` gönderilir, böylece token `Referer` başlığıyla üçüncü taraflara sızmaz.
- E-postaların nasıl iletileceği `MAIL_TRANSPORT` ile seçilir: `smtp` (varsayılan; `SMTP_HOST` zorunlu) ya da `console` (e-posta gönderilmez, içeriği konsola yazılır; yalnızca geliştirme ve test). Konsol aktarımı kendiliğinden seçilmez: canlıda `NODE_ENV` unutulsa bile sıfırlama bağlantıları loga düşmez. Canlıda `console` seçilemez ve `MAIL_FROM` zorunludur.
- Gönderim hatası loglanırken hatanın mesajı yazılmaz, yalnızca kodları yazılır: posta sunucusunun mesajı alıcı adresini içerebilir.
- **Geliştirmede** `docker-compose.yml`'a Mailpit servisi eklenir (sahte posta kutusu): gönderilen e-postalar gerçek adrese gitmez, tarayıcıdan görüntülenir.
- **Testlerde** gerçek gönderim yapılmaz; `MailService` sahte sürümle değiştirilir ve "şu adrese şu şablon gönderildi" diye kontrol edilir.
- Şablonlar (Türkçe): `password-reset`, `email-verification`, `membership-approved`, `membership-rejected`, `event-cancelled`, `event-updated`. Düz metin + sade HTML.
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
notifyAdminPermissionsChanged(tx, { communityId, userId }): Promise<void>  // ilgili kişiye ve bütün yöneticilere (3.4)
```

`tx` çağıranın transaction'ına ait `EntityManager`'dır; bildirim, kararla birlikte ya hep ya hiç yazılır. Servis `NotificationsModule`'dedir; kullanan modül `imports: [NotificationsModule]` ekler.

- `notifyAdminPermissionsChanged`: `userId` yönetici yapılan, izni değişen ya da yöneticiliği bırakan kişidir. O kişiye ve o anda topluluğun onaylı yöneticisi olan herkese (değişikliği yapan dahil) birer satır yazılır. Bu yüzden değişiklik yazıldıktan **sonra**, aynı transaction'da çağrılır; yeni yönetici de böylece listede sayılır.

### 8.2 `MembershipsService` (sahibi: Ahmet, çağıran: Sefa)

```ts
isApprovedMember(userId, communityId): Promise<boolean>
getViewerState(userId | null, communityId): Promise<{ membershipStatus, role, appliedAt }>
getViewerStates(userId | null, communityIds[]): Promise<Map<communityId, { membershipStatus, role, appliedAt }>>
```

`getViewerStates` liste yanıtları içindir: sayfadaki tüm topluluklar için tek sorgu atar.

Sefa bunları `MEMBERS_ONLY` etkinlik kaydında ve üyelere özel duyuru filtresinde kullanır.

### 8.3 `MailService` (sahibi: Sefa, çağıran: Ahmet ve Sefa)

İmzası 7.13'te. Ahmet şifre sıfırlamada ve e-posta doğrulamada kullanır.

> **Not (12 Aralık 2026):** Şifre sıfırlama bu servise bağlı olduğu için `mail` modülünün ilk sürümünü (SMTP gönderimi, şablon altyapısı, `password-reset` ve `email-verification` şablonları) Ahmet, şifre sıfırlamayla aynı dalda yazdı. Bildirim şablonları (`membership-approved` vb.) ve Mailpit servisi Sefa'nın dallarında eklenecek.

### 8.4 Ortak kullanılan guard ve decorator'lar (sahibi: Ahmet)

`JwtAuthGuard`, `OptionalJwtAuthGuard`, `CommunityAdminGuard`, `@RequireCommunityPermission(...)`, `@AnyCommunityAdmin()`, `@CurrentUser()`, `@CurrentCommunity()`, `@CurrentPermissions()`. Bunlar Aşama 1'in **ilk işi**dir, çünkü Sefa'nın yönetim endpoint'leri bunlara bağlı.

---

## 9. İş bölümü (Kesin)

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
- [ ] `chore/backend-iskeleti` — Ahmet: `backend/` altında NestJS, `config`, TypeORM bağlantısı, tüm entity'ler ve ilk migration (bölüm 5'teki tablolar ve indeksler); ESLint, test veritabanı kurulumu, ilk testler ve backend CI iş akışı (bkz. 11.4)
- [ ] Entity'lerin birlikte gözden geçirilmesi (iskelet PR'ının incelemesinde)
- [ ] `chore/backend-altyapi` — Sefa: `docker-compose.yml`'a `backend` ve Mailpit servisleri, `.env.example`, `health`, Swagger, seed komutu (platform yöneticisi + 2 örnek topluluk), `meta`

**Bitti sayılır:** `docker compose up` ile API ayağa kalkıyor, `/api/v1/health` yanıt veriyor; CI'da lint, derleme ve testler geçiyor.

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
- Türler: `feature/`, `fix/`, `docs/`, `chore/`, `refactor/`, `test/`, `ci/`.
- PRD'deki bir kullanıcı hikâyesine bağlı işte numara yazılır. Dal birden fazla hikâyeyi kapsıyorsa **ana hikâyenin** numarası kullanılır; diğerleri issue ve PR açıklamasında belirtilir.
- `main`'e doğrudan push yoktur; birleştirmeyi proje yürütücüleri yapar.
- Dal kısa ömürlüdür; PR birleşince silinir.

### 11.2 Bir işin baştan sona akışı

1. **Issue aç** ("Özellik / kullanıcı hikâyesi" şablonuyla) ve kendine ata.
2. Güncel `main`'den dal aç:

```bash
git checkout main
git pull
git checkout -b feature/us-04-uyelik
```

3. Küçük, anlamlı commit'lerle çalış. Commit mesajları Conventional Commits biçiminde ve Türkçe: `feat: üyelik başvuru API'si eklendi`.
4. Dalı gönder ve `main`'e PR aç:

```bash
git push -u origin feature/us-04-uyelik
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
| `chore/backend-iskeleti` | `backend/` altında NestJS, `config`, TypeORM bağlantısı, tüm entity'ler, ilk migration; ESLint, test veritabanı, ilk testler ve backend CI iş akışı | 0 |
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

Her PR'da şunlar otomatik çalışır (`.github/workflows/ci.yml` ve `pr-title.yml`):

| Kontrol | Ne yapar | Bizim dikkat edeceğimiz |
|---|---|---|
| Repo hijyeni | `.env`, `node_modules` ve `.pdf` dosyası varsa PR'ı reddeder | Yalnızca `.env.example` commit'lenir |
| Docker ortamı | `docker compose up -d --wait` ile tüm servislerin 120 saniyede sağlıklı olmasını bekler | `backend` servisine **sağlık kontrolü** (`/api/v1/health`) tanımlanmalı; imaj derlemesi kısa tutulmalı |
| PR başlığı | Conventional Commits biçimini denetler | `feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`, `test: ...` |

**Backend kontrolleri iskelet PR'ıyla (`chore/backend-iskeleti`) birlikte gelir**, sonraya bırakılmaz. Böylece ilk koddan itibaren her PR aynı kontrollerden geçer:

| Adım | Komut | İskelet PR'ında en az ne olmalı |
|---|---|---|
| Lint | `npm run lint` | ESLint ayarı; hatasız geçmeli |
| Derleme | `npm run build` | `nest build` hatasız |
| Birim testi | `npm test` | En az bir test (ör. `normalizeSearch`) |
| e2e testi | `npm run test:e2e` | En az `/api/v1/health` testi; gerçek PostgreSQL ile (bkz. 12.3) |

Bu adımlar ayrı bir iş akışı dosyasında durur (`.github/workflows/backend.yml`); yürütücülerin `ci.yml` dosyasına dokunulmaz, çakışma çıkmaz. İş akışı yalnızca `backend/` altında değişiklik olan PR'larda çalışır ve PostgreSQL'i servis olarak başlatır (`postgres:17-alpine`, repodakiyle aynı imaj).

> **Dikkat:** İş akışı yalnızca `backend/` değişince çalıştığı için, ileride bu kontrol "geçmeden birleştirilemez" (zorunlu kontrol) yapılırsa `backend/`'e dokunmayan PR'larda kontrol hiç çalışmaz ve o PR'lar beklemede kalır. Zorunlu yapılacağı gün iş akışı her PR'da çalışacak, `backend/` değişmemişse adımları atlayıp başarılı bitecek şekilde düzenlenir (yol filtresi tetikleyiciden iş adımına alınır).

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
| 7 | Kapasitesi 1 olan etkinliğe aynı anda 2 kayıt isteği (gerçek PostgreSQL'de, bkz. 12.3) | Biri `201`, diğeri `409 EVENT_FULL` |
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
| 19 | Sıfırlama token'ı ikinci kez kullanılır | `400 RESET_TOKEN_INVALID` |
| 20 | Süresi dolmuş sıfırlama token'ı kullanılır | `400 RESET_TOKEN_INVALID` |
| 21 | Şifre sıfırlandıktan sonra eski oturum cookie'siyle istek atılır | `401` |
| 22 | Çıkış yapıldıktan sonra eski cookie'yle istek atılır | `401` |
| 23 | Aynı IP ve aynı e-postayla `login` sınırın üzerinde tekrarlanır; ardından aynı IP'den başka e-postayla giriş denenir | İlki `429 TOO_MANY_REQUESTS`; ikincisi engellenmez |
| 24 | İzinli olmayan bir `Origin` ile `POST` isteği atılır | `403 CSRF_ORIGIN_MISMATCH` |
| 25 | Son kayıt anında kayıt olunur; bir saniye sonra tekrar denenir | İlki `201`, ikincisi `409 REGISTRATION_CLOSED` |
| 26 | Etkinliğin başladığı anda kayıt olunur | `409 REGISTRATION_CLOSED` |
| 27 | `ends_at <= starts_at` ya da son kayıt tarihi başlangıçtan sonra olan etkinlik oluşturulur | `400 INVALID_DATE_RANGE` |
| 28 | `/events?from=&to=` aralığında yayımlanmış, iptal edilmiş, geçmiş ve taslak etkinlik var | Taslak dışındakiler döner; tam `to` anında başlayan dönmez |
| 29 | `/events` yalnızca `from` ile ya da 31 günden uzun aralıkla çağrılır | `400 INVALID_DATE_RANGE` |
| 30 | "ISPARTA", "ısparta", "isparta" ile ve "İstanbul", "ISTANBUL", "istanbul" ile arama yapılır | Her grupta aynı sonuçlar döner |
| 31 | 5 kayıtlı etkinliğin kapasitesi 4'e, sonra 5'e düşürülür | İlki `409 CAPACITY_BELOW_REGISTRATIONS`, ikincisi başarılı |
| 32 | Topluluğun son yöneticisi ayrılmak ister; platform yöneticisi son yöneticinin yetkisini almak ister | İkisi de `409` |
| 33 | A'nın yöneticisi kendi etkinliğinin adresinde, B topluluğuna ait bir kayıt kimliğiyle katılım işaretler | `404`, kayıt değişmez |
| 34 | A'nın yöneticisi etkinlik 1'in adresinde, yine A'ya ait etkinlik 2'nin kayıt kimliğiyle katılım işaretler | `404`, kayıt değişmez |
| 35 | Yöneticiliği alınan kullanıcı, eski oturumuyla yönetim endpoint'i çağırır | `404` (yetki token'dan değil veritabanından okunur) |
| 36 | Güvenilen aradaki sunucudan, farklı `X-Forwarded-For` değerleriyle istek gelir | Sayaçlar başlıktaki IP'ye göre ayrı tutulur |
| 37 | Güvenilmeyen bir kaynaktan elle yazılmış `X-Forwarded-For` ile istek gelir | Başlık yok sayılır; sayaç bağlantının gerçek IP'sine göre tutulur |
| 38 | E-postası doğrulanmamış kullanıcı başvurur ve etkinliğe kayıt olur | İkisi de `403 EMAIL_NOT_VERIFIED`, satır oluşmaz |
| 39 | Reddedilen kullanıcı tekrar başvurur | Yeni `PENDING` satırı açılır, eski `REJECTED` satırı kalır (karar #3) |
| 40 | Ziyaretçi ve üye olmayan kullanıcı `MEMBERS_ONLY` etkinliği tekil, liste ve `.ics` olarak ister | `locationText` dönmez, `.ics` içinde yer yok; üye aynı istekte yeri görür |
| 41 | 2 soru soran topluluğa eksik, fazla ya da başka topluluğun `questionId`'siyle cevap gönderilir | `400 VALIDATION_ERROR` |
| 42 | Topluluk soruları değiştirir, yönetici eski başvuruyu açar | Eski başvuru, başvuru anındaki soru metniyle döner |
| 43 | `MEMBERS` izni olmayan yönetici başvuru listesini ister | `403 COMMUNITY_PERMISSION_REQUIRED`, cevaplar dönmez |
| 44 | Yalnızca `EVENTS` iznine sahip yönetici başkasına `MEMBERS` izni vermek ister | `403 PERMISSION_NOT_GRANTABLE` |
| 45 | Yönetici 1, Yönetici 2'nin başkasından aldığı izni geri almak ister; Yönetici 2'nin yöneticiliğini almak ister | İkisi de reddedilir, izinler değişmez |
| 46 | A'nın `ADMINS` iznine sahip yöneticisi B'nin üyesini yönetici yapmak ister; A'da üye olmayan birini yönetici yapmak ister | `404` |
| 47 | `ADMINS` iznine sahip son yönetici bu izni bırakmak ya da ayrılmak ister | `409 LAST_ADMIN_MANAGER` |
| 48 | İzni geri alınan yönetici, eski oturumuyla o izni gerektiren endpoint'i çağırır | `403 COMMUNITY_PERMISSION_REQUIRED` |
| 49 | Bir yöneticiye izin verilir | İlgili kişiye ve diğer bütün yöneticilere `ADMIN_PERMISSIONS_CHANGED` bildirimi oluşur |
| 50 | İzni veren yönetici ayrılır; o izni önce `ADMINS` izni olmayan, sonra `ADMINS` izni olan başka bir yönetici geri almak ister | İlki `403 PERMISSION_NOT_GRANTABLE`, ikincisi başarılı (karar #21) |
| 51 | Aynı IP'den toplam sınırdan fazla başarılı giriş yapılır; sonra aynı IP'den toplam sınır kadar hatalı şifre denenir | Başarılı girişler engellenmez; hatalı denemeler sınıra ulaşınca `429` (karar #20) |

### 12.3 Test veritabanı

- **e2e testleri gerçek PostgreSQL üzerinde çalışır** (repodakiyle aynı `postgres:17-alpine`). SQLite ya da bellek içi veritabanı kullanılmaz; çünkü kısmi benzersiz indeks, satır kilidi ve eşzamanlı kayıt testi (senaryo 7) yalnızca gerçek PostgreSQL'de anlamlıdır.
- Testler geliştirme verisine dokunmaz: aynı `db` servisinde ayrı bir veritabanı kullanılır (`toplulukca_test`, `DATABASE_URL_TEST` ile). CI'da PostgreSQL servis olarak başlatılır.
- Test başlamadan önce **migration'lar çalıştırılır** (`synchronize` testte de kapalıdır); böylece migration'ların kendisi de sınanmış olur.
- Her test dosyasından önce tablolar boşaltılır (`TRUNCATE ... CASCADE`); testler birbirinin verisine güvenmez ve sırası değişse de geçer.
- Eşzamanlılık testlerinde istekler gerçekten aynı anda gönderilir (`Promise.all`); tek bağlantı üzerinden sırayla çalıştırılmaz.
- Zamana bağlı testlerde (senaryo 25, 26) sunucu saati test içinde sabitlenir; gerçek saate göre bekleyen test yazılmaz.
- E-posta gerçek gönderilmez (bkz. 7.13); istek sınırı testi dışındaki testlerde sınır yüksek tutulur.
- Birim testleri veritabanına bağlanmaz.

---

## 13. Açık kararlar

Karara bağlanan maddelerde son sütun **Karar** ile başlar. Madde numaraları değişmez; plandaki "bkz. 13. bölüm" bağlantıları bozulmasın diye karara bağlanan maddeler tablodan çıkarılmaz.

| # | Konu | Kim karar verir | Varsayılan önerimiz / karar |
|---|---|---|---|
| 1 | Başvuruda hangi bilgiler istenecek (PRD §8) | Proje yürütücüleri | **Karar (11 Aralık 2026):** Başvuruda kulübe özel sorular olacak. **Ayrıntı (13 Aralık 2026):** topluluk başına 0–5 soru, hepsi zorunlu; `application_note` kaldırıldı. Ayrıntılar 13.1'de |
| 2 | Ret gerekçesi kullanıcıya gösterilecek mi (PRD §8) | Proje yürütücüleri | v1'de gerekçe yok |
| 3 | Reddedilen kullanıcı tekrar başvurabilir mi | Proje yürütücüleri | **Karar (11 Aralık 2026):** Evet. Plandaki tasarımla aynı (5.4: yeni satır açılır) |
| 4 | `MEMBERS_ONLY` etkinlik ziyaretçiye görünür mü (PRD §8) | Proje yürütücüleri | **Karar (11 Aralık 2026):** Görünür, kayıt olamaz (`blockedReason: MEMBERS_ONLY`). **Ayrıntı (13 Aralık 2026):** yer bilgisi üye olmayana dönmez (13.1) |
| 5 | Bekleme listesi (PRD §8) | Proje yürütücüleri | v1'de yok |
| 6 | Yöneticiye başvuranın e-posta/telefonu gösterilecek mi | Proje yürütücüleri | Yalnızca ad |
| 7 | Topluluk yöneticisi başka üyeyi yönetici yapabilir mi | Proje yürütücüleri | **Karar (11 Aralık 2026):** Evet. **Ayrıntı (13 Aralık 2026):** yöneticilerin izinleri ayrıdır; yönetici kendisinde olan izinleri başka yöneticiye verebilir, başka yöneticinin yöneticiliğini alamaz. Ayrıntılar 3.4 ve 13.1'de |
| 8 | Canlıda e-postalar hangi servisle ve hangi gönderen adresiyle gidecek (alan adı gerekir) | Backend + yürütücüler | **Karar (13 Aralık 2026):** Ücretsiz bir e-posta servisi kurulacak (ör. Brevo ya da Resend). Kod SMTP ile sağlayıcıdan bağımsız; hangi servis ve hangi alan adı olacağı yayından önce netleşecek |
| 9 | Görsel yükleme: sunucu diski mi, harici depolama mı | Backend + yürütücüler | v1'de görselsiz; P1 |
| 10 | Telefon zorunlu mu | Proje yürütücüleri | **Karar (26 Aralık 2026, KAN-40):** kullanıcının telefonu ve şehri hiç toplanmaz; iki alan ayrı bir PR ile kaldırılır |
| 11 | Kayıtta e-posta doğrulaması olacak mı | Proje yürütücüleri + backend | **Karar (11 Aralık 2026):** Evet. **Ayrıntı (13 Aralık 2026):** doğrulanmamış kullanıcı başvuru ve etkinlik kaydı yapamaz. Ayrıntılar 13.1'de |
| 12 | Etkinlik kaydında "kaydın alındı" e-postası gidecek mi | Proje yürütücüleri | v1'de yok; yalnızca PRD'deki dört durum |
| 13 | Tarayıcı API'ye ileride doğrudan (Next.js olmadan, farklı alan adından) bağlanacak mı | Backend + yürütücüler | Hayır; frontend API'ye Next.js üzerinden gidiyor, cookie ve CSRF koruması buna göre tasarlandı (bkz. 7.2.2). Değişirse CSRF token'ı eklenmesi gerekir |
| 14 | Bildirim ayarları sayfasının adresi | Frontend ekibi iletecek | Adres gelene kadar e-postalarda bu bağlantı yer almaz |
| 15 | Topluluk sayfasında yönetim kurulu adları gösterilecek mi | Proje yürütücüleri | **Karar (13 Aralık 2026):** v1'de yok. Ad ve görev, giriş yapmamış herkese (arama motorları dahil) açık kişisel veridir ve kişinin kendi onayını ister. İleride kişinin kendi profilinden "adım topluluk sayfasında görünsün" seçeneğiyle eklenebilir |
| 16 | Kayıt için okul e-postası şart mı | Proje yürütücüleri | **Karar (13 Aralık 2026):** Hayır; platform her tür topluluk için. Sahte hesaba karşı e-posta doğrulaması (karar #11), istek sınırları ve yönetici onayı var. "Yalnızca öğrenciler" seçeneği istenirse ileride okul e-postası ayrıca doğrulanır |
| 17 | Arayüz pilot süresince BANÜ'ye özel olabilir mi | Proje yürütücüleri | **Karar (13 Aralık 2026):** Evet, iki şartla: kuruma özel metinler frontend'de tek bir ayar dosyasında toplanır ve yer gibi veri yerine geçen sabit metin kullanılmaz (yer her zaman etkinlikten gelir); site resmî üniversite sitesi gibi görünmez, izin olmadan kurum logosu kullanılmaz, altta "bağımsız öğrenci projesi" ibaresi bulunur |
| 18 | E-posta doğrulama sayfasının adresi | Frontend ekibi | **Karar (13 Aralık 2026):** `/eposta-dogrula?token=`. Token taşıyan sayfaların güvenlik kuralları 7.13'te |
| 19 | Kayıtta "bu e-postayla hesap var" yanıtı kalacak mı (PR #11'deki öneri: hesabın varlığını belli etmeyen bir yanıt) | Proje yürütücüleri + backend | **Karar (13 Aralık 2026):** Kalır (`409 EMAIL_ALREADY_REGISTERED`) |
| 20 | Aynı IP için istek sınırları (kampüs Wi-Fi'sinde herkes tek IP sayılıyor; PR #11) | Proje yürütücüleri + backend | **Karar (13 Aralık 2026):** IP başına toplam sayaç yalnızca başarısız denemeleri sayar; giriş yapmamış ziyaretçi sınırı dakikada 600'den 3000'e çıkar. Hesap başına dakikada 10 giriş denemesi değişmez. Ayrıntılar 7.2.3'te |
| 21 | İzni veren yönetici topluluktan ayrılırsa verdiği izinleri kim geri alır | Proje yürütücüleri + backend | **Karar (13 Aralık 2026):** `ADMINS` iznine sahip başka bir yönetici; o da yoksa platform yöneticisi. Ayrıntılar 3.4'te |
| 22 | Kullanıcıya hitap: "sen" mi, "siz" mi (backend "siz", frontend "sen" diyordu) | Proje yürütücüleri | **Karar (13 Aralık 2026):** "Sen". Backend mesajları ve e-postalar buna göre yazılır (bölüm 6) |
| 23 | Etkinlik sayfasında kontenjan ve katılımcı sayısı görünecek mi | Proje yürütücüleri | **Karar (13 Aralık 2026):** Hayır; yalnızca "X yer kaldı" görünür (`remainingSpots`, sınırsızsa `null`). Kontenjan ve kayıtlı sayısı yalnızca yönetim yanıtlarında döner. Ayrıntılar 14.2'de |
| 24 | "Yanına alman gerekenler" ve "Program" ayrı alan mı, açıklamanın içinde mi | Proje yürütücüleri | **Karar (18 Aralık 2026, PR #28):** Ayrı alanlar: `bring` ve `program`. Ayrıntılar 5.6 ve 7.7'de |
| 25 | Topluluk açma talebi pilotta nasıl alınacak (KAN-39) | Proje yürütücüleri | **Karar (24 Aralık 2026):** Form yerine iletişim adresi gösterilir; topluluğu platform yöneticisi `POST /platform/communities` ile açar. Talebi kaydeden bir uç yazılmaz |

### 13.1 Verilen kararların plana etkisi

Aşağıdaki maddeler, kararların ilgili bölümlere (5, 7, 12) işlenmesi için backend ekibine yol gösterir. "Netleşecek" yazan alt sorular için backend bir öneri getirir, yürütücüler onaylar.

**#1 · Başvuruda kulübe özel sorular**
- Kulübün sorularını ve başvurudaki cevapları tutacak alanlar gerekir (ör. `communities` üzerinde soru listesi, `memberships` üzerinde cevaplar). Şemayı etkilediği için ilk migration'a dahil edilmesi önerilir.
- **Karar (13 Aralık 2026):** Her topluluk 0 ile 5 arasında soru seçer; isteyen hiç soru sormaz. Sorular zorunludur (gerekli olmayan bilgi hiç sorulmamalı). Soru en fazla 200, cevap en fazla 1000 karakter. Cevap, sorunun o anki metniyle birlikte saklanır. `application_note` kaldırılır. Şema: `communities.application_questions`, `memberships.application_answers` (5.3, 5.4). İlk migration'da `application_note` var ve soru/cevap alanları yok; değişiklik KAN-18'de **yeni bir migration** ile yapılır, mevcut migration düzenlenmez.
- Frontend, soru yazma ekranında "TC kimlik numarası, adres, sağlık bilgisi gibi hassas bilgileri sorma" uyarısı gösterir.
- Cevaplar kişisel veri sayılır: yalnızca o kulübün `MEMBERS` iznine sahip yöneticilerine ve başvuran kişinin kendisine döner.

**#3 · Reddedilen kullanıcı tekrar başvurabilir**
- Plandaki tasarım değişmez. Test: 12.2 #39.

**#4 · Üyelere özel etkinlik görünür, kayıt kapalı**
- Plandaki tasarım değişmez (`blockedReason: MEMBERS_ONLY`, 12.2 #9).
- **Karar (13 Aralık 2026):** Yer bilgisi üye olmayana dönmez; başlık, tarih, saat ve topluluk görünür. Kural tekil yanıt, listeler ve `.ics` için sunucuda uygulanır (7.7).

**#7 · Kulüp yöneticisi başka üyeyi yönetici yapabilir**
- `memberships` modülüne yönetim uçları eklenir (ör. `POST /manage/:communitySlug/members/:id/admin` ve yetki geri alma). Yalnızca o kulübün onaylı üyesi yönetici yapılabilir.
- "Son yönetici" kuralı bu uçlarda da geçerlidir: topluluğun `ADMINS` iznine sahip son yöneticisi bu izni bırakamaz ve ayrılamaz (`LAST_ADMIN_MANAGER`).
- **Karar (13 Aralık 2026):** Yöneticilerin izinleri ayrıdır (`MEMBERS`, `EVENTS`, `ANNOUNCEMENTS`, `COMMUNITY`, `ADMINS`). Bir yönetici kendisinde olan izinleri başka bir yöneticiye kendi onayıyla verebilir ve verdiği izni geri alabilir. Başka bir yöneticinin yöneticiliğini alamaz; yalnızca kendi izinlerini ya da yöneticiliğini bırakabilir. Her yetki değişikliği ilgili kişiye ve diğer yöneticilere bildirim üretir. Ayrıntılar 3.4'te; şema 5.4 (`admin_permissions`).
- Bu kararla `CommunityAdminGuard` "bu toplulukta yönetici mi" sorusunu sormaya devam eder; "bu işi yapma izni var mı" sorusu `@RequireCommunityPermission(...)` ile sorulur.
- 12.2'ye eklenen testler: #43–#49.

**#11 · E-posta doğrulaması**
- `users` tablosuna `email_verified_at` alanı ve doğrulama token'ları için bir yer gerekir (`password_reset_tokens` ile aynı yapıda: hash, süre, tek kullanım). Şemayı etkilediği için ilk migration'a dahil edilmesi önerilir.
- `auth` modülüne `POST /auth/verify-email` ve `POST /auth/resend-verification` uçları eklenir; tekrar gönderme istek sınırına tabidir. Doğrulama sayfasının adresi kesinleşti: `/eposta-dogrula?token=` (13. bölüm, 18. madde; güvenlik kuralları 7.13).
- Doğrulanmamış adrese bildirim e-postası gitmez.
- **Karar (13 Aralık 2026):** Doğrulanmamış kullanıcı giriş yapar ve siteyi gezer, ama başvuru ve etkinlik kaydı yapamaz (`403 EMAIL_NOT_VERIFIED`; `blockedReason: EMAIL_NOT_VERIFIED`). Gerekçe: sahte hesaplarla kontenjan doldurma ve başkasının adına başvuru engellenir; doğrulanmamış adrese bildirim gitmediği için kullanıcı kararı öğrenemezdi. Yönetici yapılacak üyenin de e-postası doğrulanmış olmalıdır.
- **Karar (13 Aralık 2026):** v1'de e-posta değiştirme yoktur. Eklenirse: mevcut şifre istenir, yeni adres doğrulanana kadar eski adres geçerli kalır, eski adrese "e-postan değiştirildi" bildirimi gider.

---

## 14. Yanıtlardaki `viewer` bloğu

Herkese açık yanıtlar, oturum varsa kişiye özel bir `viewer` bloğu taşır (`OptionalJwtAuthGuard`). Böylece kullanıcının o topluluktaki ya da etkinlikteki durumu ayrı bir istek gerekmeden öğrenilir. Oturum yoksa `viewer: null`.

### 14.1 Topluluk yanıtında

```json
{
  "slug": "kordon-doga",
  "name": "Kordon Doğa Yürüyüşleri",
  "memberCount": 128,
  "viewer": {
    "membershipStatus": "PENDING",
    "role": null,
    "appliedAt": "2026-12-09T18:20:00Z"
  }
}
```

| `membershipStatus` | Anlamı |
|---|---|
| `NONE` | Başvuru yok. Ayrılmış kullanıcı ve ilk başvurusunu geri çekmiş kullanıcı da `NONE` görür (önceki başvurusu reddedilmiş olan, yeni başvurusunu geri çekince yine `REJECTED` görür; bkz. 7.5) |
| `PENDING` | Başvuru bekliyor |
| `APPROVED` | Onaylı üye; `role` alanı `MEMBER` ya da `ADMIN` olur |
| `REJECTED` | Son başvurusu reddedildi |

- **Tek ad:** onaylı üyelik her yerde `APPROVED` olarak geçer: veritabanında, `viewer` bloğunda ve `/me/memberships` yanıtında. `MEMBER` yalnızca **rol** adıdır (`role: MEMBER | ADMIN`), durum olarak kullanılmaz.
- `appliedAt`: son başvurunun tarihi (UTC). `PENDING`, `APPROVED` ve `REJECTED` durumlarında dolu, `NONE` durumunda `null`.

### 14.2 Etkinlik yanıtında

```json
{
  "slug": "acik-kaynak-katki-gunu-x7k2",
  "status": "PUBLISHED",
  "remainingSpots": 3,
  "viewer": {
    "registrationStatus": "NONE",
    "canRegister": false,
    "blockedReason": "MEMBERS_ONLY"
  }
}
```

| `registrationStatus` | Anlamı |
|---|---|
| `NONE` | Aktif kaydı yok: hiç kayıt olmamış ya da kaydını iptal etmiş |
| `REGISTERED` | Aktif kaydı var |

Başka değer yoktur. Etkinlik iptal edilirse kullanıcının kaydı `REGISTERED` olarak kalır; iptal bilgisi etkinliğin `status: "CANCELLED"` alanından okunur.

- **Karar (13 Aralık 2026, 13. bölüm #23):** herkese açık etkinlik yanıtlarında (tekil ve listeler) `capacity` ve `registeredCount` yoktur; yalnızca `remainingSpots` döner: kalan yer, sınırsız etkinlikte `null`. İkisi birlikte dönseydi katılımcı sayısı hesaplanabilirdi. Kontenjan ve kayıt sayısı yönetim yanıtlarında (`/manage/...`) döner.
- Tekil yanıtta oturum olmasa da `viewer` döner (`registrationStatus: NONE`, `blockedReason: LOGIN_REQUIRED`); listelerde oturum yoksa `viewer: null` (14.3).

`canRegister`: kullanıcı şu an kayıt olabilir mi (`true`/`false`). `false` ise nedeni `blockedReason` alanındadır; `true` ise `blockedReason: null`.

`blockedReason` değerleri, birden fazlası geçerliyse bu sırayla (önce etkinliğin durumu, sonra kişinin): `EVENT_CANCELLED`, `EVENT_PAST`, `REGISTRATION_CLOSED`, `LOGIN_REQUIRED`, `ALREADY_REGISTERED` (aktif kaydı var; düğme "kaydını iptal et" olur), `EMAIL_NOT_VERIFIED`, `MEMBERS_ONLY`, `EVENT_FULL`. Bu alan bilgi amaçlıdır; kural kayıt isteğinde sunucuda tekrar kontrol edilir.

### 14.3 Liste yanıtlarında

Liste öğeleri kısa bir `viewer` taşır; ayrıntı için tekil yanıt kullanılır.

| Liste | Öğedeki ek alanlar |
|---|---|
| `GET /communities` | `viewer: { membershipStatus, role }` |
| `GET /events`, `GET /communities/:slug/events` | `community: { name, slug, brandColor }`, `viewer: { membershipStatus, registrationStatus }` |
| `GET /me/registrations` | `community: { name, slug, brandColor, isActive }`, `status` (etkinliğin durumu), `registeredAt` |
| `GET /me/memberships` | `community: { name, slug, brandColor, isActive }`, `status`, `role`, `appliedAt` |

Oturum yoksa `viewer: null`. Bir sayfanın `viewer` ve topluluk bilgisi, öğe sayısından bağımsız olarak **sabit sayıda sorguyla** getirilir (üyelikler için bir, kayıtlar için bir toplu sorgu).
