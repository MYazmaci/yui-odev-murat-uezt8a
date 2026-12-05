import { baseApi } from "../../services/baseApi";

import type {
  ImportJob,
  ImportError,
  ImportSummary,
  ImportErrorType,
  PaginationParams,
  ImportErrorParams,
  ImportStatistics,
} from "../../types/import.types";

import type { PaginatedResponse } from "../../types/api.types";

export const importsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Sistem genelindeki aktarım istatistiklerini getirir.
    getImportStatistics: builder.query<ImportStatistics, void>({
      query: () => "/imports/statistics",

      providesTags: ["Statistics"],
    }),

    // Sayfalanmış aktarım geçmişini getirir.
    getImports: builder.query<PaginatedResponse<ImportJob>, PaginationParams>({
      query: ({ page, limit }) => ({
        url: "/imports",
        params: { page, limit },
      }),
      providesTags: ["Imports"],
    }),

    // Aktarımın güncel durumunu getirir.
    getImport: builder.query<ImportJob, string>({
      query: (id) => `/imports/${encodeURIComponent(id)}`,

      providesTags: (_result, _error, id) => [{ type: "ImportDetail", id }],
    }),

    // CSV dosyasını backend servisine yükler.
    uploadCsv: builder.mutation<ImportJob, File>({
      query: (file) => {
        const formData = new FormData();

        formData.append("file", file);

        return {
          url: "/imports/upload",
          method: "POST",
          body: formData,
          timeout: 300_000,
        };
      },

      invalidatesTags: (result) => (result ? ["Imports", "Statistics"] : []),
    }),

    // Aktarımın özet raporunu getirir.
    getImportSummary: builder.query<ImportSummary, string>({
      query: (id) => `/imports/${encodeURIComponent(id)}/summary`,

      providesTags: (_result, _error, id) => [{ type: "ImportSummary", id }],
    }),

    // Aktarım hatalarını filtreli ve sayfalanmış getirir.
    getImportErrors: builder.query<
      PaginatedResponse<ImportError>,
      ImportErrorParams
    >({
      query: ({ id, page, limit, errorType }) => ({
        url: `/imports/${encodeURIComponent(id)}/errors`,

        params: {
          page,
          limit,
          ...(errorType ? { errorType } : {}),
        },
      }),

      providesTags: (_result, _error, { id }) => [{ type: "ImportErrors", id }],
    }),
  }),
});

export const {
  useGetImportsQuery,
  useGetImportQuery,
  useUploadCsvMutation,
  useGetImportSummaryQuery,
  useGetImportErrorsQuery,
  useGetImportStatisticsQuery,
} = importsApi;

// Hata raporunun doğrudan indirme adresini oluşturur.
export function getErrorExportUrl(
  id: string,
  errorType?: ImportErrorType,
): string {
  const params = new URLSearchParams();

  if (errorType) {
    params.set("errorType", errorType);
  }

  const query = params.toString();

  return (
    `/api/imports/${encodeURIComponent(id)}/errors/export` +
    (query ? `?${query}` : "")
  );
}
