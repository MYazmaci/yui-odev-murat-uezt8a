# YUI DataFlow — Performans benchmark

[English](PERFORMANCE.md) | [Türkçe](PERFORMANCE.tr.md)

**Tarih:** 5 Aralık 2026
**Ticket:** YUI-014
**Sonuç:** Üç yük de PASS

## 1. Yönetici özeti

Tek CSV'den 1.000.000 sentetik müşteri kaydı **110,090 saniye backend işleme süresinde**, **9.083,48 kayıt/sn** hızla aktarıldı. İstemcinin gözlediği süre 112,205 sn; en yüksek örneklenen RSS 199,69 MiB, V8 heap used 90,59 MiB. Üç ardışık yük sonunda 1.110.000 müşteri, 1.110.000 ayrı Customer ID ve National ID bulundu; hata ve mükerrer sıfır. Bu belirli test ortamının ölçümüdür, production garantisi değildir.

## 2. Ortam ve mimari

| Bileşen | Yapılandırma |
|---|---|
| Host | Apple MacBook Air M1, 8 GB RAM |
| Çalışma ortamı | Node.js 24; derlenmiş NestJS |
| Veritabanı | PostgreSQL 16 Alpine |
| Kuyruk | Redis 7 Alpine / BullMQ |
| DB ve Redis kurulumu | Docker Compose; izole benchmark projesi |
| Docker stats bellek sınırı | 3.827 GiB |
| HTTP | Localhost, port 3301 |
| PostgreSQL / Redis host portları | 55432 / 56379 |
| CSV okuma parçası | 64 KiB |
| DB batch boyutu | 500 kayıt |
| Worker concurrency | 2 |
| Benchmark eşzamanlılığı | Aynı anda bir aktarım |
| İstemci sorgu aralığı | 2 saniye |
| Backend bellek örnekleme aralığı | 500 ms (nominal) |

CSV diske yazılır, PostgreSQL pending job oluşturur, dispatcher BullMQ'ya iletir. Worker UTF-8 ve alan doğrulamasıyla akış halinde okur. Parametreli SQL, transaction, unique constraint ve atomik sayaçlar kullanılır.

## 3. İş yükü ve yöntem

`generate-customers.mjs` bütün veri kümesini bellekte biriktirmeden sentetik dosyalar üretir. Ayrık ID aralıklarıyla 10 bin, 100 bin, 1 milyon kayıt oluşturulur. Gerçek HTTP upload kullanılır; doğrudan DB import yapılmaz. Başlangıçta boş izole DB ve aynı backend üzerinde sıralı koşulur. Job terminal duruma kadar sorgulanır; toplam, başarılı, hata ve mükerrer sayıları doğrulanır. `memory-sampler.cjs` backend'i örnekler; istemci benchmark zaman penceresiyle eşleştirilir. Sonunda bağımsız SQL denetimi yapılır. National ID checksum ile sentetik üretilmiştir; gerçek müşteri verisi değildir.

## 4. Ölçülen performans

| Metrik | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| CSV boyutu (bayt) | 1,240,081 | 12,400,081 | 124,000,081 |
| CSV boyutu (MiB, yaklaşık) | 1.18 | 11.83 | 118.26 |
| Beklenen batch sayısı | 20 | 200 | 2,000 |
| HTTP yükleme süresi (ms) | 50 | 139 | 556 |
| Kuyruk bekleme (ms) | 97 | 1,425 | 1,214 |
| Backend işleme (ms) | 757 | 10,569 | 110,090 |
| Backend hız (kayıt/sn) | 13,210.04 | 9,461.63 | 9,083.48 |
| İstemci toplam süre (ms) | 2,069 | 12,249 | 112,205 |
| İşlenen kayıt | 10,000 | 100,000 | 1,000,000 |
| Başarılı kayıt | 10,000 | 100,000 | 1,000,000 |
| Doğrulama hatası | 0 | 0 | 0 |
| Mükerrer kayıt | 0 | 0 | 0 |
| Final durum | completed | completed | completed |
| Benchmark kontrolü | PASS | PASS | PASS |

