import { Link, useParams } from "react-router-dom";

import {
  importsApi,
  useGetImportQuery,
} from "../../features/imports/imports.api";

import { ACTIVE_IMPORT_STATUSES } from "../../features/imports/import.constants";

import {
  Button,
  ProgressBar,
  StatePanel,
  StatusBadge,
} from "../../components/common";

import {
  formatBytes,
  formatDate,
  formatDuration,
  formatNumber,
} from "../../utils/formatters";

import { getApiError } from "../../utils/apiError";

import styles from "../ImportPages.module.scss";

import { ImportReport } from "../../features/imports/components/ImportReport/ImportReport";

import { ImportErrors } from "../../features/imports/components/ImportErrors/ImportErrors";

// Aktarımın durumunu ve güncel işleme sayaçlarını gösterir.
export function ImportDetail() {
  const { id = "" } = useParams();

  const { currentData: cachedJob } =
    importsApi.endpoints.getImport.useQueryState(id, { skip: !id });

  const shouldPoll =
    !cachedJob || ACTIVE_IMPORT_STATUSES.includes(cachedJob.status);

  const {
    currentData: job,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetImportQuery(id, {
    skip: !id,
    pollingInterval: shouldPoll ? 3000 : 0,
    skipPollingIfUnfocused: true,
    refetchOnMountOrArgChange: true,
  });

  if (!id) {
    return <StatePanel type="error" description="Geçersiz aktarım kimliği." />;
  }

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

  if (!job) {
    return <StatePanel type="loading" />;
  }

  const isActive = ACTIVE_IMPORT_STATUSES.includes(job.status);

  const statistics = [
    {
      label: "İşlenen Kayıt",
      value: job.processedRows,
      tone: "primary",
    },
    {
      label: "Başarılı Kayıt",
      value: job.successRows,
      tone: "success",
    },
    {
      label: "Hatalı Kayıt",
      value: job.errorRows,
      tone: "danger",
    },
    {
      label: "Tekrarlanan Kayıt",
      value: job.duplicateRows,
      tone: "warning",
    },
  ];

  return (
    <div className={styles.page}>
      <Link to="/imports" className={styles.link}>
        ← Aktarım geçmişine dön
      </Link>

      <div className={styles.heading}>
        <div>
          <h1>Aktarım Detayı</h1>
          <p>{job.fileName}</p>
        </div>

        <StatusBadge status={job.status} />
      </div>

      <div className={styles.statistics}>
        {statistics.map((statistic) => (
          <section key={statistic.label} className={styles.statCard}>
            <span>{statistic.label}</span>

            <strong className={styles[statistic.tone]}>
              {formatNumber(statistic.value)}
            </strong>
          </section>
        ))}
      </div>

      <section className={styles.card}>
        <div className={styles.heading}>
          <h2>Aktarım İlerlemesi</h2>

          <Button
            variant="secondary"
            size="sm"
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            Yenile
          </Button>
        </div>

        <ProgressBar
          percentage={job.progress.percentage}
          processedRows={job.processedRows}
          totalRows={job.totalRows}
          isActive={isActive}
        />

        {isActive && job.totalRows === null && (
          <p>
            Toplam kayıt sayısı CSV okuması tamamlandığında belirlenecektir.
          </p>
        )}

        <dl className={styles.details}>
          <div>
            <dt>Toplam kayıt</dt>
            <dd>{formatNumber(job.totalRows)}</dd>
          </div>

          <div>
            <dt>İşleme hızı</dt>
            <dd>
              {formatNumber(job.progress.rowsPerSecond)}
              {job.progress.rowsPerSecond !== null && " kayıt/sn"}
            </dd>
          </div>

          <div>
            <dt>İşleme süresi</dt>
            <dd>{formatDuration(job.progress.elapsedMs)}</dd>
          </div>

          <div>
            <dt>Kuyrukta bekleme süresi</dt>
            <dd>{formatDuration(job.progress.queueWaitMs)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.card}>
        <h2>Dosya Bilgileri</h2>

        <dl className={styles.details}>
          <div>
            <dt>Dosya adı</dt>
            <dd>{job.fileName}</dd>
          </div>

          <div>
            <dt>Dosya boyutu</dt>
            <dd>{formatBytes(job.fileSize)}</dd>
          </div>

          <div>
            <dt>Yükleme tarihi</dt>
            <dd>{formatDate(job.uploadedAt)}</dd>
          </div>

          <div>
            <dt>Başlangıç tarihi</dt>
            <dd>{formatDate(job.startedAt)}</dd>
          </div>

          <div>
            <dt>Tamamlanma tarihi</dt>
            <dd>{formatDate(job.completedAt)}</dd>
          </div>

          <div>
            <dt>Aktarım kimliği</dt>
            <dd>{job.id}</dd>
          </div>
        </dl>
      </section>

      {job.status === "failed" && (
        <StatePanel
          type="error"
          title="Aktarım başarısız"
          description={
            "İşleme sırasında bir hata oluştu. " +
            "Önceden kaydedilmiş kayıtlar korunmuş olabilir."
          }
        />
      )}

      {job.failureReason && (
        <section className={styles.card}>
          <h3>Teknik hata açıklaması</h3>
          <p>{job.failureReason}</p>
        </section>
      )}
      {!isActive && (
        <>
          <ImportReport key={`report-${job.id}`} id={job.id} />

          <ImportErrors key={`errors-${job.id}`} id={job.id} />
        </>
      )}

      {isActive && (
        <section className={styles.card}>
          <h2>Aktarım Raporları</h2>

          <p>
            Aktarım işlemi tamamlandığında sonuç raporu ve hata kayıtları
            görüntülenecektir.
          </p>
        </section>
      )}
    </div>
  );
}
