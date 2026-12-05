import { configureStore } from "@reduxjs/toolkit";

import { setupListeners } from "@reduxjs/toolkit/query";

import { baseApi } from "../services/baseApi";

import uiReducer from "../features/ui/ui.slice";

// Merkezi uygulama store'unu oluşturur.
export function createAppStore() {
  return configureStore({
    reducer: {
      ui: uiReducer,

      [baseApi.reducerPath]: baseApi.reducer,
    },

    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

export const store = createAppStore();

setupListeners(store.dispatch);

export type AppStore = ReturnType<typeof createAppStore>;

export type RootState = ReturnType<AppStore["getState"]>;

export type AppDispatch = AppStore["dispatch"];
