import { errorText, isApiError } from "./api-errors";

export type AuthField = "name" | "email" | "password";

/** Backend'deki alan adı → formdaki alan */
const FIELD: Record<string, AuthField> = { fullName: "name", email: "email", password: "password" };

/** E-postadaki bağlantı artık işe yaramıyor: süresi dolmuş, kullanılmış ya da token bozuk */
export const isDeadLink = (error: unknown): boolean =>
  isApiError(error, "RESET_TOKEN_INVALID") ||
  isApiError(error, "VERIFICATION_TOKEN_INVALID") ||
  (isApiError(error, "VALIDATION_ERROR") && error.details.some((d) => d.field === "token"));

/**
 * Hesap formlarındaki hatayı yerine koyar: alana ait olan alanın altında, kalanı formun altında görünür.
 * Yanlış şifrede hangisinin yanlış olduğu bilinmez; bu yüzden o hata forma aittir.
 */
export function authErrors(error: unknown): { fields: Partial<Record<AuthField, string>>; form: string } {
  const fields: Partial<Record<AuthField, string>> = {};
  if (isApiError(error, "EMAIL_ALREADY_REGISTERED")) fields.email = errorText(error);
  if (isApiError(error, "VALIDATION_ERROR"))
    for (const { field, message } of error.details) {
      const name = Object.hasOwn(FIELD, field) ? FIELD[field] : undefined;
      if (name) fields[name] ??= message;
    }
  return { fields, form: Object.keys(fields).length ? "" : errorText(error) };
}
