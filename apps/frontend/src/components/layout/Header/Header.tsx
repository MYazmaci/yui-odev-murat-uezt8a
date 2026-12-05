import { Menu, Moon, Sun } from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../../app/hooks";

import { toggleSidebar, toggleTheme } from "../../../features/ui/ui.slice";

import { useGetReadinessQuery } from "../../../features/health/health.api";

import styles from "./Header.module.scss";

// Üst navigasyon ve sistem durumunu yönetir.
export function Header() {
  const dispatch = useAppDispatch();

  const { theme, sidebarCollapsed } = useAppSelector((state) => state.ui);

  const {
    data: readiness,
    isError,
    isLoading,
  } = useGetReadinessQuery(undefined, {
    pollingInterval: 10_000,
    skipPollingIfUnfocused: true,
  });

  const isHealthy = !isError && readiness?.status === "ok";

  const statusLabel = isError
    ? "Bağlantı hatası"
    : isLoading
      ? "Kontrol ediliyor"
      : isHealthy
        ? "Sistem aktif"
        : "Servis kesintisi";

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Menüyü genişlet veya daralt"
          aria-expanded={!sidebarCollapsed}
          aria-controls="main-sidebar"
          onClick={() => dispatch(toggleSidebar())}
        >
          <Menu size={22} aria-hidden="true" />
        </button>

        <div className={styles.heading}>
          <strong>YUI DataFlow</strong>
          <span>Veri Yönetim Platformu</span>
        </div>
      </div>

      <div className={styles.right}>
        <span
          className={[
            styles.status,
            isHealthy
              ? styles.healthy
              : isLoading
                ? styles.checking
                : styles.unhealthy,
          ].join(" ")}
          role="status"
        >
          <span className={styles.dot} aria-hidden="true" />

          {statusLabel}
        </span>

        <button
          type="button"
          className={styles.iconButton}
          aria-label={theme === "light" ? "Koyu temaya geç" : "Açık temaya geç"}
          onClick={() => dispatch(toggleTheme())}
        >
          {theme === "light" ? (
            <Moon size={20} aria-hidden="true" />
          ) : (
            <Sun size={20} aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
