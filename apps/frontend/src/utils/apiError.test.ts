import { describe, it, expect } from "vitest";

import { getApiError } from "./apiError";

describe("API Error Handling", () => {
  it("translates bad request errors", () => {
    expect(
      getApiError({
        status: 400,
      }).message,
    ).toBe("Gönderilen bilgiler veya CSV formatı geçersiz.");
  });

  it("preserves request identifiers", () => {
    const result = getApiError({
      status: 500,
      data: {
        requestId: "test-request-id",
      },
    });

    expect(result.requestId).toBe("test-request-id");

    expect(result.message).toBe("Sunucu tarafında bir hata oluştu.");
  });

  it("translates network errors", () => {
    expect(
      getApiError({
        status: "FETCH_ERROR",
      }).message,
    ).toBe("Sunucuya bağlanılamadı.");
  });

  it("translates timeout errors", () => {
    expect(
      getApiError({
        status: "TIMEOUT_ERROR",
      }).message,
    ).toBe("İstek zaman aşımına uğradı.");
  });

  it("handles unexpected errors safely", () => {
    expect(getApiError(null).message).toBe("Beklenmeyen bir hata oluştu.");
  });
});
