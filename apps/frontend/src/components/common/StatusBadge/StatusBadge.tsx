import type { ImportStatus } from "../../../types/import.types";

import { IMPORT_STATUS_LABELS } from "../../../features/imports/import.constants";

import styles from "./StatusBadge.module.scss";

interface StatusBadgeProps {
  status: ImportStatus;
}

// Aktarım durumunu Türkçe metin ve renk ile gösterir.
export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      <span className={styles.dot} aria-hidden="true" />

      {IMPORT_STATUS_LABELS[status]}
    </span>
  );
}
