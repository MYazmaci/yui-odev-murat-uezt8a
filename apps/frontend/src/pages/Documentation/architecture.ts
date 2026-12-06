export type DocumentationLanguage = "tr" | "en";

type Localized = readonly [string, string];

type DiagramNode = {
  x: number;
  y: number;
  title: Localized;
  detail: Localized;
};

export type Diagram = {
  id: string;
  title: Localized;
  description: Localized;
  height: number;
  nodes: DiagramNode[];
  edges: string[];
};

// Türkçe ve İngilizce metinleri aynı diyagram yapısından seçer.
export function localized(text: Localized, language: DocumentationLanguage) {
  return text[language === "tr" ? 0 : 1];
}

// Düğümler 220 × 64; oklar veri akışı ve bağımlılıkları gösterir.
export const diagrams: Diagram[] = [
  {
    id: "system",
    title: ["Komple sistem mimarisi", "Complete system architecture"],
    description: [
      "Sadece Nginx 8080 portundan erişilebilir. API, dispatcher ve worker aynı NestJS sürecindedir. PostgreSQL, Redis ve CSV dosyaları ayrı kalıcı volume'larda tutulur.",
      "Only Nginx is published on port 8080. The API, dispatcher and worker share one NestJS process. PostgreSQL, Redis and CSV files use separate persistent volumes.",
    ],
    height: 615,
    nodes: [
      { x: 280, y: 12, title: ["Tarayıcı", "Browser"], detail: ["127.0.0.1:8080", "127.0.0.1:8080"] },
      { x: 280, y: 108, title: ["Nginx reverse proxy", "Nginx reverse proxy"], detail: ["Statik dosya / API yönlendirme", "Static files / API proxy"] },
      { x: 12, y: 204, title: ["React Dashboard", "React Dashboard"], detail: ["Router · RTK Query · Redux", "Router · RTK Query · Redux"] },
      { x: 280, y: 204, title: ["NestJS REST API", "NestJS REST API"], detail: ["Upload · Health · Reports", "Upload · Health · Reports"] },
      { x: 548, y: 204, title: ["Swagger / OpenAPI", "Swagger / OpenAPI"], detail: ["TR / EN · İsteğe bağlı", "TR / EN · Optional"] },
      { x: 12, y: 312, title: ["CSV depolama", "CSV storage"], detail: ["/app/uploads · volume", "/app/uploads · volume"] },
      { x: 280, y: 312, title: ["PostgreSQL", "PostgreSQL"], detail: ["5432 · 3 iş tablosu · volume", "5432 · 3 domain tables · volume"] },
      { x: 548, y: 312, title: ["Import Dispatcher", "Import Dispatcher"], detail: ["2 sn · 100 iş/tarama", "2 s · 100 jobs/page"] },
      { x: 548, y: 420, title: ["Redis / BullMQ", "Redis / BullMQ"], detail: ["6379 · AOF · volume", "6379 · AOF · volume"] },
      { x: 280, y: 420, title: ["Background Worker", "Background Worker"], detail: ["Concurrency = 2", "Concurrency = 2"] },
      { x: 280, y: 528, title: ["İşleme pipeline'ı", "Processing pipeline"], detail: ["Stream · Validation · Batch", "Stream · Validation · Batch"] },
    ],
    edges: ["M390 76 V108", "M280 140 H122 V204", "M390 172 V204", "M500 236 H548", "M280 252 H122 V312", "M390 268 V312", "M500 344 H548", "M658 376 V420", "M548 452 H500", "M390 484 V528", "M122 376 V560 H280", "M500 560 H520 V360 H500"],
  },
  {
    id: "import",
    title: ["CSV aktarım algoritması", "CSV import algorithm"],
    description: [
      "HTTP 201 yalnızca kabulü gösterir. Dispatcher PostgreSQL'deki pending işleri kuyruğa ekler. EOF sonrasında reddedilen satır varsa (tamamı reddedilse bile) partially_completed, yoksa completed olur. Ölümcül okuma/işleme hatasında failed olur; önceki commit'ler korunabilir.",
      "HTTP 201 confirms acceptance only. The dispatcher enqueues pending jobs from PostgreSQL. At EOF, any rejected rows yield partially_completed (even if every row was rejected); otherwise completed. Fatal reading/processing failures yield failed; earlier commits may remain.",
    ],
    height: 710,
    nodes: [
      { x: 280, y: 12, title: ["POST /imports/upload", "POST /imports/upload"], detail: ["Multer · 512 MiB", "Multer · 512 MiB"] },
      { x: 280, y: 108, title: ["Başlık ve dosya kontrolü", "Header and file checks"], detail: ["UUID.csv · 8 sütun", "UUID.csv · 8 columns"] },
      { x: 548, y: 108, title: ["Yükleme reddedilir", "Reject upload"], detail: ["Uygun HTTP hata kodu", "Appropriate HTTP error"] },
      { x: 280, y: 204, title: ["pending + HTTP 201", "pending + HTTP 201"], detail: ["ImportJob PostgreSQL", "ImportJob PostgreSQL"] },
      { x: 280, y: 300, title: ["Dispatcher → Queue", "Dispatcher → Queue"], detail: ["Job ID = aktarım UUID", "Job ID = import UUID"] },
      { x: 280, y: 396, title: ["Worker: processing", "Worker: processing"], detail: ["Kilit · checkpoint · stream", "Lock · checkpoint · stream"] },
      { x: 280, y: 492, title: ["Satır doğrulama ve batch", "Row validation and batch"], detail: ["En çok 500 kayıt/transaction", "Up to 500 rows/transaction"] },
      { x: 548, y: 492, title: ["failed", "failed"], detail: ["Ölümcül işlem hatası", "Fatal processing error"] },
      { x: 280, y: 588, title: ["EOF + sayaç kontrolü", "EOF + counter check"], detail: ["completed / partially_completed", "completed / partially_completed"] },
      { x: 12, y: 588, title: ["Raporlar ve Dashboard", "Reports and dashboard"], detail: ["Polling · CSV hata raporu", "Polling · CSV error report"] },
    ],
    edges: ["M390 76 V108", "M500 140 H548", "M390 172 V204", "M390 268 V300", "M390 364 V396", "M390 460 V492", "M500 524 H548", "M390 556 V588", "M280 620 H232", "M280 524 H250 V428 H280"],
  },
  {
    id: "transaction",
    title: ["Transaction ve duplicate kontrolü", "Transaction and duplicate detection"],
    description: [
      "Job satırı FOR UPDATE ile kilitlenir. Tamamı commit edilmiş batch atlanır; boşluk veya kısmi çakışma reddedilir. Geçici deadlock/serialization hatalarında transaction yeniden denenir (en çok 3 deneme). Tüm dosya tek bir transaction değildir.",
      "The job row is locked FOR UPDATE. Fully committed batches are skipped; gaps or partial overlaps are rejected. Transient deadlock/serialization errors retry the transaction (up to 3 attempts). The whole file is not one transaction.",
    ],
    height: 615,
    nodes: [
      { x: 280, y: 12, title: ["Batch doğrulama", "Validate batch"], detail: ["1–500 ardışık kayıt", "1–500 consecutive records"] },
      { x: 280, y: 108, title: ["BEGIN + FOR UPDATE", "BEGIN + FOR UPDATE"], detail: ["Durum ve checkpoint kontrolü", "State and checkpoint check"] },
      { x: 280, y: 204, title: ["Geçerli / hatalı ayrımı", "Separate valid / invalid"], detail: ["CustomerValidationResult", "CustomerValidationResult"] },
      { x: 12, y: 312, title: ["Validation hataları", "Validation errors"], detail: ["Güvenli hata nedeni", "Safe error reason"] },
      { x: 280, y: 312, title: ["INSERT ... ON CONFLICT", "INSERT ... ON CONFLICT"], detail: ["DO NOTHING · RETURNING", "DO NOTHING · RETURNING"] },
      { x: 548, y: 312, title: ["Duplicate tespiti", "Detect duplicates"], detail: ["Eklenmeyen geçerli satırlar", "Valid rows not inserted"] },
      { x: 280, y: 420, title: ["Hataları ekle + sayaçlar", "Insert errors + counters"], detail: ["processed = success + error + dup", "processed = success + error + dup"] },
      { x: 280, y: 528, title: ["COMMIT", "COMMIT"], detail: ["Atomik batch sonucu", "Atomic batch result"] },
      { x: 548, y: 528, title: ["ROLLBACK", "ROLLBACK"], detail: ["Transaction hatası", "Transaction failure"] },
    ],
    edges: ["M390 76 V108", "M390 172 V204", "M280 236 H122 V312", "M390 268 V312", "M500 344 H548", "M122 376 V452 H280", "M658 376 V452 H500", "M390 376 V420", "M390 484 V528", "M500 452 H520 V560 H548"],
  },
  {
    id: "database",
    title: ["Veritabanı ilişkileri (ER)", "Database relationships (ER)"],
    description: [
      "import_jobs → customers / import_errors ilişkileri 1:N, foreign key ON DELETE RESTRICT. Customer ID ve National ID global unique; iş + kaynak satırı unique. migrations tablosu TypeORM sürüm geçmişini tutar.",
      "import_jobs → customers / import_errors are 1:N with foreign key ON DELETE RESTRICT. Customer ID and National ID are globally unique; job + source row is unique. The migrations table stores TypeORM schema history.",
    ],
    height: 290,
    nodes: [
      { x: 280, y: 12, title: ["import_jobs", "import_jobs"], detail: ["PK UUID · durum · sayaçlar", "PK UUID · status · counters"] },
      { x: 12, y: 130, title: ["customers (1:N)", "customers (1:N)"], detail: ["FK import_job_id · UNIQUE", "FK import_job_id · UNIQUE"] },
      { x: 548, y: 130, title: ["import_errors (1:N)", "import_errors (1:N)"], detail: ["FK import_job_id · hata türü", "FK import_job_id · error type"] },
      { x: 280, y: 210, title: ["migrations", "migrations"], detail: ["Bağımsız şema geçmişi", "Independent schema history"] },
    ],
    edges: ["M280 44 H122 V130", "M500 44 H658 V130"],
  },
];
