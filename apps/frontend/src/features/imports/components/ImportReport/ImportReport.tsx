import type { CSSProperties } from "react";

import { useGetImportSummaryQuery } from "../../imports.api";

import { Button, StatePanel } from "../../../../components/common";

import { formatNumber, formatDuration } from "../../../../utils/formatters";

import { getApiError } from "../../../../utils/apiError";

import styles from "./ImportReport.module.scss";

interface ImportReportProps {
  id: string;
}

// Tamamlanan aktarımın sonuç raporunu görüntüler.
export function ImportReport({ id }: ImportReportProps) {
  const {
    currentData: summary,
    isError,
    error,
    isFetching,
    refetch,
  } = useGetImportSummaryQuery(id, {
    refetchOnMountOrArgChange: true,
  });

  if (isError) {
    const displayError = getApiError(error);

    return (
      <StatePanel
        type="error"
        description={displayError.message}
        requestId={displayError.requestId}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!summary) {
    return <StatePanel type="loading" />;
  }

  const statistics = [
    {
      label: "Başarılı",
      value: summary.successRows,
      rate: summary.successRate,
      tone: "success",
    },
    {
      label: "Hatalı",
      value: summary.errorRows,
      rate: summary.errorRate,
      tone: "danger",
    },
    {
      label: "Tekrarlanan",
      value: summary.duplicateRows,
      rate: summary.duplicateRate,
      tone: "warning",
    },
  ];

  const total = summary.processedRows;

  const successEnd = total > 0 ? (summary.successRows / total) * 100 : 0;

  const errorEnd =
    total > 0 ? ((summary.successRows + summary.errorRows) / total) * 100 : 0;

  const chartStyle = {
    "--success-end": `${successEnd}%`,
    "--error-end": `${errorEnd}%`,
  } as CSSProperties;

  return (
    <section className={styles.card}>
      <div className={styles.heading}>
        <h2>Aktarım Sonuçları</h2>

        <Button
          variant="secondary"
          size="sm"
          isLoading={isFetching}
          onClick={() => void refetch()}
        >
          Yenile
        </Button>
      </div>

      <div className={styles.report}>
        <div
          className={[styles.chart, total === 0 ? styles.emptyChart : ""]
            .filter(Boolean)
            .join(" ")}
          style={chartStyle}
          aria-hidden="true"
        >
          <div className={styles.chartCenter}>
            <strong>{formatNumber(total)}</strong>
            <small>İşlenen kayıt</small>
          </div>
        </div>

        <div className={styles.legend}>
          {statistics.map((item) => (
            <div key={item.label} className={styles.legendItem}>
              <span
                className={[styles.dot, styles[item.tone]].join(" ")}
                aria-hidden="true"
              />

              <span>{item.label}</span>

              <strong>{formatNumber(item.value)}</strong>

              <span className={styles.rate}>%{formatNumber(item.rate)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.metrics}>
        <div>
          <span>Reddedilen kayıt</span>
          <strong>{formatNumber(summary.rejectedRows)}</strong>
        </div>

        <div>
          <span>İşleme süresi</span>
          <strong>{formatDuration(summary.progress.elapsedMs)}</strong>
        </div>

        <div>
          <span>İşleme hızı</span>
          <strong>
            {formatNumber(summary.progress.rowsPerSecond)}
            {summary.progress.rowsPerSecond !== null && " kayıt/sn"}
          </strong>
        </div>
      </div>
    </section>
  );
}
