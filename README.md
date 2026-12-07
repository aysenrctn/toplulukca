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
docker compose up -d        # servisleri başlatır
docker compose ps           # durum kontrolü
docker compose down         # durdurur (veri korunur)
docker compose down -v      # durdurur ve veritabanı verisini siler
```

Şu an yalnızca PostgreSQL veritabanı servisi tanımlıdır. Web ve API servisleri teknoloji seçimiyle birlikte `docker-compose.yml` dosyasına eklenecektir.

## Katkı

Tüm değişiklikler pull request (PR) ile gelir; `main` dalına doğrudan push yapılmaz. Ayrıntılar için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın.

## Lisans

Açık kaynak lisansı ekip lideri tarafından belirlenecektir.
