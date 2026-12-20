# Katkı Rehberi

## İş akışı

1. Yapılacak işin bir kaydı olsun (bkz. aşağıdaki **İşlerin takibi** bölümü):
   - **Ekip üyeleri:** İş, Jira'daki [KAN projesinde](https://toplulukca.atlassian.net/jira/software/projects/KAN/boards) bir görev olarak açılır veya var olan görev kendinize atanır.
   - **Dışarıdan katkı verenler:** GitHub'da bir **issue** açın veya var olan bir issue'da çalışmak istediğinizi yazın.
2. Güncel `main` dalından yeni bir dal açın.
3. Değişikliklerinizi küçük, anlamlı commit'lerle yapın.
4. Dalınızı push edin ve `main` dalına bir **pull request** açın.
5. PR en az **1 onay** aldıktan sonra birleştirilir. `main` dalına doğrudan push yasaktır.
6. CI kontrolleri (repo hijyeni, Docker ortamı, PR başlığı, backend lint/derleme/testler, web lint/tip/test/derleme) geçmeden birleştirme yapılmaz. Backend ve web kontrolleri, PR kendi klasörlerine dokunmuyorsa adımlarını atlayıp başarılı biter.

## Dal adları

`<tür>/<kısa-açıklama>` biçiminde, küçük harf ve tire ile:

| Tür | Örnek |
|---|---|
| `feature/` | `feature/us-04-basvuru` |
| `fix/` | `fix/kapasite-kontrolu` |
| `docs/` | `docs/kurulum-rehberi` |
| `chore/` | `chore/docker-guncelleme` |
| `refactor/` | `refactor/yetki-kontrolu` |
| `test/` | `test/etkinlik-kayit` |
| `ci/` | `ci/temel-kontroller` |

Kullanıcı hikâyesine bağlı işlerde PRD'deki numarayı kullanın (`us-01` … `us-12`).

Jira görevi olan işlerde görev anahtarını türden hemen sonra, **büyük harfle** yazın: `feature/KAN-15-e-posta-dogrulama`. Jira anahtarı büyük harfle tanıdığı için bu, küçük harf kuralının tek istisnasıdır.

## İşlerin takibi

| Kim | Nerede | PR'da nasıl bağlanır |
|---|---|---|
| Ekip üyeleri | Jira, KAN projesi | Dal adında ve PR açıklamasında görev anahtarı: `KAN-15` |
| Dışarıdan katkı verenler, hata bildirimleri | GitHub issue | PR açıklamasında `Closes #12` |

- Aynı iş iki yerde birden açılmaz. Ekip, dışarıdan gelen bir issue'yu üstlenirse Jira'da görev açar, görev açıklamasına issue bağlantısını ekler ve PR'a hem `KAN-…` hem `Closes #…` yazar.
- Jira görevinin durumu PR'la birlikte ilerler: PR açılınca **İncelemede**, birleşince **Tamamlandı**.

## Commit mesajları

[Conventional Commits](https://www.conventionalcommits.org/tr/) biçimi kullanılır:

```
<tür>: <kısa açıklama>
```

Türler: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`.

Örnekler:

```
feat: başvuru API'si eklendi
fix: etkinlik kapasite kontrolü düzeltildi
docs: kurulum adımları güncellendi
```

## Testler

Ayrıntılı test stratejisi hazırlanana kadar şu kurallar geçerlidir:

- Her yeni özellik ve hata düzeltmesi, onu doğrulayan testle birlikte gelir. Hata düzeltmelerinde önce hatayı yeniden üreten test yazılır.
- Yeni bir API uç noktası, yetkisiz erişim senaryosu dahil en az bir entegrasyon testi olmadan birleştirilmez.
- Yetkilendirme, topluluklar arası veri ayrımı, başvuru durumları ve etkinlik kapasitesine dokunan değişikliklerde test zorunludur.
- Testler birbirinden bağımsız çalışır. Test verisi üretilmiş sahte veridir; gerçek kişisel veri kullanılmaz.
- Bazen geçip bazen kalan (kararsız) bir test devre dışı bırakılmaz; bunun için issue açılır.
- Test gerekmeyen değişikliklerde (örn. yalnızca belge) nedeni PR şablonundaki ilgili maddeye yazılır.

### Bitti tanımı (Definition of Done)

Bir iş ancak aşağıdakilerin hepsi sağlandığında "bitti" sayılır:

1. Kullanıcı hikâyesinin kabul kriterleri karşılandı.
2. Değişikliği doğrulayan testler yazıldı ve yerelde geçiyor.
3. CI kontrollerinin tamamı geçti.
4. PR en az 1 onay aldı ve `main` dalına birleştirildi.

## Pull request kuralları

- Her PR bir işe bağlanır: ekip üyeleri Jira görev anahtarını (`KAN-15`), dışarıdan katkı verenler `Closes #12` yazar (bkz. **İşlerin takibi** bölümü).
- PR başlığı da Conventional Commits biçiminde olmalı (`feat: ...`); squash ile birleştirildiğinde `main`deki commit mesajı bu başlık olur.
- PR küçük ve tek konulu olsun.
- PR şablonundaki kontrol listesini doldurun.
- `.env` veya gizli bilgi içeren dosyalar asla commit'lenmez.

## Dil kararı

| Alan | Dil |
|---|---|
| Kod, değişken, fonksiyon, dosya adları | **İngilizce** |
| Kullanıcı arayüzü metinleri | **Türkçe** |
| Commit mesajları, PR ve issue açıklamaları | **Türkçe** (tür önekleri İngilizce: `feat:`, `fix:` …) |
| Dal adları | Türkçe karakter içermeyen kısa ifadeler |
| Belgeler (README, CONTRIBUTING) | **Türkçe** |
