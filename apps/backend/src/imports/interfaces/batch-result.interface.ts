// Batch işlemi sonrasında güncel aktarım sayaçlarını temsil eder.
export interface BatchResult {
  applied: boolean;
  processedRows: number;
  successRows: number;
  errorRows: number;
  duplicateRows: number;
}
