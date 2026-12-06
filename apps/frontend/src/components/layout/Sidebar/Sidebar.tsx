import {
  Activity,
  BookOpen,
  Database,
  History,
  LayoutDashboard,
  UploadCloud,
} from "lucide-react";

import { NavLink } from "react-router-dom";

import { useAppSelector } from "../../../app/hooks";

import styles from "./Sidebar.module.scss";

const navigationItems = [
  {
    path: "/",
    label: "Genel Bakış",
    icon: LayoutDashboard,
    end: true,
  },
  {
    path: "/imports/new",
    label: "Yeni Aktarım",
    icon: UploadCloud,
    end: true,
  },
  {
    path: "/imports",
    label: "Aktarım Geçmişi",
    icon: History,
    end: true,
  },
  {
    path: "/system-health",
    label: "Sistem Durumu",
    icon: Activity,
    end: true,
  },
  {
    path: "/documentation",
    label: "Dokümantasyon",
    icon: BookOpen,
    end: true,
  },
];

// Uygulamanın sol navigasyon menüsünü oluşturur.
export function Sidebar() {
  const collapsed = useAppSelector((state) => state.ui.sidebarCollapsed);

  return (
    <aside
      id="main-sidebar"
      className={[styles.sidebar, collapsed ? styles.collapsed : ""]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.brand}>
        <div className={styles.logo}>
          <Database size={24} aria-hidden="true" />
        </div>

        <div className={styles.brandText}>
          <strong>YUI DataFlow</strong>
          <span>Veri Yönetimi</span>
        </div>
      </div>

      <nav className={styles.navigation} aria-label="Ana navigasyon">
        <span className={styles.sectionTitle}>YÖNETİM PANELİ</span>

        {navigationItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              title={item.label}
              aria-label={item.label}
              className={({ isActive }) =>
                [styles.link, isActive ? styles.active : ""]
                  .filter(Boolean)
                  .join(" ")
              }
            >
              <Icon size={20} aria-hidden="true" />

              <span className={styles.linkText}>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className={styles.footer}>
        <span className={styles.footerText}>YUI DataFlow v1.0.0</span>
      </div>
    </aside>
  );
}
