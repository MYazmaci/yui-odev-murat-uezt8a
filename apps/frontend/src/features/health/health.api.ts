import { baseApi } from "../../services/baseApi";

import type { HealthResponse, ReadinessResponse } from "../../types/api.types";

export const healthApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Backend uygulamasının sağlık durumunu getirir.
    getHealth: builder.query<HealthResponse, void>({
      query: () => "/health",

      providesTags: ["Health"],
    }),

    // PostgreSQL ve Redis servis durumlarını getirir.
    getReadiness: builder.query<ReadinessResponse, void>({
      query: () => ({
        url: "/health/ready",

        validateStatus: (response, body) =>
          response.status === 200 ||
          (response.status === 503 &&
            body?.status === "unavailable" &&
            ["up", "down"].includes(body?.services?.postgres) &&
            ["up", "down"].includes(body?.services?.redis)),
      }),

      providesTags: ["Health"],
    }),
  }),
});

export const { useGetHealthQuery, useGetReadinessQuery } = healthApi;
