import { Link } from "react-router-dom";
import { Plus, ArrowRight } from "lucide-react";

import {
  useGetImportsQuery,
  useGetImportStatisticsQuery,
} from "../../features/imports/imports.api";

import { StatisticsCards } from "../../features/imports/components/StatisticsCards/StatisticsCards";

import { StatisticsChart } from "../../features/imports/components/StatisticsChart/StatisticsChart";

import { DataTable, StatusBadge, StatePanel } from "../../components/common";

import type { Column } from "../../components/common";

import type { ImportJob } from "../../types/import.types";

import { formatDate, formatNumber } from "../../utils/formatters";

import { getApiError } from "../../utils/apiError";

import styles from "./Dashboard.module.scss";

const columns: Column<ImportJob>[] = [
  {
    key: "fileName",
    title: "Dosya Adı",
    render: (job) => job.fileName,
  },
  {
    key: "status",
    title: "Durum",
    render: (job) => <StatusBadge status={job.status} />,
  },
  {
    key: "processedRows",
    title: "İşlenen",
    align: "right",
    render: (job) => formatNumber(job.processedRows),
  },
  {
    key: "successRows",
    title: "Başarılı",
    align: "right",
    render: (job) => formatNumber(job.successRows),
  },
  {
    key: "uploadedAt",
    title: "Yükleme Tarihi",
    render: (job) => formatDate(job.uploadedAt),
  },
  {
    key: "actions",
    title: "İşlemler",
    render: (job) => (
      <Link
        className={styles.link}
        to={`/imports/${job.id}`}
        aria-label={`${job.fileName} aktarım detayı`}
      >
        Detay
      </Link>
    ),
  },
];

// Genel sistem istatistiklerini ve son aktarımları gösterir.
export function Dashboard() {
  const statistics = useGetImportStatisticsQuery(undefined, {
    pollingInterval: 5000,
    skipPollingIfUnfocused: true,
    refetchOnMountOrArgChange: true,
  });

  const imports = useGetImportsQuery(
    {
      page: 1,
      limit: 5,
    },
    {
      pollingInterval: 5000,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
    },
  );

  const statisticsError = getApiError(statistics.error);

  const importsError = getApiError(imports.error);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.heading}>
          <h1>Genel Bakış</h1>

          <p>Veri aktarım işlemlerinizi takip edin.</p>
        </div>

        <Link className={styles.primaryButton} to="/imports/new">
          <Plus size={18} aria-hidden="true" />
          Yeni Aktarım
        </Link>
      </div>

      {statistics.isError ? (
        <StatePanel
          type="error"
          title="İstatistikler alınamadı"
          description={statisticsError.message}
          requestId={statisticsError.requestId}
          onRetry={() => void statistics.refetch()}
        />
      ) : !statistics.data ? (
        <StatePanel type="loading" />
      ) : (
        <>
          <StatisticsCards statistics={statistics.data} />

          <StatisticsChart statistics={statistics.data} />
        </>
      )}

      <section className={styles.recentImports}>
        <div className={styles.sectionHeading}>
          <h2>Aktarım Geçmişi</h2>

          <Link className={styles.link} to="/imports">
            Tümünü Gör
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {imports.isError ? (
          <StatePanel
            type="error"
            description={importsError.message}
            requestId={importsError.requestId}
            onRetry={() => void imports.refetch()}
          />
        ) : !imports.data ? (
          <StatePanel type="loading" />
        ) : (
          <DataTable
            caption="Son Aktarımlar"
            columns={columns}
            data={imports.data.items}
            rowKey={(job) => job.id}
          />
        )}
      </section>
    </div>
  );
}
