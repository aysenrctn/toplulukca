/**
 * API'nin döndüğü hata kodları (plan 6.1). Bu liste bir sözleşmedir:
 * - Bir kodun adı değişmez, kod kaldırılmaz.
 * - Yeni kod yalnızca eklenir; ekleyen PR plandaki tabloyu da günceller.
 * Kullanıcıya gösterilecek metin `message` alanındadır; karar `code` değerine göre verilir.
 */
export const ErrorCode = {
  // 400
  ValidationError: 'VALIDATION_ERROR',
  InvalidDateRange: 'INVALID_DATE_RANGE',
  ResetTokenInvalid: 'RESET_TOKEN_INVALID',
  VerificationTokenInvalid: 'VERIFICATION_TOKEN_INVALID',
  WrongCurrentPassword: 'WRONG_CURRENT_PASSWORD',
  // 401
  Unauthenticated: 'UNAUTHENTICATED',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  // 403
  Forbidden: 'FORBIDDEN',
  CsrfOriginMismatch: 'CSRF_ORIGIN_MISMATCH',
  MembersOnlyEvent: 'MEMBERS_ONLY_EVENT',
  EmailNotVerified: 'EMAIL_NOT_VERIFIED',
  CommunityPermissionRequired: 'COMMUNITY_PERMISSION_REQUIRED',
  PermissionNotGrantable: 'PERMISSION_NOT_GRANTABLE',
  // 404
  NotFound: 'NOT_FOUND',
  UserNotFound: 'USER_NOT_FOUND',
  // 409
  EmailAlreadyRegistered: 'EMAIL_ALREADY_REGISTERED',
  CommunitySlugTaken: 'COMMUNITY_SLUG_TAKEN',
  MembershipAlreadyPending: 'MEMBERSHIP_ALREADY_PENDING',
  MembershipAlreadyMember: 'MEMBERSHIP_ALREADY_MEMBER',
  MembershipAlreadyAdmin: 'MEMBERSHIP_ALREADY_ADMIN',
  ApplicationAlreadyDecided: 'APPLICATION_ALREADY_DECIDED',
  LastAdminCannotLeave: 'LAST_ADMIN_CANNOT_LEAVE',
  LastAdminCannotBeRemoved: 'LAST_ADMIN_CANNOT_BE_REMOVED',
  LastAdminManager: 'LAST_ADMIN_MANAGER',
  EventNotEditable: 'EVENT_NOT_EDITABLE',
  CapacityBelowRegistrations: 'CAPACITY_BELOW_REGISTRATIONS',
  EventNotOpen: 'EVENT_NOT_OPEN',
  RegistrationClosed: 'REGISTRATION_CLOSED',
  AlreadyRegistered: 'ALREADY_REGISTERED',
  EventFull: 'EVENT_FULL',
  RegistrationNotActive: 'REGISTRATION_NOT_ACTIVE',
  AttendanceNotOpen: 'ATTENDANCE_NOT_OPEN',
  // 429
  TooManyRequests: 'TOO_MANY_REQUESTS',
  // 5xx
  InternalError: 'INTERNAL_ERROR',
  ServiceUnavailable: 'SERVICE_UNAVAILABLE',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
