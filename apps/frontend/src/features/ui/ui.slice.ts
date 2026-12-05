import { createSlice } from "@reduxjs/toolkit";

import type { PayloadAction } from "@reduxjs/toolkit";

export type Theme = "light" | "dark";

interface UiState {
  theme: Theme;
  sidebarCollapsed: boolean;
}

const initialState: UiState = {
  theme: "light",
  sidebarCollapsed: false,
};

const uiSlice = createSlice({
  name: "ui",

  initialState,

  reducers: {
    // Uygulamanın aktif temasını değiştirir.
    setTheme(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
    },

    // Açık ve koyu tema arasında geçiş yapar.
    toggleTheme(state) {
      state.theme = state.theme === "light" ? "dark" : "light";
    },

    // Sol navigasyon menüsünü açar veya daraltır.
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },

    // Navigasyon menüsünün durumunu belirler.
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload;
    },
  },
});

export const { setTheme, toggleTheme, toggleSidebar, setSidebarCollapsed } =
  uiSlice.actions;

export default uiSlice.reducer;
