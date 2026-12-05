import { Button } from "../Button/Button";

import { formatNumber } from "../../../utils/formatters";

import styles from "./Pagination.module.scss";

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  isFetching?: boolean;
  onPageChange: (page: number) => void;
}

// Sunucu taraflı sayfalama kontrollerini oluşturur.
export function Pagination({
  page,
  limit,
  total,
  totalPages,
  isFetching = false,
  onPageChange,
}: PaginationProps) {
  if (total === 0) {
    return null;
  }

  const start = Math.min((page - 1) * limit + 1, total);

  const end = Math.min(page * limit, total);

  return (
    <nav className={styles.pagination} aria-label="Sayfalama">
      <span className={styles.info}>
        {formatNumber(start)}–{formatNumber(end)} / {formatNumber(total)} kayıt
      </span>

      <div className={styles.controls}>
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1 || isFetching}
          onClick={() => onPageChange(page - 1)}
        >
          Önceki
        </Button>

        <span aria-live="polite">
          {page} / {totalPages}
        </span>

        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages || isFetching}
          onClick={() => onPageChange(page + 1)}
        >
          Sonraki
        </Button>
      </div>
    </nav>
  );
}
