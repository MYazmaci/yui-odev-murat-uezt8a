import {
  Activity,
  AlertCircle,
  CheckCircle,
  Copy,
  Database,
  FileSpreadsheet,
} from "lucide-react";

import type { ImportStatistics } from "../../../../types/import.types";

import { formatNumber } from "../../../../utils/formatters";

import styles from "./StatisticsCards.module.scss";

interface StatisticsCardsProps {
  statistics: ImportStatistics;
}

// Sistem genelindeki istatistik kartlarını oluşturur.
export function StatisticsCards({ statistics }: StatisticsCardsProps) {
  const cards = [
    {
      label: "Toplam Aktarım",
      value: statistics.totalImports,
      icon: FileSpreadsheet,
      tone: "primary",
    },
    {
      label: "İşlenen Kayıt",
      value: statistics.processedRows,
      icon: Database,
      tone: "primary",
    },
    {
      label: "Başarılı Kayıt",
      value: statistics.successRows,
      icon: CheckCircle,
      tone: "success",
    },
    {
      label: "Hatalı Kayıt",
      value: statistics.errorRows,
      icon: AlertCircle,
      tone: "danger",
    },
    {
      label: "Tekrarlanan Kayıt",
      value: statistics.duplicateRows,
      icon: Copy,
      tone: "warning",
    },
    {
      label: "Aktif Aktarım",
      value: statistics.activeImports,
      icon: Activity,
      tone: "primary",
    },
  ];

  return (
    <section className={styles.grid} aria-label="Genel aktarım istatistikleri">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article key={card.label} className={styles.card}>
            <div className={styles.heading}>
              <span>{card.label}</span>

              <div className={[styles.icon, styles[card.tone]].join(" ")}>
                <Icon size={22} aria-hidden="true" />
              </div>
            </div>

            <strong className={styles.value}>{formatNumber(card.value)}</strong>
          </article>
        );
      })}
    </section>
  );
}
