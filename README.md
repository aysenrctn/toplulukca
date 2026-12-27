# Toplulukça

Toplulukların üyelik başvurularını, duyurularını ve etkinliklerini tek yerden yönetmesini sağlayan, açık kaynak topluluk yönetim platformu. Önce web, sonra mobil.

> Durum: Kurulum aşaması. Teknoloji yığını henüz belirlenmedi.

## Gereksinimler

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Docker Compose v2 dahil)

## Yerel geliştirme ortamı

```bash
git clone https://github.com/aysenrctn/toplulukca.git
cd toplulukca
cp .env.example .env        # değerleri gerekirse düzenleyin
docker compose up -d --build --wait   # veritabanı, backend, site ve sahte posta kutusu
docker compose ps           # durum kontrolü
docker compose down         # durdurur (veri korunur)
docker compose down -v      # durdurur ve veritabanı verisini siler
```

| Servis | Adres |
|---|---|
| Site | `http://localhost:3001` |
| API dokümanı | `http://localhost:3000/api/docs` |
| Gönderilen e-postalar (Mailpit) | `http://localhost:8025` |

Site ilk açılışta boştur; örnek topluluklar, etkinlikler ve hesaplar için [backend/README.md](backend/README.md#örnek-veri) dosyasındaki seed adımına bakın.

## Katkı

Tüm değişiklikler pull request (PR) ile gelir; `main` dalına doğrudan push yapılmaz. Ayrıntılar için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın.

## Lisans

Bu proje [MIT lisansı](LICENSE) ile yayımlanır.
