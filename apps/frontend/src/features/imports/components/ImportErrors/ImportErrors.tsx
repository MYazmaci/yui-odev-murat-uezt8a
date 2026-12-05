import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";

import { getErrorExportUrl, useGetImportErrorsQuery } from "../../imports.api";

import { IMPORT_ERROR_LABELS } from "../../import.constants";

import {
  Button,
  DataTable,
  Pagination,
  StatePanel,
} from "../../../../components/common";

import type { Column } from "../../../../components/common";

import type {
  ImportError,
  ImportErrorType,
} from "../../../../types/import.types";

import { formatDate, formatNumber } from "../../../../utils/formatters";

import { getApiError } from "../../../../utils/apiError";

import styles from "./ImportErrors.module.scss";

interface ImportErrorsProps {
  id: string;
}

const PAGE_SIZE = 20;

// Bilinen hata açıklamalarını Türkçeleştirir.
function translateErrorReason(reason: string): string {
  const translations: Record<string, string> = {
    "Customer ID or National ID already exists":
      "Müşteri ID veya T.C. kimlik numarası zaten mevcut.",
  };

  return translations[reason] ?? reason;
}

const columns: Column<ImportError>[] = [
  {
    key: "rowNumber",
    title: "Satır Numarası",
    render: (row) => formatNumber(row.rowNumber),
  },
  {
    key: "errorType",
    title: "Hata Türü",
    render: (row) => (
      <span className={styles[row.errorType]}>
        {IMPORT_ERROR_LABELS[row.errorType]}
      </span>
    ),
  },
  {
    key: "errorReason",
    title: "Hata Açıklaması",
    render: (row) => translateErrorReason(row.errorReason),
  },
  {
    key: "createdAt",
    title: "Kayıt Tarihi",
    render: (row) => formatDate(row.createdAt),
  },
];

// Hata kayıtlarını filtreleme ve sayfalama ile gösterir.
export function ImportErrors({ id }: ImportErrorsProps) {
  const [params, setParams] = useSearchParams();

  const requestedPage = Number(params.get("errorPage") ?? "1");

  const page =
    Number.isInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 100_000
      ? requestedPage
      : 1;

  const selectedType = params.get("errorType");

  const errorType: ImportErrorType | undefined =
    selectedType === "validation" || selectedType === "duplicate"
      ? selectedType
      : undefined;

  const {
    currentData: data,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetImportErrorsQuery(
    {
      id,
      page,
      limit: PAGE_SIZE,
      ...(errorType ? { errorType } : {}),
    },
    {
      refetchOnMountOrArgChange: true,
    },
  );

  // Filtre değiştiğinde ilk sayfaya döner.
  function handleFilterChange(value: string) {
    const next = new URLSearchParams(params);

    if (value === "validation" || value === "duplicate") {
      next.set("errorType", value);
    } else {
      next.delete("errorType");
    }

    next.delete("errorPage");

    setParams(next);
  }

  // Hata tablosunun aktif sayfasını günceller.
  function handlePageChange(nextPage: number) {
    const next = new URLSearchParams(params);

    next.set("errorPage", String(nextPage));

    setParams(next);
  }

  const displayError = getApiError(error);

  return (
    <section className={styles.card}>
      <h2>Hata Raporları</h2>

      <div className={styles.toolbar}>
        <div className={styles.filter}>
          <label htmlFor="import-error-type">Hata türü</label>

          <select
            id="import-error-type"
            value={errorType ?? ""}
            onChange={(event) => handleFilterChange(event.target.value)}
          >
            <option value="">Tüm hata türleri</option>

            <option value="validation">Doğrulama hataları</option>

            <option value="duplicate">Tekrarlanan kayıtlar</option>
          </select>
        </div>

        <div className={styles.actions}>
          <Button
            variant="secondary"
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            Yenile
          </Button>

          {!isError && data && data.pagination.total > 0 && (
            <a
              className={styles.download}
              href={getErrorExportUrl(id, errorType)}
              download
            >
              <Download size={18} aria-hidden="true" />
              CSV İndir
            </a>
          )}
        </div>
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
            caption="Hatalı ve Tekrarlanan Kayıtlar"
            columns={columns}
            data={data.items}
            rowKey={(row) => row.id}
            emptyMessage="Bu filtreye uygun hata kaydı bulunamadı."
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
    </section>
  );
}
