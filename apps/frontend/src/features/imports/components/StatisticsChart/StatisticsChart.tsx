import type { CSSProperties } from "react";

import type { ImportStatistics } from "../../../../types/import.types";

import { formatNumber } from "../../../../utils/formatters";

import styles from "./StatisticsChart.module.scss";

interface StatisticsChartProps {
  statistics: ImportStatistics;
}

// Sistem genelindeki kayıt dağılımını hesaplar.
export function StatisticsChart({ statistics }: StatisticsChartProps) {
  const { processedRows, successRows, errorRows, duplicateRows } = statistics;

  // İşlenen kayıtlar içerisindeki yüzde oranını hesaplar.
  function calculateRate(value: number): number {
    return processedRows > 0 ? (value / processedRows) * 100 : 0;
  }

  const items = [
    {
      label: "Başarılı",
      value: successRows,
      tone: "success",
    },
    {
      label: "Hatalı",
      value: errorRows,
      tone: "danger",
    },
    {
      label: "Tekrarlanan",
      value: duplicateRows,
      tone: "warning",
    },
  ];

  const chartStyle = {
    "--success-end": `${calculateRate(successRows)}%`,

    "--error-end": `${calculateRate(successRows + errorRows)}%`,
  } as CSSProperties;

  return (
    <section className={styles.card}>
      <div className={styles.heading}>
        <h2>Kayıt Dağılımı</h2>

        <p>Sistem genelindeki aktarım sonuçları</p>
      </div>

      <div className={styles.content}>
        <div
          className={[styles.chart, processedRows === 0 ? styles.empty : ""]
            .filter(Boolean)
            .join(" ")}
          style={chartStyle}
          aria-hidden="true"
        >
          <div className={styles.center}>
            <strong>{formatNumber(processedRows)}</strong>

            <small>İşlenen kayıt</small>
          </div>
        </div>

        <div className={styles.legend}>
          {items.map((item) => (
            <div key={item.label} className={styles.legendItem}>
              <span
                className={[styles.dot, styles[item.tone]].join(" ")}
                aria-hidden="true"
              />

              <span>{item.label}</span>

              <strong>{formatNumber(item.value)}</strong>

              <span className={styles.rate}>
                %{formatNumber(Number(calculateRate(item.value).toFixed(2)))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
