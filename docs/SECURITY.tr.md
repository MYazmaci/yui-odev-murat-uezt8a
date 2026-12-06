# YUI DataFlow — Güvenlik

[English](SECURITY.md) | [Türkçe](SECURITY.tr.md)

## Uygulanan kontroller

- Helmet, kısıtlı geliştirme CORS, request ID, yapılandırılmış log, beklenmeyen sunucu hatalarının temizlenmesi.
- Uygulama yerel rate limit: varsayılan 120 istek/60 sn, upload 20/60 sn.
- Multipart uzantı, boyut, dosya adı, CSV başlık ve UTF-8, kayıt boyutu ve satır sayısı denetimi.
- Alan doğrulama ve normalizasyon, parametreli SQL, unique/FK constraint ve transaction bütünlüğü.
- UUID tabanlı storage adı; normal API yanıtında storage kimliği yok; raporda ham reddedilen müşteri verisi yok.
- CSV formül enjeksiyonu önlemi ve escaping.
- Production bootstrap Swagger'ı varsayılan kapatır; `SWAGGER_ENABLED=true` ile açılır. Loopback release varsayılan açık; `YUI_RELEASE_SWAGGER_ENABLED=false` ile kapatılabilir. UI gönderim metotları kapalıdır; controller guard'ları tek başına Swagger rotalarını korumaz.

Bu kontroller kimlik doğrulama, yetkilendirme veya güvenlik denetiminin yerini tutmaz.

## Bağımlılık denetimi — 5 Aralık 2026

Kullanılmayan backend dev bağımlılığı `@nestjs/mau` ve deploy script'i kaldırıldı (42 paket).

| Önem | Önce | Sonra |
| --- | ---: | ---: |
| Kritik | 0 | 0 |
| Yüksek | 2 | 0 |
| Orta | 20 | 19 |
| Düşük | 3 | 1 |
| Toplam | 25 | 20 |

`npm audit --omit=dev` önce ve sonra 0 bilinen bulgu. Önceki yüksek bulgular MAU üzerinden `tmp` ve `undici`, kalanlar Jest/Nest CLI üzerinden `glob` ve `minimatch`. Önerilen `ts-jest` breaking değişikliği nedeniyle zorunlu audit fix uygulanmadı. Temizlik sonrası iki build ve 204 kontrol (91 unit, 56 HTTP E2E, 50 frontend, 7 SQL) başarılı; 3 runtime testi önceki milestone'da geçti. Bunlar v1.0.0 tarihsel sonuçlarıdır.

Audit o andaki registry advisories ve bağımlılık grafiğini kapsar; uygulama mantığı, Node built-in, OS, container, deployment veya bilinmeyen açıklar için garanti değildir. Production image gereksiz dev paketlerini içermemeli; CI/build de korunmalıdır.

## Sınırlamalar ve canlı ortam gereksinimleri

Yerel demo/teknik değerlendirme; auth, RBAC, tenant ayrımı, kota, otomatik retention, dağıtık rate limit yok. CORS erişim kontrolü değildir. Nginx loopback bağlıdır; gerçek internete açmayın. Proxy üzerinden rate limit kimlikleri ortak olabilir. Yalnızca sentetik verilerle demo yapın. Gerçek veride TLS, network kısıtı, güvenli sır yönetimi, erişim kontrolü, least privilege, yedekleme, silme/retention ve izleme gereklidir. `.env`, yüklenen veriler, parolalar ve benchmark çıktıları commit edilmemeli. CI'da dependency/container taraması, recovery testleri, DoS senaryoları, kota ve worker sahipliği için fencing/operasyonel uzlaştırma eklenmesi önerilir.
