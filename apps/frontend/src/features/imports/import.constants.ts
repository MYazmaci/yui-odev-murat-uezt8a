import type { ImportStatus, ImportErrorType } from "../../types/import.types";

export const MAX_CSV_FILE_SIZE = 512 * 1024 * 1024;

export const IMPORT_STATUS_LABELS: Record<ImportStatus, string> = {
  pending: "Bekliyor",
  processing: "İşleniyor",
  completed: "Tamamlandı",
  failed: "Başarısız",
  partially_completed: "Kısmen Tamamlandı",
};

export const IMPORT_ERROR_LABELS: Record<ImportErrorType, string> = {
  validation: "Doğrulama Hatası",
  duplicate: "Tekrarlanan Kayıt",
};

export const ACTIVE_IMPORT_STATUSES: ImportStatus[] = ["pending", "processing"];
