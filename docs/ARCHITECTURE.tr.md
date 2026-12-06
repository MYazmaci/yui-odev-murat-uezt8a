# YUI DataFlow — Sistem mimarisi

[English](ARCHITECTURE.md) | [Türkçe](ARCHITECTURE.tr.md)

Asenkron müşteri CSV işleme: en fazla 1.000.000 veri kaydı, 512 MiB dosya. HTTP kabul ve arka plan işleme ayrıdır. Arayüz Türkçe, API dokümantasyonu ve depo rehberleri iki dillidir.

## Bileşenler ve sınırlar

- **HTTP:** NestJS controller, multipart interceptor, request ID, doğrulama, rate limiting ve global exception filter.
- **Kalıcılık:** PostgreSQL/TypeORM, açık migration, constraint, parametreli bulk INSERT ve aggregate SQL.
- **İşleme:** Redis/BullMQ, dispatcher kalıcı job ve kuyruk durumlarını uzlaştırır. API, dispatcher ve worker aynı backend sürecinin mantıksal bileşenleridir; bağımsız microservice değildir.
- **Sunum:** React/TypeScript, Redux Toolkit, RTK Query, React Router, Vite, Lucide React, Sass/SCSS Modules; açık/koyu tema, tekrar kullanılabilir component, upload, geçmiş, detay, rapor, sağlık ve dokümantasyon.
- **Araçlar:** npm workspaces, Compose, Jest, Supertest, Vitest, React Testing Library.

## Yerel release başlatıcısı (v1.0.2)

Docker çalışırken depo kökünde `npm install` ve `npm start` çalıştırın. `scripts/start.mjs` başlatma ve migration işlemlerini release Compose ile yönetir, sağlık ve HTTP kontrollerini yapar, ardından Chrome veya varsayılan tarayıcıyı açmayı dener. `npm stop` volume silmez; `npm run logs` logları takip eder. Smoke kontrolleri tam entegrasyon veya tarayıcı render testi değildir.

## Aktarım yaşam döngüsü

1. Multipart interceptor dosya uzantısı/boyutu kontrolü ile UUID tabanlı dosyayı diske kaydeder.
2. Service orijinal isim ve CSV başlığını doğrular, pending job oluşturur. Reddedilen dosya best-effort silinir.
3. HTTP 201 job metadata döndürür; işleme henüz tamamlanmamıştır.
4. Dispatcher uygun pending job'ı stable UUID ile kuyruğa ekler.
5. Worker CSV'yi artımlı UTF-8 kontrolü ve parser ile okur.
6. Alanlar doğrulanır, normalleştirilir, en fazla 500 kayıtlık batch hazırlanır.
7. Transaction müşterileri, hataları ve sayaçları birlikte kaydeder.
8. EOF toplamı belirler; hiç red yoksa completed, red varsa (hepsi mükerrer olsa bile) partially_completed. Fatal işleme hatası failed olabilir; önceki commit'ler kalır. Sadece başlıklı dosya ve bilinmeyen toplam özel olarak ele alınır.
9. REST üzerinden ilerleme/özet/hata sorgulanır; hata CSV'si stream edilir.

## Veri bütünlüğü ve eşzamanlılık

Customer ID ve National ID için otorite PostgreSQL unique constraint'tir. Parametreli INSERT ve ON CONFLICT yaklaşımı read-before-insert yarışını önler; hangi job kazanır transaction sırasına bağlıdır. Batch job satırını kilitler, checkpoint denetler ve müşteriler/hatalar/sayaçları atomik yazar. Replay commit edilmiş satırları atlayabilir. Deadlock/serialization için sınırlı retry vardır. Dosya düzeyi atomicity ve exactly-once garantisi yoktur. Worker concurrency 2. Redis data loss veya rastgele crash durumunda ek fencing, recovery ve reconciliation gereklidir.

## Bellek ve kaynak yönetimi

