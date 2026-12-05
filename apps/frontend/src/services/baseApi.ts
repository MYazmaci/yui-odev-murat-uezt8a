import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// Tüm API servislerinin ortak HTTP altyapısını oluşturur.
export const baseApi = createApi({
  reducerPath: "api",

  baseQuery: fetchBaseQuery({
    baseUrl: "/api",
    timeout: 15_000,
    cache: "no-store",

    prepareHeaders: (headers) => {
      headers.set("Accept", "application/json");

      return headers;
    },
  }),

  tagTypes: [
    "Imports",
    "ImportDetail",
    "ImportErrors",
    "ImportSummary",
    "Statistics",
    "Health",
  ],

  keepUnusedDataFor: 60,

  refetchOnReconnect: true,

  endpoints: () => ({}),
});
