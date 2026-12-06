import { BrowserRouter, Link, Route, Routes } from "react-router-dom";

import { MainLayout } from "../components/layout/MainLayout/MainLayout";

import { Dashboard } from "../pages/Dashboard/Dashboard";

import { NewImport } from "../pages/NewImport/NewImport";

import { ImportHistory } from "../pages/ImportHistory/ImportHistory";

import { ImportDetail } from "../pages/ImportDetail/ImportDetail";

import { SystemHealth } from "../pages/SystemHealth/SystemHealth";

import { Documentation } from "../pages/Documentation/Documentation";

// Geçersiz adresler için bilgilendirme ekranı oluşturur.
function NotFound() {
  return (
    <div>
      <h1>404 — Sayfa Bulunamadı</h1>

      <p>Aradığınız sayfa mevcut değil.</p>

      <Link to="/">Genel Bakış ekranına dön</Link>
    </div>
  );
}

// Uygulamanın sayfa ve layout eşleşmelerini yönetir.
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={<Dashboard />} />

          <Route path="imports/new" element={<NewImport />} />

          <Route path="imports" element={<ImportHistory />} />

          <Route path="imports/:id" element={<ImportDetail />} />

          <Route path="system-health" element={<SystemHealth />} />

          <Route path="documentation" element={<Documentation />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
