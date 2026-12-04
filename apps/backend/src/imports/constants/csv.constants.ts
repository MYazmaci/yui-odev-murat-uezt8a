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