Backend hız = işlenen satır / backend işleme süresi. İstemci süresi upload, kuyruk, işleme ve polling gecikmesini içerir; zaman sınırları farklı olduğundan değerler tam toplanabilir olmayabilir. Üç bağımsız koşuda toplam 1.110.000 başarı, 121,416 sn backend işleme.

## 5. Backend bellek ölçümü

MiB = 1.048.576 bayt. Aynı backend süreç PID 2984.

| Metrik | 10,000 | 100,000 | 1,000,000 |
|---|---:|---:|---:|
| Örnek sayısı | 4 | 24 | 223 |
| En yüksek örneklenmiş RSS | 146.42 | 193.64 | 199.69 |
| Ortalama RSS | 145.07 | 144.75 | 164.32 |
| En yüksek heap used | 64.39 | 88.50 | 90.59 |
| Ortalama heap used | 56.57 | 58.57 | 63.51 |
| En yüksek heap total | 109.33 | 175.83 | 178.83 |
| Ortalama heap total | 109.02 | 131.99 | 176.98 |
| En yüksek external bellek | 7.42 | 11.45 | 11.94 |
| Ortalama external bellek | 6.60 | 7.29 | 8.02 |
| En yüksek array buffers | 3.59 | 7.62 | 7.61 |
| Ortalama array buffers | 2.76 | 3.45 | 3.91 |

RSS backend resident memory'dir, tüm sistem değil. Array buffers external belleğe dahildir, kategoriler toplanarak RSS bulunmaz. Periyodik ölçüm kısa zirveleri kaçırabilir; 10 bin koşusunda dört örnek vardır. 100 binden 1 milyona RSS +6,05 MiB (%3,12), heap used +2,09 MiB (%2,36), süre yaklaşık 10,42 kat, hız yaklaşık %4 düşüş. Sınırlı buffering tasarımıyla tutarlı; sabit bellek veya leak-free kanıtı değildir.

## 6. DB tutarlılığı ve depolama

| Kontrol | Gözlenen sonuç |
|---|---:|
| Toplam müşteri | 1,110,000 |
| Benzersiz customer ID | 1,110,000 |
| Benzersiz national ID | 1,110,000 |
| Tamamlanan benchmark job | 3 |
| Tüm job doğrulama hataları | 0 |
| Tüm job mükerrer kayıtları | 0 |

Üç job toplam, processed ve success değerleri eşleşti; SQL ve API sayaçları uyumlu.

| PostgreSQL depolama metriği | Gözlenen boyut |
|---|---:|
| Tüm veritabanı | 360 MB |
| Müşteri relation (index dahil) | 352 MB |
| Müşteri indexleri | 168 MB |
| Index hariç relation (yaklaşık fark) | 184 MB |

`pg_size_pretty` yuvarlatılmış değerleridir. Index'ler relation boyutunun yaklaşık %47,7'si; fark yardımcı depolamayı içerebilir. DB boyutu WAL ve upload dosyaları dahil tüm disk tüketimi değildir.

## 7. Benchmark sonrası Docker snapshot

| Metrik | PostgreSQL | Redis |
|---|---:|---:|
| CPU | 1.02% | 0.75% |
| Bellek kullanımı | 177.7 MiB | 11.23 MiB |
| Görüntülenen bellek sınırı | 3.827 GiB | 3.827 GiB |
| Ağ I/O (alınan / gönderilen) | 334 MB / 21 MB | 382 kB / 143 kB |
| Blok I/O (okuma / yazma) | 0 B / 2.05 GB | 0 B / 4.1 kB |
| PIDs | 7 | 6 |

İşlem sonrasındaki tek snapshot, peak değil. Ağ/blok I/O kümülatif. Gösterilen bellek limiti her container için ayrı tahsis değildir. Container memory ve backend RSS farklı ölçümlerdir; tam host profili oluşturmaz.

## 8. Yeniden üretme

Node.js 24, kurulu bağımlılıklar, derlenmiş backend, Docker Compose ve 3301/55432/56379 boş portları gerekir. Aynı porttaki eski runtime/benchmark durdurulmalı. Yeni boş izole DB ve kullanılmayan çıktı adları kullanılmalı; aynı CSV mükerrer üretecektir. Geliştirme DB'sini resetlemeyin.

