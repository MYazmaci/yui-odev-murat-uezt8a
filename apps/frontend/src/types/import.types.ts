export type ImportStatus =
  "pending" | "processing" | "completed" | "failed" | "partially_completed";

export type ImportErrorType = "validation" | "duplicate";

export interface ImportProgress {
  percentage: number | null;
  elapsedMs: number | null;
  queueWaitMs: number | null;
  rowsPerSecond: number | null;
}

export interface ImportSummary {
  id: string;
  fileName: string;
  status: ImportStatus;

  totalRows: number | null;
  processedRows: number;
  successRows: number;
  errorRows: number;
  duplicateRows: number;
  rejectedRows: number;

  successRate: number;
  errorRate: number;
  duplicateRate: number;

  uploadedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  failureReason: string | null;

  progress: ImportProgress;
}
export interface ImportJob {
  id: string;
  fileName: string;
  fileSize: string;
  status: ImportStatus;

  totalRows: number | null;
  processedRows: number;
  successRows: number;
  errorRows: number;
  duplicateRows: number;

  uploadedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
  failureReason: string | null;

  progress: ImportProgress;
}

export interface ImportError {
  id: string;
  rowNumber: number;
  errorType: ImportErrorType;
  errorReason: string;
  createdAt: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface ImportErrorParams extends PaginationParams {
  id: string;
  errorType?: ImportErrorType;
}
export interface ImportStatistics {
  totalImports: number;
  activeImports: number;
  processedRows: number;
  successRows: number;
  errorRows: number;
  duplicateRows: number;
}