Disk tabanlı CSV, artımlı parser, 64 KiB kayıt/okuma sınırları ve 500 kayıtlık batch buffering'i sınırlar. Hata export keyset batch ve stream backpressure kullanır. Dosya ve kayıt sınırı toplam disk veya tüm kullanıcıların kaynak tüketimini sınırlamaz; retention ve kota henüz yoktur.

## İlerleme ve raporlama

`processedRows = successRows + errorRows + duplicateRows` invariant'ı korunur. Bilinmeyen toplamda yüzde gösterilmez; elapsed, queue wait ve throughput ayrı metriklerdir. Global istatistik PostgreSQL COUNT/SUM/FILTER/COALESCE ile job tablosunu tarar; müşteri tablosunu taramaz. Job sayısıyla maliyet artar. İstatistik ve geçmiş ayrı istekler olduğundan aktif işlemde snapshot farklı olabilir. Hata listesi filtre/sayfalama, CSV export stream; terminal durumda final özet gösterilir.

## Frontend state ve navigasyon

Redux Toolkit tema/sidebar gibi ortak UI durumunu, RTK Query remote query/mutation, cache, invalidation ve polling'i yönetir. Dashboard periyodik sorgular; detay aktif işleri poll eder, terminal durumda durur. Geçmiş ve hata filtre/sayfa URL'dedir, dosya seçimi local state'tedir. Upload kabulünde job detayına geçilir; yapay yüzde kullanılmaz.

## Güvenlik ve operasyon kapsamı

[Güvenlik](SECURITY.tr.md). Yerel teknik değerlendirme, auth/tenant yok. Swagger production bootstrap varsayılan kapalı; `SWAGGER_ENABLED=true` ile açılabilir. Loopback release opt-in varsayılan açık, UI istek gönderimi kapalı; bunlar erişim kontrolü değildir.

## Performans kanıtı

5 Aralık 2026 ölçümleri M1/8 GB üzerinde sıralı 10k, 100k, 1M; en büyük iş 110,09 sn, yaklaşık 9.083 kayıt/sn, 199,69 MiB örneklenmiş RSS. SQL 1.110.000 unique müşteriyi doğruladı. Production garantisi değildir. [Performans](../PERFORMANCE.tr.md).

## Testler ve tasarım dengeleri

v1.0.0 tarihsel 207 kontrol: 91 unit, 56 HTTP E2E, 7 SQL, 3 runtime, 50 frontend; farklı aşamalarda çalıştırıldı. Tam browser E2E yok. PostgreSQL bütünlük, Redis/BullMQ iş ayrımı, disk/stream düşük buffering için seçildi. Batch ve concurrency sınırı kaynak kontrolü sağlar; tek runtime ve local storage yatay ölçeklemeyi sınırlar. Auth, merkezi izleme, retention, dağıtık limit ve çoklu instance failure/performance testleri gelecekteki işlerdir.

## Detaylı flowchart ve ER diyagramları

### Komple sistem mimarisi

```mermaid
flowchart TD
    U["Tarayıcı"] --> N["Nginx :80 · host 127.0.0.1:8080"]
    N --> F["React SPA"]
    F -->|/api| N
    N -->|"/api önekini kaldır"| A["NestJS API :3000"]
    subgraph B["Tek backend runtime"]
      A --> H["Health / Readiness"]
      A --> S["Swagger EN / TR"]
      A --> I["ImportsService"]
      A --> R["ImportReportService"]
      D["ImportDispatcherService"] --> QP["ImportQueueService"]
      W["ImportProcessor"] --> P["ImportProcessingService"]
      P --> C["CsvReaderService"]
      C --> V["CustomerValidationService"]
      V --> T["CustomerBatchService"]
    end
    I -->|pending| DB[(PostgreSQL)]
    I --> FS[(CSV volume)]
    D -->|durum uzlaştırma| DB
    QP --> Q[(Redis / BullMQ)]
    Q -->|job UUID| W
    FS --> C
    T -->|transaction| DB
    R --> DB
    H --> DB
    H --> Q
```

### Backend modül bağımlılıkları

