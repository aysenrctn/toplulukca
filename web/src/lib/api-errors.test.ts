import { describe, expect, it } from "vitest";
import { ApiError, ERROR_TEXT, errorText, isApiError, toApiError } from "./api-errors";

describe("toApiError", () => {
  it("backend'in kodunu ve alan ayrıntılarını taşır", () => {
    const details = [{ field: "email", message: "Geçerli bir e-posta adresi gir." }];
    const error = toApiError(400, { statusCode: 400, code: "VALIDATION_ERROR", message: "x", details });
    expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR", details });
  });

  it("tanımadığı kodu ve bozuk ayrıntıyı genel hataya çevirir", () => {
    expect(toApiError(409, { code: "YENI_KOD" }).code).toBe("INTERNAL_ERROR");
    expect(toApiError(409, { code: "toString" }).code).toBe("INTERNAL_ERROR");
    expect(toApiError(400, { code: "VALIDATION_ERROR", details: [null, "a", { field: 1 }] }).details).toEqual([]);
  });

  it("JSON olmayan 5xx yanıtını sunucuya ulaşılamadı sayar", () => {
    expect(toApiError(500, undefined).code).toBe("SERVICE_UNAVAILABLE");
    expect(toApiError(404, undefined).code).toBe("INTERNAL_ERROR");
  });
});

describe("errorText", () => {
  it("metni koda göre seçer, başka hatada genel metni verir", () => {
    expect(errorText(new ApiError(401, "INVALID_CREDENTIALS"))).toBe(ERROR_TEXT.INVALID_CREDENTIALS);
    expect(errorText(new TypeError("x"))).toBe(ERROR_TEXT.INTERNAL_ERROR);
  });
});

describe("isApiError", () => {
  it("istenirse kodu da karşılaştırır", () => {
    const error = new ApiError(401, "UNAUTHENTICATED");
    expect(isApiError(error)).toBe(true);
    expect(isApiError(error, "UNAUTHENTICATED")).toBe(true);
    expect(isApiError(error, "FORBIDDEN")).toBe(false);
    expect(isApiError(new Error("x"))).toBe(false);
  });
});
