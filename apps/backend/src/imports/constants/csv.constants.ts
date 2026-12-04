// CSV dosyasında bulunması gereken zorunlu kolon başlıkları.
export const CSV_REQUIRED_HEADERS = [
  'Customer ID',
  'First Name',
  'Last Name',
  'National ID',
  'Email',
  'Phone',
  'Birth Date',
  'Created Date',
] as const;

// Maksimum dosya yükleme boyutu: 512 MiB.
export const CSV_MAX_FILE_SIZE = 512 * 1024 * 1024;

// CSV başlık satırı için maksimum boyut: 64 KiB.
export const CSV_MAX_HEADER_SIZE = 64 * 1024;

// Bir dosyada işlenebilecek maksimum müşteri kaydı.
export const CSV_MAX_RECORDS = 1_000_000;

// İzin verilen dosya uzantısı.
export const CSV_FILE_EXTENSION = '.csv';

// Dosya okunurken kullanılan stream buffer boyutu.
export const CSV_READ_CHUNK_SIZE = 64 * 1024;

// Parser içerisinde bir kayıt için uygulanan boyut sınırı.
export const CSV_MAX_RECORD_SIZE = 64 * 1024;

// Bir veritabanı transaction'ında işlenecek maksimum kayıt sayısı.
export const CSV_BATCH_SIZE = 500;
