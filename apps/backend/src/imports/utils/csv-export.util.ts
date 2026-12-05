/** CSV alanlarını güvenli ve geçerli CSV formatına dönüştürür. */
export function escapeCsvField(value: unknown): string {
  let text = String(value ?? '');

  // Elektronik tablo uygulamalarında formül çalıştırılmasını engeller.
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = `'${text}`;
  }

  // Çift tırnakları CSV standardına uygun şekilde kaçırır.
  return `"${text.replace(/"/g, '""')}"`;
}

/** Verilen alanlardan tek bir CSV satırı oluşturur. */
export function createCsvRow(values: readonly unknown[]): string {
  return `${values.map(escapeCsvField).join(',')}\r\n`;
}
