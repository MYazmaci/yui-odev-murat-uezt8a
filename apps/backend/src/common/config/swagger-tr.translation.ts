import type { OpenAPIObject } from '@nestjs/swagger';

// İngilizce API metinleri ve Türkçe karşılıkları. API alanları değişmez.
const translations: Readonly<Record<string, string>> = {
  "Aggregates import job counters without scanning customer records.": "Müşteri kayıtlarını taramadan aktarım işi sayaçlarını toplar.",
  "All infrastructure services are available": "Tüm altyapı servisleri erişilebilir",
  "Application and infrastructure health": "Uygulama ve altyapı sağlık kontrolleri",
  "Application information": "Uygulama bilgileri",
  "Application is running": "Uygulama çalışıyor",
  "Application welcome message": "Uygulama karşılama mesajı",
  "CSV attachment filename": "CSV ek dosyasının adı",
  "CSV file containing customer records. Maximum file size: 512 MiB. Maximum supported data rows: 1,000,000.": "Müşteri kayıtlarını içeren CSV dosyası. En büyük dosya boyutu: 512 MiB. Desteklenen en fazla veri satırı: 1.000.000.",
  "CSV record number including the header row.": "Başlık satırı dahil CSV kayıt numarası.",
  "CSV upload and import management": "CSV yükleme ve aktarım yönetimi",
  "Checks PostgreSQL and Redis connectivity. Returns HTTP 503 if a required service is unavailable.": "PostgreSQL ve Redis bağlantılarını denetler. Gerekli bir servis erişilemezse HTTP 503 döndürür.",
  "Database identifier represented as a string.": "Metin biçiminde gösterilen veritabanı kimliği.",
  "Downloadable CSV error report": "İndirilebilir CSV hata raporu",
  "File size in bytes, represented as a string.": "Metin biçiminde gösterilen bayt cinsinden dosya boyutu.",
  "File size limit exceeded": "Dosya boyutu sınırı aşıldı",
  "Filter records by error category": "Kayıtları hata kategorisine göre filtreler",
  "Global import statistics": "Genel aktarım istatistikleri",
  "High-volume customer data import and processing API. Supports asynchronous CSV processing, validation, duplicate detection, progress tracking, statistics and streaming error reports.": "Yüksek hacimli müşteri verisi aktarım ve işleme API’si. Asenkron CSV işleme, doğrulama, mükerrer kayıt tespiti, ilerleme takibi, istatistikler ve akış tabanlı hata raporlarını destekler.",
  "Import job UUID v4": "Aktarım işinin UUID v4 kimliği",
  "Import job created successfully": "Aktarım işi başarıyla oluşturuldu",
  "Import job details": "Aktarım işi ayrıntıları",
  "Import job not found": "Aktarım işi bulunamadı",
  "Import summaries and error reports": "Aktarım özetleri ve hata raporları",
  "Import summary report": "Aktarım özet raporu",
  "Internal server error": "Sunucu iç hatası",
  "Invalid UUID or error type": "Geçersiz UUID veya hata türü",
  "Invalid UUID, pagination or error type": "Geçersiz UUID, sayfalama veya hata türü",
  "Invalid import UUID": "Geçersiz aktarım UUID kimliği",
  "Invalid pagination parameters": "Geçersiz sayfalama parametreleri",
  "Missing file, invalid extension or CSV headers": "Eksik dosya, geçersiz uzantı veya CSV başlıkları",
  "One or more infrastructure services are unavailable": "Bir veya daha fazla altyapı servisine erişilemiyor",
  "Paginated import error records": "Sayfalanmış aktarım hata kayıtları",
  "Paginated import jobs": "Sayfalanmış aktarım işleri",
  "Progress percentage when the total row count is known.": "Toplam satır sayısı bilindiğinde ilerleme yüzdesi.",
  "Returns application status without checking external infrastructure dependencies.": "Dış altyapı bağımlılıklarını denetlemeden uygulama durumunu döndürür.",
  "Returns import metadata, processing status, counters and progress.": "Aktarım üst verilerini, işleme durumunu, sayaçları ve ilerlemeyi döndürür.",
  "Returns paginated import jobs ordered by upload date descending.": "Aktarım işlerini yükleme tarihine göre azalan sırada ve sayfalanmış olarak döndürür.",
  "Returns processing counters, rejected row count, success rates, error rates and performance metrics.": "İşleme sayaçlarını, reddedilen satır sayısını, başarı ve hata oranlarını, performans metriklerini döndürür.",
  "Returns validation and duplicate errors with server-side pagination and optional filtering.": "Doğrulama ve mükerrer kayıt hatalarını sunucu tarafında sayfalama ve isteğe bağlı filtreleme ile döndürür.",
  "Streams error records using bounded batches and supports optional error category filtering. The CSV file is not buffered entirely in application memory.": "Hata kayıtlarını sınırlı boyutlu gruplarla akış halinde gönderir ve isteğe bağlı hata kategorisi filtresini destekler. CSV dosyasının tamamı uygulama belleğine alınmaz.",
  "Too many requests": "Çok fazla istek",
  "Validates CSV headers and creates a pending import job. Customer records are processed asynchronously. Successful upload does not indicate completed processing.": "CSV başlıklarını doğrular ve bekleyen bir aktarım işi oluşturur. Müşteri kayıtları asenkron işlenir. Başarılı yükleme, işlemenin tamamlandığı anlamına gelmez.",
  "Check application liveness": "Uygulamanın çalıştığını kontrol et",
  "Check infrastructure readiness": "Altyapının hazır olduğunu kontrol et",
  "Download import error report as CSV": "Aktarım hata raporunu CSV olarak indir",
  "Get application welcome message": "Uygulama karşılama mesajını getir",
  "Get global import statistics": "Genel aktarım istatistiklerini getir",
  "Get import job details": "Aktarım işi ayrıntılarını getir",
  "Get import summary report": "Aktarım özet raporunu getir",
  "List import error records": "Aktarım hata kayıtlarını listele",
  "List import jobs": "Aktarım işlerini listele",
  "Upload a customer CSV file": "Müşteri CSV dosyası yükle",
  "YUI DataFlow API": "YUI DataFlow API Dokümantasyonu"
};

