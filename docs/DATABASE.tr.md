# YUI DataFlow — Veritabanı tasarımı

[English](DATABASE.md) | [Türkçe](DATABASE.tr.md)

PostgreSQL aktarım metadata, kabul edilen müşteriler ve reddedilen kayıtların esas kaynağıdır. TypeORM entity ve açık migration'lar fiziksel şemayı tanımlar. `apps/backend/src/database/migrations/` altında ilk migration bulunur; otomatik synchronize kapalıdır.

## Mantıksal model

```mermaid
erDiagram
    IMPORT_JOBS ||--o{ CUSTOMERS : icerir
    IMPORT_JOBS ||--o{ IMPORT_ERRORS : kaydeder
```

| Tablo | Görev |
| --- | --- |
| `import_jobs` | Dosya üst verileri, yaşam döngüsü, sayaç ve zamanlar |
| `customers` | Kabul edilen normalleştirilmiş müşteri ve kaynak job/satır |
| `import_errors` | Reddedilen kayıt numarası, kategori, güvenli neden ve tarih |

Fiziksel şemanın kaynağı entity ve migration dosyalarıdır. Ayrıntılı ER için [Mimari](ARCHITECTURE.tr.md).

## Bütünlük kuralları

- Job UUID ve storage key benzersizdir. Customer ID ve National ID tüm aktarım işleri genelinde unique; job + kaynak satırı da unique.
- Hatalarda job + satır unique; müşteri ve hata foreign key ile mevcut job'a bağlıdır.
- Sayaçlar negatif olamaz; processed = success + error + duplicate; bilinen toplam aşılamaz.
- Kaynak kayıt numarası başlığı içerir, veri 2'den başlar; tırnaklı çok satırlı alanda fiziksel satır değil mantıksal CSV kaydıdır.
- National ID formatı DB'de, checksum uygulamada kontrol edilir; gerçek kimlik sicili sorgulanmaz.

## Transaction ve mükerrer tespiti

Batch, job satırını kilitler; checkpoint doğrular, parametreli bulk INSERT ve conflict handling ile müşteri ekler, hataları ve sayaçları aynı transaction'da yazar. Unique constraint eş zamanlı çakışmaları çözer. Geç hata önceden commit edilen batch'leri geri almaz. Replay işlenmiş satırları atlar; her altyapı arızasında exactly-once garantisi yoktur. Migration index'leri unique, geçmiş ve hata raporlamasını destekler. CSV hata export keyset batch kullanır. Global istatistik müşterileri değil job sayaçlarını toplar.

## Yerel denetim

```sh
npm run db:migrate
npm run db:show
npm run test:database
```

Son komut rollback transaction içinde yedi bütünlük kontrolü yapar. Production DB'de çalıştırmayın.

```sh
docker compose exec postgres psql -U yui_user -d yui_dataflow
```

```sql
\d+ import_jobs
\d+ customers
\d+ import_errors
```

```sql
SELECT COUNT(*) AS total_imports,
       COUNT(*) FILTER (WHERE status IN ('pending', 'processing')) AS active_imports,
       COALESCE(SUM(processed_rows), 0) AS processed_rows,
       COALESCE(SUM(success_rows), 0) AS success_rows,
       COALESCE(SUM(error_rows), 0) AS error_rows,
       COALESCE(SUM(duplicate_rows), 0) AS duplicate_rows
FROM import_jobs;
```

[Yöntem ve performans](../PERFORMANCE.tr.md). Backup, retention, partitioning ve çoklu instance kurtarma mevcut kapsam dışındadır.
