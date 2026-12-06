# YUI DataFlow

[English](README.md) | [Türkçe](README.tr.md)

**Yüksek hacimli müşteri CSV aktarım ve işleme sistemi**

YUI DataFlow; müşteri CSV dosyalarını kabul eden, kayıtları asenkron işleyen, doğrulayan ve normalleştiren, mükerrer kimlikleri tespit eden, REST API ve Türkçe React arayüzü üzerinden ilerleme ve hata raporları sunan tam yığın teknik değerlendirme uygulamasıdır. Her aktarımda en fazla **1.000.000 veri kaydı**, her CSV için **512 MiB** desteklenir. Disk tabanlı yükleme, akış halinde okuma ve transaction'lı batch işleme sayesinde dosyanın tamamı uygulama belleğine alınmaz.

> Yerel değerlendirme ve demo içindir. Yalnızca sentetik veri kullanın. Kimlik doğrulama, yetkilendirme ve canlı ortam operasyon kontrolleri uygulanmamıştır; güvenilmeyen kullanıcılara olduğu gibi açmayın.

## İçindekiler

- [Hızlı başlangıç — Docker](#hızlı-başlangıç--docker)
- [Özellikler](#özellikler)
- [Mimari](#mimari)
- [Teknoloji yığını](#teknoloji-yığını)
- [Yerel geliştirme](#yerel-geliştirme)
- [Örnek aktarım](#örnek-aktarım)
- [REST API](#rest-api)
- [Testler](#testler)
- [Performans](#performans)
- [Güvenlik ve sınırlamalar](#güvenlik-ve-sınırlamalar)
- [Depo rehberi](#depo-rehberi)

## Hızlı başlangıç — Docker

### Tek komutla başlatma (değerlendiriciler için önerilen)

Node.js 24+ ve Docker Desktop/Engine ile Compose v2 (2.29.7 veya üzeri) kurulu, Docker çalışır durumda olmalıdır. Depo kökünde:

```bash
npm install
npm start
```

Başlatıcı Docker/Compose kontrolünü yapar, release servislerini derleyip başlatır, otomatik migration ve sağlık kontrollerini bekler. Gerçek HTTP hazırlık, istatistik, dashboard dosyaları ve açık ise iki Swagger dokümanını doğrular. Ardından Chrome'u (kurulu değilse varsayılan tarayıcıyı) açar. Başlangıç komutu sonlanır, container'lar arka planda çalışır. Kontrol başarısız olursa tarayıcı otomatik açılmaz. İlk derleme internet gerektirir ve sonraki çalıştırmalardan uzun sürebilir.

- `npm start -- --no-open`: tarayıcı açmadan başlatır.
- `npm stop`: release container'larını durdurur, veri volume'larını silmez.
- `npm run logs`: release loglarını takip eder (Ctrl+C yalnızca log takibini durdurur).

Başlangıç kontrolleri smoke test niteliğindedir; tam test setinin yerini tutmaz. Aşağıdaki doğrudan Docker yöntemi host npm kurulumu olmadan da kullanılabilir.

### Alternatif: doğrudan Docker Compose (host npm gerekmez)

Release ortamı dört container kullanır: React'i sunan Nginx, NestJS API ve worker, PostgreSQL 16 ve Redis 7. Bu yöntem için host üzerinde Node.js/npm kurulumu gerekmez. Docker Engine veya Docker Desktop ve Compose v2, ilk indirme için internet, yeterli disk/RAM ve boş 8080 portu gerekir. Doğrulanan Compose sürümü 2.29.7'dir.

Depo kökünde:

```bash
docker compose -f docker-compose.release.yml up -d --build --wait
```

İki uygulama image'ı derlenir; PostgreSQL ve Redis hazır olduğunda migration çalışır, backend ve frontend bağımlılık sırasıyla başlatılır. Compose sağlık kontrollerini bekler. Geliştirme Compose dosyası ayrıdır.

| Kaynak | Adres |
| --- | --- |
| Dashboard | http://localhost:8080 |
| Dokümantasyon ve diyagramlar | http://localhost:8080/documentation |
| Swagger Türkçe | http://localhost:8080/api/docs/tr/ |
| Swagger İngilizce | http://localhost:8080/api/docs/en/ |
| Frontend sağlık | http://localhost:8080/healthz |
| API tabanı | http://localhost:8080/api |
| Backend sağlık | http://localhost:8080/api/health |
| Altyapı hazırlığı | http://localhost:8080/api/health/ready |
| Aktarım istatistikleri | http://localhost:8080/api/imports/statistics |

Yalnızca Nginx `127.0.0.1:8080` üzerinden host'a açılır. Backend, PostgreSQL ve Redis kendi Compose ağındadır. Nginx React rotalarını destekler, `/api/` ön ekini kaldırarak NestJS'e iletir. API istek/cevap buffering kapalıdır; 512 MiB CSV sınırı ve multipart ek yükü için 520 MiB istek sınırı kullanılır.

Backend UID 1000 (`node`) ile, `NODE_ENV=production` ve `no-new-privileges` altında çalışır. Swagger production bootstrap'ta varsayılan kapalıdır; yerel release Compose ayarı varsayılan açık tutar. Kapatmak için backend'i yeniden oluştururken `YUI_RELEASE_SWAGGER_ENABLED=false` kullanın. Swagger UI istek gönderme metotları kapalıdır; bu bir yetkilendirme önlemi değildir. Eski `/api/docs/` adresi korunur. Nginx standart runtime yapılandırmasını kullanır.

`YUI_RELEASE_DB_PASSWORD` yeni release veritabanı için shell veya yerel `.env` üzerinden değiştirilebilir. Varsayılan parola demo içindir. Gerçek sırları commit etmeyin. Değişkeni değiştirmek mevcut PostgreSQL volume'undaki parolayı otomatik değiştirmez.

### Kurulumu denetleme

```bash
docker compose -f docker-compose.release.yml ps
curl -fsS http://localhost:8080/healthz
curl -fsS http://localhost:8080/api/health
curl -fsS http://localhost:8080/api/health/ready
curl -fsS http://localhost:8080/api/imports/statistics
```

Dört container healthy olmalı; temiz veritabanında sayaçlar sıfırdır. Hata halinde:

```bash
docker compose -f docker-compose.release.yml logs --tail=100 backend
docker compose -f docker-compose.release.yml logs --tail=100 frontend
```

### Durdurma ve kalıcılık

```bash
docker compose -f docker-compose.release.yml stop
docker compose -f docker-compose.release.yml up -d --no-build --wait
```

`yui-dataflow-release` projesindeki `postgres_data`, `redis_data` ve `uploads_data` volume'ları veritabanı, Redis AOF ve CSV dosyalarını korur. `down` container ve ağı kaldırır; `-v` eklenmediği sürece named volume'ları silmez. Geliştirme ve benchmark ortamları ayrıdır.

### Release doğrulaması (5 Aralık 2026)

M1 MacBook Air, 8 GB RAM üzerinde her iki image oluşturuldu, üç volume ve dört sağlıklı servis doğrulandı. İlk migration çalıştı; dört tablo, boş başlangıç istatistikleri, non-root backend ve yazılabilir upload dizini kontrol edildi. İlk image boyutları backend 551 MB, frontend 101 MB idi (yerel `docker images` ölçümü, aktarım boyutu değil). Cache kullanan ikinci Compose build de başarılıydı. Aynı sentetik dosyanın iki aktarımında 20.000 işlenen, 10.000 başarılı, 10.000 mükerrer, 0 doğrulama hatası ve 0 aktif aktarım gözlendi. Bu bir tam regression, temiz-cache veya güvenlik denetimi değildir.

## Özellikler

- Multipart dosya adı, uzantı, boyut ve CSV başlık denetimleri; disk üzerinde UUID tabanlı saklama.
- Redis/BullMQ asenkron işleme, kalıcı durum ve sayaçlar.
- UTF-8 akış doğrulaması; müşteri alanlarının doğrulanması ve normalleştirilmesi; T.C. kimlik formatı ve checksum, e-posta, telefon ve tarihler.
- Eş zamanlı aktarımlarda da PostgreSQL unique constraint ile mükerrer kontrolü.
- En fazla 500 kayıtlık toplu INSERT, hata kaydı ve sayaç güncellemeleri tek transaction içinde.
- Geçmiş, sayfalı hata listesi, hata türü filtresi, stream CSV raporu ve global istatistikler.
- Açık/koyu temalı React dashboard, sürükle-bırak yükleme, sağlık ekranı, çift dilli Swagger ve mimari diyagramlar.

## Mimari

```mermaid
flowchart TD
    UI[React dashboard] --> NG[Nginx / Vite proxy]
    NG --> API[NestJS API]
    API -->|CSV| FS[Dosya deposu]
    API -->|pending| DB[(PostgreSQL)]
    D[Dispatcher] -->|Durum kontrolü| DB
    D --> Q[(Redis / BullMQ)]
    Q --> W[Worker]
    W --> R[CSV stream]
    FS --> R
    R --> V[Doğrulama]
    V --> B[500 kayıtlık transaction]
    B --> DB
    API --> S[Raporlama]
    S --> DB
```

API, dispatcher ve worker tek backend runtime içindeki mantıksal bileşenlerdir; bağımsız microservice değildir. HTTP 201 geçerli yüklemenin kabul edildiğini ve pending kaydının oluştuğunu belirtir. Worker concurrency 2'dir. Her batch atomik commit edilir; dosyanın tamamı tek transaction değildir. Bilinmeyen toplam satır sayısı için ilerleme yüzdesi uydurulmaz.

`processedRows = successRows + errorRows + duplicateRows`

Ayrıntılar: [Sistem mimarisi ve flowchart'lar](docs/ARCHITECTURE.tr.md), [Veritabanı modeli](docs/DATABASE.tr.md).

## Teknoloji yığını

| Katman | Teknolojiler |
| --- | --- |
| Backend | Node.js, NestJS, TypeScript, Zod, Node.js Streams |
| Kalıcılık | PostgreSQL 16, TypeORM, migration |
| Arka plan | Redis 7, BullMQ |
| Frontend | React, TypeScript, Redux Toolkit, RTK Query, React Router, Vite |
| Arayüz | Sass/SCSS Modules, Lucide React |
| API belgesi | Swagger / OpenAPI |
| Test | Jest, Supertest, Vitest, React Testing Library, SQL |
| Altyapı | Docker Compose, npm workspaces, Git |

## Yerel geliştirme

Node.js 24, npm workspaces, Docker Compose v2 ve 3000/5173/5432/6379 portları gerekir. Kök dizinde:

```bash
npm ci
cp .env.example .env
```

`.env` yalnızca yeni ortamda kopyalanmalıdır; mevcut ayarı ezmeyin. Compose ile aynı DB kimlik bilgilerini kullanın.

```bash
docker compose up -d --wait
npm run db:migrate
```

Ayrı terminallerde `npm run dev:backend` ve `npm run dev:frontend` çalıştırın. Dashboard `http://localhost:5173`, backend `http://localhost:3000`; sağlık `/health`, hazırlık `/health/ready`, Swagger `/docs/`, `/docs/en/`, `/docs/tr/` (JSON/YAML aynı belge yollarında `openapi.json` ve `openapi.yaml`). Vite `/api` önekini kaldırır.

```bash
curl -fsS http://localhost:3000/health/ready
npm run build
```

Terminalleri Ctrl+C ile kapatıp `docker compose stop` kullanın. Volume silmeyin.

## Örnek aktarım

[samples/customers-10000.csv](samples/customers-10000.csv) sekiz alan ve başlık dahil 10.001 kayıt içerir; kimlikler algoritmik checksum geçerli örneklerdir, doğrulanmış gerçek müşteri kimlikleri değildir. Dashboard'da **Yeni Aktarım → Aktarımı Başlat** veya:

```bash
curl -fsS -F 'file=@samples/customers-10000.csv' http://localhost:8080/api/imports/upload
```

Dönen UUID'yi yerleştirin:

```bash
ID='REPLACE_WITH_RETURNED_JOB_UUID'
curl -fsS "http://localhost:8080/api/imports/$ID"
curl -fsS "http://localhost:8080/api/imports/$ID/summary"
curl -fsS "http://localhost:8080/api/imports/$ID/errors?page=1&limit=20"
curl -fsS "http://localhost:8080/api/imports/$ID/errors/export" -o import-errors.csv
```

Terminal duruma ulaşana dek makul aralıklarla sorgulayın. Boş veritabanında ilk yükleme 10.000 başarılı, ikinci yükleme 10.000 mükerrer üretmelidir; eski veriler sonucu etkiler. Geliştirme için API tabanını `http://localhost:3000` yapın.

CSV multipart alanı `file`, uzantı `.csv`, başlık sırası:

```csv
Customer ID,First Name,Last Name,National ID,Email,Phone,Birth Date,Created Date
```

Yüklemede dosya boyutu/başlık, arka planda satır ve kayıt limitleri denetlenir. Geç bir dosya hatası önceki commit'leri geri almaz.

## REST API

| Metot | Yol | Amaç |
| --- | --- | --- |
| GET | `/` | Karşılama |
| GET | `/health` | Uygulama sağlık |
| GET | `/health/ready` | PostgreSQL ve Redis hazırlığı |
| POST | `/imports/upload` | CSV kabulü ve job oluşturma |
| GET | `/imports` | Sayfalı geçmiş |
| GET | `/imports/statistics` | Global sayaçlar |
| GET | `/imports/{id}` | Ayrıntı ve ilerleme |
| GET | `/imports/{id}/summary` | Özet ve oranlar |
| GET | `/imports/{id}/errors` | Sayfalı hatalar |
| GET | `/imports/{id}/errors/export` | CSV hata raporu |

UUID v4; varsayılan page 1, limit 20, maksimum limit 100 ve page 100.000; filtre `validation` veya `duplicate`. Hazırlık hatası 503. Swagger 10 operasyon ve 14 şemayı belgeler. [API rehberi](docs/API.tr.md) ve [İngilizce](docs/openapi.json) ve [Türkçe](docs/openapi.tr.json) v1.0.2 OpenAPI snapshot.

## Testler

5 Aralık 2026 v1.0.0 ölçümleri: bağımlılık temizliğinden sonra 204 kontrol, önceki milestone'da 3 izole runtime testi; toplam 207. Bu tek bir taze full regression değildir.

| Test | Geçen |
| --- | ---: |
| Backend unit | 91 |
| HTTP E2E (6 Swagger dahil) | 56 |
| SQL integrity | 7 |
| İzole runtime | 3 |
| Frontend | 50 |
| Toplam | 207 |

6 Aralık 2026 tarihinde YUI-018 sürüm numarası güncellenmeden önce 214 kontrol başarılı oldu (91 backend unit, 59 HTTP E2E, 54 frontend, 7 SQL ve 3 izole runtime). v1.0.2 başlatıcı smoke kontrolleri ayrıdır; son sürüm için tam test setini yeniden çalıştırın.

```bash
npm run test:backend
npm run test:e2e
npm run test:database
npm run test:frontend
npm run build
```

Uygun yerel altyapı ve migration gerekir. HTTP E2E öncesinde geliştirme backend'ini durdurun; dispatcher test job'larını tüketmemeli. E2E seri çalışır. Production verisinde test etmeyin.

```bash
docker compose -f docker-compose.runtime-test.yml up -d --wait
(
  export DB_HOST=127.0.0.1 DB_PORT=55432 DB_NAME=yui_runtime_test
  export DB_USER=yui_test_user DB_PASSWORD=yui_runtime_test_password
  export REDIS_HOST=127.0.0.1 REDIS_PORT=56379
  npm run db:migrate &&
  npm run test:e2e --workspace=apps/backend -- --runInBand \
    --testRegex 'runtime\.integration-spec\.ts$'
)
docker compose -f docker-compose.runtime-test.yml stop
```

Benchmark ve runtime ortamlarını aynı portlarda birlikte çalıştırmayın. Frontend component testleri gerçek tarayıcı E2E değildir; Swagger testleri seçili sözleşme özelliklerini doğrular.

## Performans

M1/8 GB, Node.js 24, Docker PostgreSQL 16/Redis 7; üç ardışık geçerli sentetik veri kümesi:

| Kayıt | İşleme süresi (sn) | Kayıt/sn | En yüksek örneklenmiş RSS (MiB) |
| ---: | ---: | ---: | ---: |
| 10.000 | 0,757 | 13.210,04 | 146,42 |
| 100.000 | 10,569 | 9.461,63 | 193,64 |
| 1.000.000 | 110,090 | 9.083,48 | 199,69 |

SQL ile 1.110.000 farklı müşteri ve her iki kimlik türünün benzersizliği doğrulandı. En büyük işin istemci süresi 112,205 sn. Bunlar tekil koşu ölçümleridir; SLA, sürekli bellek zirvesi veya sızıntısızlık garantisi değildir. [Performans raporu](PERFORMANCE.tr.md).

## Güvenlik ve sınırlamalar

Helmet, kısıtlı geliştirme CORS, request ID, yerel rate limiting, yükleme kontrolleri, parametreli SQL, constraint'ler, merkezi güvenli hatalar, CSV formula injection önlemleri vardır. 5 Aralık npm audit: kullanılmayan `@nestjs/mau` kaldırılınca 25 bulgu 20'ye düştü (1 düşük, 19 orta, 0 yüksek); `npm audit --omit=dev` 0 bulgu. Bu anlık bağımlılık taraması container veya uygulama güvenliğini garanti etmez.

Kimlik doğrulama/rol/tenant, dağıtık rate limit, dosya saklama politikası, kullanıcı kotası, TLS, güvenli sır yönetimi, izleme, backup/restore ve çoklu instance kurtarma henüz yoktur. Proxy nedeniyle farklı istemciler aynı rate-limit kimliğini paylaşabilir. Tek backend için otomatik migration vardır; çoklu replica eşzamanlı migration garantisi yoktur. Batch commit'leri dosya çapında geri alınmaz; exactly-once garantisi yoktur. Worker aynı dosya deposuna erişmelidir. Eşzamanlı milyonluk yük ve tam tarayıcı E2E veya formal erişilebilirlik/güvenlik denetimi kapsam dışıdır. [Güvenlik rehberi](docs/SECURITY.tr.md).

## Depo rehberi

```text
apps/backend/                    NestJS API, worker, migration, test ve Dockerfile
apps/frontend/                   React, state, test, Dockerfile ve nginx.conf
scripts/                         Başlatma, SQL integrity ve benchmark
  start.mjs                      Tek komutla başlatma ve HTTP smoke kontrolleri
samples/customers-10000.csv       Sentetik örnek
docs/                            API, mimari, veritabanı, güvenlik (EN/TR)
docs/openapi.json                v1.0.2 İngilizce sözleşme snapshot
docs/openapi.tr.json             v1.0.2 Türkçe sözleşme snapshot
README.md / README.tr.md          Kurulum ve proje rehberi
PERFORMANCE.md / PERFORMANCE.tr.md Performans ölçümleri
docker-compose.yml               Geliştirme altyapısı
docker-compose.release.yml       Dört servisli yerel release
docker-compose.runtime-test.yml  İzole runtime/benchmark
.env.example                     Yerel ortam şablonu
package.json                     Workspace komutları
```

Fiziksel şema için migration, HTTP sözleşmesi için controller/DTO ve çalışan OpenAPI belgesi esas alınır. Snapshot sözleşme değiştiğinde yeniden üretilmelidir.