const tagTranslations: Readonly<Record<string, string>> = {
  App: 'Uygulama',
  Application: 'Uygulama',
  Health: 'Sistem Sağlığı',
  Imports: 'Aktarımlar',
  Reports: 'Raporlar',
};

/** Yalnızca dokümantasyon metinlerini çevirir; örnek ve sözleşme değerlerine dokunmaz. */
function translateMetadata(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(translateMetadata);
    return;
  }

  if (value === null || typeof value !== 'object') return;

  const record = value as Record<string, unknown>;
  for (const [key, child] of Object.entries(record)) {
    if (['example', 'examples', 'default', 'enum'].includes(key)) continue;
    if (['summary', 'description', 'title'].includes(key) && typeof child === 'string') {
      record[key] = translations[child] ?? child;
    } else {
      translateMetadata(child);
    }
  }
}

/** Orijinal İngilizce belgeyi değiştirmeden Türkçe OpenAPI belgesi üretir. */
export function translateOpenApiToTurkish(document: OpenAPIObject): OpenAPIObject {
  const translated = structuredClone(document);
  translateMetadata(translated);

  for (const tag of translated.tags ?? []) {
    tag.name = tagTranslations[tag.name] ?? tag.name;
  }

  for (const path of Object.values(translated.paths)) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'] as const) {
      const operation = path[method];
      if (operation?.tags) {
        operation.tags = [...new Set(operation.tags.map(tag => tagTranslations[tag] ?? tag))];
      }
    }
  }

  return translated;
}
