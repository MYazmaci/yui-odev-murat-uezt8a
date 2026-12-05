interface DisplayError {
  message: string;
  requestId?: string;
}

// API hatalarını kullanıcıya uygun Türkçe mesajlara dönüştürür.
export function getApiError(error: unknown): DisplayError {
  const fallback = {
    message: "Beklenmeyen bir hata oluştu.",
  };

  if (typeof error !== "object" || error === null || !("status" in error)) {
    return fallback;
  }

  const data =
    "data" in error && typeof error.data === "object" && error.data !== null
      ? error.data
      : null;

  const requestId =
    data && "requestId" in data && typeof data.requestId === "string"
      ? data.requestId
      : undefined;

  const messages: Record<string, string> = {
    "400": "Gönderilen bilgiler veya CSV formatı geçersiz.",
    "404": "İstenen kayıt bulunamadı.",
    "413": "Dosya izin verilen boyutu aşıyor.",
    "429": "Çok fazla istek gönderildi. Bir süre sonra tekrar deneyin.",
    "500": "Sunucu tarafında bir hata oluştu.",
    "503": "Sunucu şu anda hizmet veremiyor.",
    FETCH_ERROR: "Sunucuya bağlanılamadı.",
    TIMEOUT_ERROR: "İstek zaman aşımına uğradı.",
    PARSING_ERROR: "Sunucudan geçersiz yanıt alındı.",
  };

  return {
    message: messages[String(error.status)] ?? fallback.message,
    ...(requestId ? { requestId } : {}),
  };
}