```mermaid
flowchart TD
    RuntimeModule --> AppModule
    RuntimeModule --> ImportWorkerModule
    AppModule --> ConfigModule
    AppModule --> TypeOrmModule
    AppModule --> DatabaseModule
    AppModule --> RedisModule
    AppModule --> HealthModule
    AppModule --> ImportsModule
    AppModule --> ThrottlerModule
    ImportWorkerModule --> QueueModule
    ImportWorkerModule --> ImportsModule
    ImportWorkerModule --> Dispatcher[ImportDispatcherService]
    ImportWorkerModule --> Processor[ImportProcessor]
    DatabaseModule --> TypeOrmModule
    QueueModule --> BullModule
```

### Frontend state ve navigasyon

```mermaid
flowchart TD
    Root[React root] --> Router[AppRouter / MainLayout]
    Root --> Store[Redux store]
    Router --> Pages[Dashboard / NewImport / History / Detail / Health / Documentation]
    Store --> UI[ui.slice - tema ve sidebar]
    Store --> RTK[baseApi - RTK Query]
    Pages -->|sorgu ve mutation| RTK
    Pages -->|ortak UI| UI
    RTK --> Proxy["/api proxy"]
    Pages -->|yerel dosya durumu| File[Dosya seçimi]
    Pages -->|URL parametreleri| Params[Sayfalama ve filtre]
    RTK --> Cache[Cache / polling / invalidation]
    Pages -->|dokümantasyon linkleri| SW[Swagger EN / TR]
```

### CSV aktarım algoritması

```mermaid
flowchart TD
    U[Multipart dosya yükle] --> M[Multer - disk depolama]
    M --> H{Dosya ve başlık geçerli mi?}
    H -->|Hayır| Reject[İsteği reddet / mümkünse dosyayı sil]
    H -->|Evet| J[Pending job kaydet]
    J --> Accepted[HTTP 201 - kabul edildi]
    J --> D[Dispatcher]
    D --> Q[BullMQ job]
    Q --> W[Worker - startImport]
    W --> R[Mantıksal CSV kaydını oku / UTF-8]
    R --> CP{Önceden commit edildi mi?}
    CP -->|Evet| Next{Başka kayıt var mı?}
    CP -->|Hayır| V[Doğrula ve normalleştir]
    V --> B[Sonucu batch içine al]
    B --> Full{500 kayıt mı?}
    Full -->|Evet| Tx[processBatch / commit]
    Full -->|Hayır| Next
    Tx --> Next
    Next -->|Evet| R
    Next -->|Hayır| Flush[Kalan batch varsa commit et]
    Flush --> EOF[completeImport - toplam satır biliniyor]
    EOF --> Rej{Reddedilen kayıt var mı?}
    Rej -->|Hayır| Done[completed]
    Rej -->|Evet| Partial[partially_completed]
    W -.->|fatal işleme hatası| Failed[failed]
    R -.->|fatal parse hatası| Failed
    Tx -.->|kurtarılamayan hata| Failed
```

### Kuyruk ve dispatcher yaşam döngüsü

```mermaid
flowchart TD
    Start[Bootstrap / timer] --> Scan["Pending / processing tara · UUID keyset · limit 100"]
    Scan --> State{BullMQ durumu}
    State -->|unknown + pending| Enqueue[enqueueIfMissing - job ID = import UUID]
    State -->|failed veya completed| Fail[Terminal olmayan DB job için koşullu failed]
    State -->|diğer durumlar| Keep[Durum değişmez]
    Enqueue --> Next[Sonraki job / tarama]
    Fail --> Next
    Keep --> Next
    Next -->|döngü sonrası 2 saniye| Scan
    Enqueue --> Q[(customer-imports)]
    Q --> W[process-csv / concurrency 2 / attempts 1]
```

### Transaction ve mükerrer tespiti