### 8.1 Girdi üretme

```bash
mkdir -p benchmark-output
node scripts/benchmark/generate-customers.mjs 10000 100000000
node scripts/benchmark/generate-customers.mjs 100000 100010000
node scripts/benchmark/generate-customers.mjs 1000000 100110000
wc -l benchmark-output/customers-*.csv
```

Generator mevcut dosyaların üzerine yazmaz.

### 8.2 İzole altyapı ve backend

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml up -d --wait
```

Ayrı terminal:

```bash
(
  export DB_HOST=127.0.0.1 DB_PORT=55432 DB_NAME=yui_runtime_test
  export DB_USER=yui_test_user DB_PASSWORD=yui_runtime_test_password
  export REDIS_HOST=127.0.0.1 REDIS_PORT=56379 PORT=3301
  export BENCHMARK_MEMORY_FILE="$PWD/benchmark-output/memory.jsonl"
  npm run db:migrate && (
    cd apps/backend &&
    node --require ../../scripts/benchmark/memory-sampler.cjs dist/main.js
  )
)
```

Kimlik bilgileri yerel test değerleridir. Upload öncesi readiness ve boş müşteri tablosu doğrulanır.

### 8.3 İş yükü

İkinci terminal:

```bash
node scripts/benchmark/run-benchmark.mjs 10000 &&
node scripts/benchmark/run-benchmark.mjs 100000 &&
node scripts/benchmark/run-benchmark.mjs 1000000
```

Çıktılar `benchmark-output/result-10000.json`, `result-100000.json`, `result-1000000.json`, `memory.jsonl`. Ham log ve büyük sentetik dosyalar Git dışındadır.

### 8.4 SQL kontrolü

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml exec -T postgres \
  psql -U yui_test_user -d yui_runtime_test -c "
SELECT COUNT(*) AS total_customers,
       COUNT(DISTINCT customer_id) AS unique_customers,
       COUNT(DISTINCT national_id) AS unique_national_ids
FROM customers;

SELECT file_name, status, total_rows, processed_rows,
       success_rows, error_rows, duplicate_rows
FROM import_jobs ORDER BY uploaded_at;

SELECT pg_size_pretty(pg_database_size(current_database())) AS database_size,
       pg_size_pretty(pg_total_relation_size('customers')) AS customers_total_size,
       pg_size_pretty(pg_indexes_size('customers')) AS customers_indexes_size;
"

docker stats --no-stream yui-benchmark-postgres-1 yui-benchmark-redis-1
```

Backend'i Ctrl+C ile durdurduktan sonra:

```bash
docker compose -p yui-benchmark -f docker-compose.runtime-test.yml stop
```

## 9. Sınırlamalar ve yorum

- Her yük bir kez sıralı, büyüyen DB ve ortak backend üzerinde çalıştırıldı; cold-start ortalaması/istatistiksel dağılım değil.
- Hata ağırlıklı veya eşzamanlı milyonluk dosyalar benchmark edilmedi.
- CPU ve container zirve belleği sürekli ölçülmedi; örnekleme sonlu ve küçük ek yüke sahip.
- En büyük koşuda 620.000–660.000 civarı geçici hız düşüşünün nedeni belirlenmedi; checkpoint, disk veya GC olarak atfedilmez.
- Bu host'ta tek dosya 1 milyon sınırını doğrular; daha yüksek kapasite/SLA garanti etmez.
- Ayrı integration testleri karışık kayıt, küçük eşzamanlı işler ve cross-file duplicate; manuel Redis stop/start pending iş kurtarmasını gösterdi, tüm crash/data loss senaryolarını değil.

## 10. Sonuç

Tek milyonluk CSV bu ortamda başarıyla işlendi. Atomik sayaç, DB uniqueness ve toplamlar doğrulandı. 9.000 kayıt/sn üzeri ve 200 MiB altı örneklenmiş RSS ile 500 kayıtlık batch ayarı bu test için yeterliydi.
