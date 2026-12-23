/*
  Backend'in hata biçimi (plan 6): { statusCode, code, message, details? }.
  Kullanıcıya gösterilecek metin `code` değerine göre buradan seçilir; `message` ekrana yazılmaz.
  Yeni bir kod gelirse önce buraya eklenir; eklenene kadar genel metin görünür.
*/
export const ERROR_TEXT = {
  // 400
  VALIDATION_ERROR: "Yazdıklarından biri kabul edilmedi. Alanları kontrol edip tekrar dene.",
  INVALID_DATE_RANGE: "Bitiş, başlangıçtan sonra olmalı. Tarih ve saatleri kontrol et.",
  RESET_TOKEN_INVALID: "Bu şifre bağlantısı artık geçerli değil. Yeni bir bağlantı iste.",
  VERIFICATION_TOKEN_INVALID: "Bu doğrulama bağlantısı artık geçerli değil. Yeni bir bağlantı iste.",
  WRONG_CURRENT_PASSWORD: "Şu anki şifren yanlış.",
  // 401
  UNAUTHENTICATED: "Oturumun kapanmış. Devam etmek için giriş yap.",
  INVALID_CREDENTIALS: "E-posta ya da şifre yanlış.",
  // 403
  FORBIDDEN: "Bu işlem için yetkin yok.",
  CSRF_ORIGIN_MISMATCH: "İstek kabul edilmedi. Sayfayı yenileyip tekrar dene.",
  MEMBERS_ONLY_EVENT: "Bu etkinliğe yalnızca topluluğun üyeleri kayıt olabilir.",
  EMAIL_NOT_VERIFIED: "Önce e-posta adresini doğrulaman gerekiyor.",
  COMMUNITY_PERMISSION_REQUIRED: "Bu toplulukta bu işlem için iznin yok.",
  PERMISSION_NOT_GRANTABLE: "Kendinde olmayan bir izni başkasına veremezsin.",
  // 404
  NOT_FOUND: "Aradığın kayıt bulunamadı. Silinmiş ya da adresi değişmiş olabilir.",
  USER_NOT_FOUND: "Bu e-postayla açılmış bir hesap yok.",
  // 409
  EMAIL_ALREADY_REGISTERED: "Bu e-postayla açılmış bir hesap var. Giriş yapabilir ya da şifreni sıfırlayabilirsin.",
  COMMUNITY_SLUG_TAKEN: "Bu adresi başka bir topluluk kullanıyor. Farklı bir adres seç.",
  MEMBERSHIP_ALREADY_PENDING: "Bu topluluğa zaten başvurdun, başvurun bekliyor.",
  MEMBERSHIP_ALREADY_MEMBER: "Bu topluluğa zaten üye olunmuş.",
  MEMBERSHIP_ALREADY_ADMIN: "Bu kişi zaten yönetici.",
  APPLICATION_ALREADY_DECIDED: "Bu başvuru daha önce karara bağlanmış. Listeyi yenile.",
  LAST_ADMIN_CANNOT_LEAVE: "Topluluğun tek yöneticisi ayrılamaz. Önce başka birini yönetici yap.",
  LAST_ADMIN_CANNOT_BE_REMOVED: "Topluluğun tek yöneticisi çıkarılamaz. Önce başka birini yönetici yap.",
  LAST_ADMIN_MANAGER: "Yöneticileri düzenleyebilen en az bir kişi kalmalı. Önce bu izni başka bir yöneticiye ver.",
  EVENT_NOT_EDITABLE: "Bu etkinlik artık düzenlenemez.",
  CAPACITY_BELOW_REGISTRATIONS: "Kapasite, kayıtlı kişi sayısından az olamaz.",
  EVENT_NOT_OPEN: "Bu etkinlik kayda açık değil.",
  REGISTRATION_CLOSED: "Bu etkinliğin kayıtları kapandı.",
  ALREADY_REGISTERED: "Bu etkinliğe zaten kayıtlısın.",
  EVENT_FULL: "Etkinlikte yer kalmadı.",
  REGISTRATION_NOT_ACTIVE: "Bu etkinlikte geçerli bir kayıt yok.",
  ATTENDANCE_NOT_OPEN: "Yoklama şu an açık değil.",
  // 429
  TOO_MANY_REQUESTS: "Kısa sürede çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.",
  // 5xx
  INTERNAL_ERROR: "Bir şeyler ters gitti. Biraz sonra tekrar dene.",
  SERVICE_UNAVAILABLE: "Sunucuya şu anda ulaşılamıyor. Biraz sonra tekrar dene.",
  // Backend'den gelmez: istek sunucuya hiç ulaşmadı
  NETWORK_ERROR: "Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.",
} as const;

export type ApiErrorCode = keyof typeof ERROR_TEXT;

/** Doğrulama hatasında hangi alanın neden kabul edilmediği */
export type ApiErrorDetail = { field: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(code);
    this.name = "ApiError";
  }
}

const isKnownCode = (code: unknown): code is ApiErrorCode => typeof code === "string" && Object.hasOwn(ERROR_TEXT, code);

const isDetail = (d: unknown): d is ApiErrorDetail =>
  typeof d === "object" && d !== null && "field" in d && typeof d.field === "string" && "message" in d && typeof d.message === "string";

/** Hata yanıtını ApiError'a çevirir. Gövde JSON değilse (ör. backend kapalıyken aradaki sunucunun yanıtı) duruma bakılır. */
export function toApiError(status: number, body: unknown): ApiError {
  if (typeof body === "object" && body !== null && "code" in body) {
    const details = "details" in body && Array.isArray(body.details) ? body.details.filter(isDetail) : [];
    return new ApiError(status, isKnownCode(body.code) ? body.code : "INTERNAL_ERROR", details);
  }
  return new ApiError(status, status >= 500 ? "SERVICE_UNAVAILABLE" : "INTERNAL_ERROR");
}

export const isApiError = (error: unknown, code?: ApiErrorCode): error is ApiError =>
  error instanceof ApiError && (code === undefined || error.code === code);

/** Ekranda gösterilecek Türkçe metin */
export const errorText = (error: unknown): string => ERROR_TEXT[isApiError(error) ? error.code : "INTERNAL_ERROR"];
