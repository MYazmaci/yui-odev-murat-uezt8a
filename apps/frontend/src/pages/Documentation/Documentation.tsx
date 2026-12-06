import { useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import { diagrams, localized } from "./architecture";
import type { Diagram, DocumentationLanguage } from "./architecture";
import styles from "./Documentation.module.scss";

// Okunabilir, tema uyumlu ve ek bağımlılık gerektirmeyen SVG diyagramı.
function ArchitectureDiagram({ diagram, language }: {
  diagram: Diagram;
  language: DocumentationLanguage;
}) {
  const markerId = useId();
  const titleId = useId();
  const descriptionId = useId();
  return (
    <section className={styles.card} id={diagram.id}>
      <h2>{localized(diagram.title, language)}</h2>
      <p>{localized(diagram.description, language)}</p>
      <div className={styles.diagramScroll} tabIndex={0} role="region"
        aria-label={localized(diagram.title, language)}>
        <svg className={styles.diagram} viewBox={`0 0 780 ${diagram.height}`}
          role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
          <title id={titleId}>{localized(diagram.title, language)}</title>
          <desc id={descriptionId}>{localized(diagram.description, language)}</desc>
          <defs>
            <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0 0 L8 4 L0 8 Z" fill="var(--color-text-muted)" />
            </marker>
          </defs>
          {diagram.edges.map((edge) => (
            <path key={edge} d={edge} fill="none" stroke="var(--color-text-muted)"
              strokeWidth="1.5" markerEnd={`url(#${markerId})`} />
          ))}
          {diagram.nodes.map((node) => (
            <g key={`${node.x}-${node.y}`} transform={`translate(${node.x} ${node.y})`}>
              <rect width="220" height="64" rx="9" fill="var(--color-primary-soft)" stroke="var(--color-border)" />
              <text x="110" y="26" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-text)">
                {localized(node.title, language)}
              </text>
              <text x="110" y="46" textAnchor="middle" fontSize="10.5" fill="var(--color-text-secondary)">
                {localized(node.detail, language)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}

// API dokümantasyonu ve mimariyi aynı ekrandan sunar.
export function Documentation() {
  const [language, setLanguage] = useState<DocumentationLanguage>("tr");
  const tr = language === "tr";
  return (
    <div className={styles.page} lang={language}>
      <div className={styles.heading}>
        <div>
          <h1>{tr ? "Dokümantasyon" : "Documentation"}</h1>
          <p>{tr ? "API sözleşmesi, sistem mimarisi ve veri işleme akışları." : "API contract, system architecture and data processing flows."}</p>
        </div>
        <div className={styles.languages} role="group" aria-label={tr ? "Dokümantasyon dili" : "Documentation language"}>
          <button type="button" aria-pressed={tr} onClick={() => setLanguage("tr")}>Türkçe</button>
          <button type="button" aria-pressed={!tr} onClick={() => setLanguage("en")}>English</button>
        </div>
      </div>
      <section className={styles.card}>
        <h2>Swagger / OpenAPI</h2>
        <p>{tr ? "API uç noktalarını, istek ve yanıt şemalarını inceleyin. Swagger sunucu ayarlarında kapalıysa bağlantılar kullanılamaz." : "Explore API endpoints, request and response schemas. Links are unavailable when Swagger is disabled on the server."}</p>
        <div className={styles.links}>
          <a href="/api/docs/tr/" target="_blank" rel="noopener noreferrer">Swagger — Türkçe <ExternalLink size={16} aria-hidden="true" /></a>
          <a href="/api/docs/en/" target="_blank" rel="noopener noreferrer">Swagger — English <ExternalLink size={16} aria-hidden="true" /></a>
          <a href={`/api/docs/${language}/openapi.json`} target="_blank" rel="noopener noreferrer">OpenAPI JSON <ExternalLink size={16} aria-hidden="true" /></a>
        </div>
      </section>
      <nav className={styles.links} aria-label={tr ? "Mimari bölümleri" : "Architecture sections"}>
        {diagrams.map((diagram) => <a key={diagram.id} href={`#${diagram.id}`}>{localized(diagram.title, language)}</a>)}
      </nav>
      {diagrams.map((diagram) => <ArchitectureDiagram key={diagram.id} diagram={diagram} language={language} />)}
      <section className={styles.card}>
        <h2>{tr ? "Tasarım sınırları" : "Design limitations"}</h2>
        <p>{tr ? "Yerel teknik değerlendirme için tasarlanmıştır. Kimlik doğrulama ve yetkilendirme yoktur. Tüm altyapı arızalarında exactly-once garantisi verilmez; gerçek kişisel veri kullanılmamalıdır." : "Designed for local technical assessment. Authentication and authorization are absent. Exactly-once execution is not guaranteed under arbitrary infrastructure failures; do not use real personal data."}</p>
      </section>
    </div>
  );
}
