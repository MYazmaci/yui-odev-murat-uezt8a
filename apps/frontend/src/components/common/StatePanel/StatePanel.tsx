import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";

import { Button } from "../Button/Button";

import styles from "./StatePanel.module.scss";

interface StatePanelProps {
  type: "loading" | "error" | "empty";
  title?: string;
  description?: string;
  requestId?: string;
  onRetry?: () => void;
}

const config = {
  loading: {
    icon: LoaderCircle,
    title: "Yükleniyor",
    description: "Veriler alınıyor...",
  },
  error: {
    icon: AlertCircle,
    title: "Bir hata oluştu",
    description: "İşlem gerçekleştirilemedi.",
  },
  empty: {
    icon: Inbox,
    title: "Kayıt bulunamadı",
    description: "Görüntülenecek veri bulunmuyor.",
  },
};

// Yüklenme, hata ve boş veri durumlarını gösterir.
export function StatePanel({
  type,
  title,
  description,
  requestId,
  onRetry,
}: StatePanelProps) {
  const current = config[type];
  const Icon = current.icon;

  return (
    <div
      className={`${styles.panel} ${styles[type]}`}
      role={type === "error" ? "alert" : "status"}
    >
      <Icon size={36} className={styles.icon} aria-hidden="true" />

      <h3>{title ?? current.title}</h3>

      <p>{description ?? current.description}</p>

      {requestId && <small>İstek kimliği: {requestId}</small>}

      {type === "error" && onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Tekrar Dene
        </Button>
      )}
    </div>
  );
}
