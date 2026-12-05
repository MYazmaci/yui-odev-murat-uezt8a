const numberFormatter = new Intl.NumberFormat("tr-TR");

const dateFormatter = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "medium",
});

// Sayısal değerleri Türkçe biçimde gösterir.
export function formatNumber(value: number | null): string {
  return value === null ? "—" : numberFormatter.format(value);
}

// Dosya boyutunu okunabilir birime dönüştürür.
export function formatBytes(value: number | string): string {
  const bytes = Number(value);

  if (!Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }

  if (bytes < 1024) {
    return `${formatNumber(bytes)} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${formatNumber(Number((bytes / 1024).toFixed(2)))} KiB`;
  }

  return `${formatNumber(Number((bytes / 1024 / 1024).toFixed(2)))} MiB`;
}

// Tarihi yerel saat diliminde gösterir.
export function formatDate(value: string | null): string {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

// Milisaniye değerini okunabilir süreye dönüştürür.
export function formatDuration(value: number | null): string {
  if (value === null) return "—";

  if (value < 1000) {
    return `${value} ms`;
  }

  if (value < 60_000) {
    return `${formatNumber(Number((value / 1000).toFixed(2)))} sn`;
  }

  const seconds = Math.floor(value / 1000);

  return `${Math.floor(seconds / 60)} dk ${seconds % 60} sn`;
}
