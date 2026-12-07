# Katkı Rehberi

## İş akışı

1. Yapılacak iş için bir **issue** açın (veya var olanı kendinize atayın).
2. Güncel `main` dalından yeni bir dal açın.
3. Değişikliklerinizi küçük, anlamlı commit'lerle yapın.
4. Dalınızı push edin ve `main` dalına bir **pull request** açın.
5. PR en az **1 onay** aldıktan sonra birleştirilir. `main` dalına doğrudan push yasaktır.
6. CI kontrolleri (repo hijyeni, Docker ortamı, PR başlığı) geçmeden birleştirme yapılmaz.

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

## Pull request kuralları

- Her PR bir issue'ya bağlanır; açıklamaya `Closes #12` yazın.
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
