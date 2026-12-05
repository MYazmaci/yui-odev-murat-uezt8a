import {
  useGetHealthQuery,
  useGetReadinessQuery,
} from "../../features/health/health.api";

import { Button, StatePanel } from "../../components/common";

import { formatDate } from "../../utils/formatters";

import styles from "./SystemHealth.module.scss";

// Backend ve altyapı servislerinin durumunu gösterir.
export function SystemHealth() {
  const health = useGetHealthQuery();

  const readiness = useGetReadinessQuery(undefined, {
    pollingInterval: 10_000,
    skipPollingIfUnfocused: true,
  });

  return (
    <div className={styles.page}>
      <h1>Sistem Durumu</h1>

      {health.data && (
        <section className={styles.card}>
          <h2>Uygulama Bilgileri</h2>

          <p>Uygulama: {health.data.application}</p>
          <p>Sürüm: {health.data.version}</p>
        </section>
      )}

      {readiness.isLoading ? (
        <StatePanel type="loading" />
      ) : readiness.isError ? (
        <StatePanel
          type="error"
          description="Servis durumları alınamadı."
          onRetry={() => void readiness.refetch()}
        />
      ) : (
        readiness.data && (
          <section className={styles.card}>
            <h2>Altyapı Servisleri</h2>

            {Object.entries(readiness.data.services).map(
              ([service, status]) => (
                <div key={service} className={styles.service}>
                  <strong>
                    {service === "postgres" ? "PostgreSQL" : "Redis"}
                  </strong>

                  <span
                    className={status === "up" ? styles.online : styles.offline}
                  >
                    {status === "up" ? "Aktif" : "Erişilemiyor"}
                  </span>
                </div>
              ),
            )}

            <small>Son kontrol: {formatDate(readiness.data.timestamp)}</small>

            <Button
              variant="secondary"
              isLoading={readiness.isFetching}
              onClick={() => void readiness.refetch()}
            >
              Durumu Yenile
            </Button>
          </section>
        )
      )}
    </div>
  );
}
