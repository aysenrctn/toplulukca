import { describe, expect, it } from "vitest";
import { ApiError, ERROR_TEXT } from "./api-errors";
import { authErrors, isDeadLink } from "./auth-errors";

describe("authErrors", () => {
  it("kayıtlı e-postayı e-posta alanında gösterir", () => {
    expect(authErrors(new ApiError(409, "EMAIL_ALREADY_REGISTERED"))).toEqual({
      fields: { email: ERROR_TEXT.EMAIL_ALREADY_REGISTERED },
      form: "",
    });
  });

  it("doğrulama ayrıntılarını formdaki alanlara dağıtır, alan başına ilkini alır", () => {
    const error = new ApiError(400, "VALIDATION_ERROR", [
      { field: "fullName", message: "Adını ve soyadını yaz." },
      { field: "fullName", message: "ikinci" },
      { field: "phone", message: "formda yok" },
    ]);
    expect(authErrors(error)).toEqual({ fields: { name: "Adını ve soyadını yaz." }, form: "" });
  });

  it("alanı bilinmeyen hatayı formun altında gösterir", () => {
    expect(authErrors(new ApiError(400, "VALIDATION_ERROR", [{ field: "toString", message: "x" }]))).toEqual({
      fields: {},
      form: ERROR_TEXT.VALIDATION_ERROR,
    });
    expect(authErrors(new ApiError(401, "INVALID_CREDENTIALS")).form).toBe(ERROR_TEXT.INVALID_CREDENTIALS);
    expect(authErrors(new ApiError(0, "NETWORK_ERROR")).form).toBe(ERROR_TEXT.NETWORK_ERROR);
  });
});

describe("isDeadLink", () => {
  it("geçersiz ve bozuk token'ı ayırır", () => {
    expect(isDeadLink(new ApiError(400, "RESET_TOKEN_INVALID"))).toBe(true);
    expect(isDeadLink(new ApiError(400, "VERIFICATION_TOKEN_INVALID"))).toBe(true);
    expect(isDeadLink(new ApiError(400, "VALIDATION_ERROR", [{ field: "token", message: "x" }]))).toBe(true);
  });

  it("başka hatada bağlantıyı geçersiz saymaz", () => {
    expect(isDeadLink(new ApiError(400, "VALIDATION_ERROR", [{ field: "password", message: "x" }]))).toBe(false);
    expect(isDeadLink(new ApiError(0, "NETWORK_ERROR"))).toBe(false);
  });
});
