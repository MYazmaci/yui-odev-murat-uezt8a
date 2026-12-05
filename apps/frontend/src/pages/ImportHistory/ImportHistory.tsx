import { Link, useSearchParams } from "react-router-dom";

import { useGetImportsQuery } from "../../features/imports/imports.api";

import {
  Button,
  DataTable,
  Pagination,
  StatePanel,
  StatusBadge,
} from "../../components/common";

import type { Column } from "../../components/common";

import type { ImportJob } from "../../types/import.types";

import { formatBytes, formatDate, formatNumber } from "../../utils/formatters";

import { getApiError } from "../../utils/apiError";

import styles from "../ImportPages.module.scss";

const PAGE_SIZE = 20;

const columns: Column<ImportJob>[] = [
  {
    key: "fileName",
    title: "Dosya Adı",
    render: (job) => job.fileName,
  },
  {
    key: "fileSize",
    title: "Boyut",
    render: (job) => formatBytes(job.fileSize),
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
    key: "errorRows",
    title: "Hatalı",
    align: "right",
    render: (job) => formatNumber(job.errorRows),
  },
  {
    key: "duplicateRows",
    title: "Tekrarlanan",
    align: "right",
    render: (job) => formatNumber(job.duplicateRows),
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

// Sayfalanmış aktarım geçmişini yönetir.
export function ImportHistory() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedPage = Number(searchParams.get("page") ?? "1");

  const page =
    Number.isInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 100_000
      ? requestedPage
      : 1;

  const {
    currentData: data,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetImportsQuery(
    { page, limit: PAGE_SIZE },
    {
      pollingInterval: 5000,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
    },
  );

  const displayError = getApiError(error);

  // Sayfa bilgisini URL üzerinden günceller.
  function handlePageChange(nextPage: number) {
    setSearchParams({ page: String(nextPage) });
  }

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1>Aktarım Geçmişi</h1>

          <p>Tüm veri aktarım işlemlerini inceleyin.</p>
        </div>

        <Button
          variant="secondary"
          isLoading={isFetching}
          onClick={() => void refetch()}
        >
          Yenile
        </Button>
      </div>

      {isError ? (
        <StatePanel
          type="error"
          description={displayError.message}
          requestId={displayError.requestId}
          onRetry={() => void refetch()}
        />
      ) : !data ? (
        <StatePanel type="loading" />
      ) : (
        <>
          <DataTable
            caption="Aktarım Kayıtları"
            columns={columns}
            data={data.items}
            rowKey={(job) => job.id}
          />

          {page > Math.max(1, data.pagination.totalPages) ? (
            <Button
              variant="secondary"
              onClick={() =>
                handlePageChange(Math.max(1, data.pagination.totalPages))
              }
            >
              Son geçerli sayfaya dön
            </Button>
          ) : (
            <Pagination
              {...data.pagination}
              isFetching={isFetching}
              onPageChange={handlePageChange}
            />
          )}
        </>
      )}
    </div>
  );
}
