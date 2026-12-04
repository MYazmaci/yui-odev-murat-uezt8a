// CSV içerisindeki bir mantıksal veri kaydını temsil eder.
export interface CsvRecord {
  rowNumber: number;
  fields: string[];
}
