# YUI DataFlow — REST API

[English](API.md) | [Türkçe](API.tr.md)

Geliştirme backend'i `http://localhost:3000`, Docker release API tabanı `http://localhost:8080/api` adresidir. Vite ve Nginx `/api` ön ekini NestJS'e iletmeden kaldırır. Swagger `/docs/`, `/docs/en/`, `/docs/tr/` yollarındadır; Docker'da `/api` önekiyle açılır. Her dilin `openapi.json` ve `openapi.yaml` çıktısı vardır. [İngilizce](openapi.json) ve [Türkçe](openapi.tr.json) v1.0.2 OpenAPI snapshot belgeleri çalışan uygulamadan üretilmiştir. `SWAGGER_ENABLED=true` production bootstrap'ta Swagger'ı açabilir; yerel release varsayılan açık, `YUI_RELEASE_SWAGGER_ENABLED=false` ile kapatılabilir. UI istek gönderme metotları kapalıdır; API sözleşmesi ve cevap değerleri çevrilmez.

## Uç noktalar

| Metot | Yol | Başarı | Amaç |
| --- | --- | --- | --- |
| GET | `/` | 200 | Karşılama |
| GET | `/health` | 200 | Uygulama sağlık |
| GET | `/health/ready` | 200 | PostgreSQL/Redis hazırlığı; erişilemezse 503 |
| POST | `/imports/upload` | 201 | CSV kabulü ve aktarım oluşturma |
| GET | `/imports` | 200 | Sayfalı geçmiş |
| GET | `/imports/statistics` | 200 | Global sayaçlar |
| GET | `/imports/{id}` | 200 | Üst veri, sayaç, ilerleme |
| GET | `/imports/{id}/summary` | 200 | Özet ve oranlar |
| GET | `/imports/{id}/errors` | 200 | Sayfalı reddedilen kayıtlar |
| GET | `/imports/{id}/errors/export` | 200 | Akış halinde CSV hata raporu |

UUID v4 kullanılır; varsayılan page=1, limit=20, üst sınırlar page=100000, limit=100. Hata filtresi `validation` veya `duplicate`.

## Örnek kullanım

Depo kökünde ve altyapı çalışırken:

```sh
curl -fsS http://localhost:3000/health/ready
curl -fsS -F 'file=@samples/customers-10000.csv' \
  http://localhost:3000/imports/upload
ID='REPLACE_WITH_RETURNED_JOB_UUID'
curl -fsS "http://localhost:3000/imports/$ID"
curl -fsS 'http://localhost:3000/imports?page=1&limit=20'
curl -fsS http://localhost:3000/imports/statistics
curl -fsS "http://localhost:3000/imports/$ID/summary"
curl -fsS "http://localhost:3000/imports/$ID/errors?page=1&limit=20&errorType=duplicate"
curl -fsS "http://localhost:3000/imports/$ID/errors/export" -o import-errors.csv
```

HTTP 201 pending job metadata döndürür; işleme tamamlanmış değildir. `completed`, `partially_completed` veya `failed` olana kadar makul aralıklarla detay sorgulanır. Aktif işte rapor değişebilir; arayüz final raporu terminal durumda gösterir. Aynı dosyayı yeniden yüklemek mükerrer üretebilir.

## CSV sözleşmesi

Multipart `file` alanında tek `.csv`, sırası değişmeyen başlık:

```csv
Customer ID,First Name,Last Name,National ID,Email,Phone,Birth Date,Created Date
```

512 MiB ve 1.000.000 veri kaydı sınırı. Dosya boyutu/başlık yüklemede, satırlar ve kayıt sayısı arka planda denetlenir. Geç dosya hatası önceki batch commit'lerini geri almaz.

## Cevap kuralları

Üst veri: dosya adı, bayt cinsinden ondalık string boyut, durum, sayaçlar, zamanlar, hata nedeni ve ilerleme. Bilinmeyen toplam, yüzde, zaman ve süreler null olabilir. Reddedilen kayıt sayısı doğrulama + mükerrer; oranlar yüzde cinsindendir. Sayfalı cevap `items` ve `pagination` (`page`, `limit`, `total`, `totalPages`). Hata kayıtları kaynak kayıt numarası, kategori, neden, tarih içerir; ham müşteri verisi dönmez. Global sayaçlar tüm job'ları kapsar.

CSV `text/csv; charset=utf-8`, `Content-Disposition` attachment ve no-store ile gönderilir. Header gönderildikten sonra kesilen stream normal JSON hata gövdesi dönmeyebilir.

## Hata ve istek sınırları

Genel hata gövdesi `statusCode`, `error`, `message`, `requestId`, `timestamp`; readiness 503 bağımlılık durumlarını ayrı yapı ile döndürür. Request ID loglarla eşleştirilebilir. 400 geçersiz girdi, 404 bilinmeyen job, 413 boyut, 429 rate limit, 500 beklenmeyen hata. Genel 120/60 sn, upload 20/60 sn; dağıtık limit veya yetkilendirme değildir. [Güvenlik](SECURITY.tr.md).

## Sözleşme testleri

v1.0.0 altı Swagger E2E testi UI, metadata, 10 operasyon, şemalar, multipart ve CSV kontratını kapsar. YUI-018 üç ek test İngilizce alias, Türkçe sözleşme eşitliği ve iki UI rotasını denetler; bu üç test 6 Aralık 2026 regresyonunda başarılı olmuştur. Bunlar tam OpenAPI uygunluk veya runtime testi yerine geçmez.
