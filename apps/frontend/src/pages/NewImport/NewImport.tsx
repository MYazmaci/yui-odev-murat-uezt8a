import { useRef, useState } from "react";

import type { DragEvent } from "react";

import { UploadCloud, FileSpreadsheet, X } from "lucide-react";

import { useNavigate } from "react-router-dom";

import { Button, StatePanel } from "../../components/common";

import { useUploadCsvMutation } from "../../features/imports/imports.api";

import { MAX_CSV_FILE_SIZE } from "../../features/imports/import.constants";

import { formatBytes } from "../../utils/formatters";

import { getApiError } from "../../utils/apiError";

import styles from "./NewImport.module.scss";

// CSV seçimi, doğrulama ve yükleme işlemlerini yönetir.
export function NewImport() {
  const navigate = useNavigate();

  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);

  const [isDragging, setIsDragging] = useState(false);

  const [uploadCsv, { isLoading, error, reset }] = useUploadCsvMutation();

  // Seçilen dosyanın temel istemci kontrollerini yapar.
  function selectFile(selectedFile: File) {
    if (isLoading) return;

    reset();
    setValidationError(null);
    setFile(null);

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setValidationError("Lütfen CSV formatında bir dosya seçin.");
      return;
    }

    if (selectedFile.size === 0) {
      setValidationError("Dosya boş olamaz.");
      return;
    }

    if (selectedFile.size > MAX_CSV_FILE_SIZE) {
      setValidationError("Dosya boyutu 512 MiB sınırını aşamaz.");
      return;
    }

    if (selectedFile.name.length > 255) {
      setValidationError("Dosya adı 255 karakteri aşamaz.");
      return;
    }

    setFile(selectedFile);
  }

  // Sürüklenen dosyayı yakalar.
  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    if (isLoading) return;

    const files = event.dataTransfer.files;

    if (files.length !== 1) {
      setFile(null);
      reset();
      setValidationError("Her aktarım için yalnızca bir dosya seçin.");
      return;
    }

    selectFile(files[0]);
  }

  // Seçilen dosyayı ve önceki hata durumlarını temizler.
  function clearFile() {
    setFile(null);
    setValidationError(null);
    reset();

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  // CSV dosyasını yükler ve oluşturulan işe yönlendirir.
  async function handleUpload() {
    if (!file || isLoading) return;

    try {
      const job = await uploadCsv(file).unwrap();

      navigate(`/imports/${job.id}`);
    } catch {
      // Hata bilgisi RTK Query mutation state üzerinden gösterilir.
    }
  }

  const displayError = error ? getApiError(error) : null;

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <h1>Yeni Aktarım</h1>

        <p>Müşteri kayıtlarını içeren CSV dosyanızı sisteme yükleyin.</p>
      </div>

      <section className={styles.card}>
        <div
          className={[styles.dropzone, isDragging ? styles.dragging : ""]
            .filter(Boolean)
            .join(" ")}
          onDragOver={(event) => {
            event.preventDefault();

            if (!isLoading) {
              setIsDragging(true);
            }
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <UploadCloud
            size={48}
            className={styles.uploadIcon}
            aria-hidden="true"
          />

          <h2>CSV dosyanızı sürükleyip bırakın</h2>

          <p>veya bilgisayarınızdan bir dosya seçin</p>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            disabled={isLoading}
            onChange={(event) => {
              const selected = event.target.files?.[0];

              if (selected) {
                selectFile(selected);
              }

              event.target.value = "";
            }}
          />

          <Button
            disabled={isLoading}
            onClick={() => inputRef.current?.click()}
          >
            Dosya Seç
          </Button>

          <small>CSV formatı · Maksimum 512 MiB</small>
        </div>

        {validationError && (
          <p className={styles.validationError} role="alert">
            {validationError}
          </p>
        )}

        {file && (
          <div className={styles.selectedFile}>
            <FileSpreadsheet size={32} aria-hidden="true" />

            <div className={styles.fileInfo}>
              <strong>{file.name}</strong>

              <small>
                {formatBytes(file.size)}
                {" · "}
                {isLoading ? "Yükleniyor" : "Yüklemeye hazır"}
              </small>
            </div>

            <Button
              variant="ghost"
              size="sm"
              disabled={isLoading}
              aria-label="Seçilen dosyayı kaldır"
              onClick={clearFile}
            >
              <X size={18} />
            </Button>
          </div>
        )}

        {displayError && (
          <StatePanel
            type="error"
            description={displayError.message}
            requestId={displayError.requestId}
          />
        )}

        {displayError && (
          <p role="status">
            Yeniden yüklemeden önce aktarım geçmişini kontrol edin.
          </p>
        )}

        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={isLoading || !file}
            onClick={clearFile}
          >
            Temizle
          </Button>

          <Button
            disabled={!file}
            isLoading={isLoading}
            onClick={() => void handleUpload()}
          >
            {isLoading ? "Dosya yükleniyor..." : "Aktarımı Başlat"}
          </Button>
        </div>
      </section>

      <section className={styles.card}>
        <h2>Dosya Formatı</h2>

        <p>CSV dosyanız aşağıdaki sütunları belirtilen sırada içermelidir.</p>

        <div className={styles.csvExample}>
          <code>
            Customer ID, First Name, Last Name, National ID, Email, Phone, Birth
            Date, Created Date
          </code>
        </div>

        <p>Her dosyada en fazla 1.000.000 müşteri kaydı işlenebilir.</p>

        <p>Hatalı ve tekrarlanan kayıtlar ayrı olarak raporlanır.</p>
      </section>
    </div>
  );
}
