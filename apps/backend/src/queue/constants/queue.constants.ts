// CSV aktarım işlemlerinin tutulacağı kuyruğun adı.
export const IMPORT_QUEUE_NAME = 'customer-imports';

// Kuyruk içerisinde çalıştırılacak işin adı.
export const IMPORT_JOB_NAME = 'process-csv';

// Bir worker'ın eş zamanlı işleyebileceği dosya sayısı.
export const IMPORT_WORKER_CONCURRENCY = 2;

// Geçici başlangıç değeri: otomatik yeniden deneme kapalı.
export const IMPORT_JOB_ATTEMPTS = 1;

// Tamamlanan işlerin saklanma süresi: 24 saat.
export const COMPLETED_JOB_RETENTION = 24 * 60 * 60;

// Başarısız işlerin saklanma süresi: 7 gün.
export const FAILED_JOB_RETENTION = 7 * 24 * 60 * 60;
