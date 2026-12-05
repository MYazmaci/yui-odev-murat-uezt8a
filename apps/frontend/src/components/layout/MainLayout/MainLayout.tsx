import { Outlet } from "react-router-dom";

import { Header } from "../Header/Header";
import { Sidebar } from "../Sidebar/Sidebar";

import styles from "./MainLayout.module.scss";

// Tüm sayfaların ortak uygulama yerleşimini oluşturur.
export function MainLayout() {
  return (
    <div className={styles.layout}>
      <Sidebar />

      <div className={styles.workspace}>
        <Header />

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
