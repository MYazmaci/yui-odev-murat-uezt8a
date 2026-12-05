import { formatNumber } from "../../../utils/formatters";

import styles from "./ProgressBar.module.scss";

interface ProgressBarProps {
  percentage: number | null;
  processedRows: number;
  totalRows: number | null;
  isActive?: boolean;
}

// Kesin veya belirsiz aktarım ilerlemesini gösterir.
export function ProgressBar({
  percentage,
  processedRows,
  totalRows,
  isActive = true,
}: ProgressBarProps) {
  const value =
    percentage === null ? undefined : Math.max(0, Math.min(100, percentage));

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span>
          {formatNumber(processedRows)}
          {totalRows !== null && ` / ${formatNumber(totalRows)}`}
          {" kayıt"}
        </span>

        <strong>
          {value !== undefined
            ? `%${formatNumber(value)}`
            : isActive
              ? "Hesaplanıyor"
              : "Belirlenemedi"}
        </strong>
      </div>

      {(value !== undefined || isActive) && (
        <progress
          className={styles.progress}
          max={100}
          value={value}
          aria-label="Aktarım ilerlemesi"
          aria-valuetext={
            value === undefined
              ? `${processedRows} kayıt işlendi. Toplam bilinmiyor.`
              : undefined
          }
        />
      )}
    </div>
  );
}