```mermaid
flowchart TD
    A[Batch boyut ve sıra kontrolü] --> B[BEGIN / SELECT FOR UPDATE]
    B --> C{Job processing ve checkpoint geçerli mi?}
    C -->|tamamen işlenmiş batch| S[Mevcut sayaçları dön / insert yok]
    C -->|geçersiz| R[Rollback / hata]
    C -->|sıradaki kesintisiz batch| D[Geçerli ve hatalı kayıtları ayır]
    D --> E[Bulk INSERT ON CONFLICT DO NOTHING RETURNING satır numaraları]
    E --> F[Dönmeyen geçerli kayıtlar mükerrer]
    F --> G[Validation ve duplicate hatalarını toplu ekle]
    G --> H[Tüm job sayaçlarını güncelle]
    H --> I[COMMIT]
    E -.-> R
    G -.-> R
    H -.-> R
    R --> J{Retry edilebilir SQLSTATE ve hak var mı?}
    J -->|Evet| K[Sınırlı backoff ve retry]
    K --> B
    J -->|Hayır| L[Hatayı üst katmana ilet]
```

### Veritabanı ER diyagramı

```mermaid
erDiagram
    IMPORT_JOBS ||--o{ CUSTOMERS : icerir
    IMPORT_JOBS ||--o{ IMPORT_ERRORS : kaydeder
    IMPORT_JOBS {
      uuid id PK
      varchar storage_key UK
      varchar file_name
      bigint file_size
      enum status
      int total_rows
      int processed_rows
      int success_rows
      int error_rows
      int duplicate_rows
    }
    CUSTOMERS {
      bigint id PK
      uuid import_job_id FK
      int source_row_number
      varchar customer_id UK
      varchar national_id UK
      varchar first_name
      varchar last_name
      varchar email
      varchar phone
      date birth_date
      timestamptz created_date
    }
    IMPORT_ERRORS {
      bigint id PK
      uuid import_job_id FK
      int row_number
      enum error_type
      text error_reason
      jsonb raw_data
      timestamptz created_at
    }
```

### Raporlama ve ilerleme

```mermaid
flowchart TD
    DB[(PostgreSQL)] --> J[import_jobs sayaçları]
    DB --> E[import_errors]
    J --> Stats[COUNT / SUM / FILTER / COALESCE]
    J --> Detail[İlerleme ve özet]
    E --> List[Filtreli sayfalama]
    E --> Export[Keyset batch / CSV escaping]
    Export --> Stream[Readable / HTTP stream]
    Stats --> UI[Dashboard / RTK Query]
    Detail --> UI
    List --> UI
    Stream --> Download[CSV eki]
```

### HTTP hata yönetimi

```mermaid
flowchart TD
    Req[HTTP isteği] --> Helmet[Helmet / request context / CORS]
    Helmet --> Guard[Throttler guard]
    Guard --> Controller[Controller / validation / service]
    Controller -->|başarı| Resp[HTTP cevap]
    Guard -->|limit aşıldı| Filter[Global exception filter]
    Controller -->|exception| Filter
    Filter --> Check{Header gönderildi mi?}
    Check -->|Evet| Terminate[Cevap stream sonlandır]
    Check -->|Hayır| Safe[Temizlenmiş hata / request ID]
    Safe --> Resp
    Resp --> Logs[Yapılandırılmış HTTP log]
```

### Docker başlangıç ve deployment

```mermaid
flowchart TD
    Compose[Docker Compose release] --> PG[PostgreSQL sağlıklı]
    Compose --> Redis[Redis sağlıklı]
    PG --> Mig[Backend - TypeORM migration]
    Redis --> Mig
    Mig --> API[NestJS / worker / readiness]
    API --> NG[Nginx / React]
    Browser[Host tarayıcı :8080] --> NG
    NG -->|iç ağ :3000| API
    PG --- PV[(postgres_data)]
    Redis --- RV[(redis_data)]
    API --- UV[(uploads_data)]
```

Şemalar mevcut uygulamanın mantıksal görünümleridir. ER seçili sütunları gösterir; müşterilerde `(import_job_id, source_row_number)`, hatalarda `(import_job_id, row_number)` birleşik unique kuralı vardır. Migration/entity esas kaynaktır. Redis kaybından sonra unknown durumdaki processing job otomatik yeniden kuyruğa alınmaz.
