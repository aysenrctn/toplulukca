/**
 * Topluluk yöneticisinin izinleri (plan 3.4, karar #7).
 * Bir yönetici yalnızca sahip olduğu izinlerin kapsadığı işleri yapabilir.
 * Değerler API'de ve veritabanında aynen kullanılır; adı değişmez, yalnızca yenisi eklenir.
 */
export enum CommunityPermission {
  /** Başvurular, başvuru cevapları, üye listesi, üye çıkarma. */
  Members = 'MEMBERS',
  /** Etkinlikler, kayıt listesi, katılım işaretleme. */
  Events = 'EVENTS',
  /** Duyurular. */
  Announcements = 'ANNOUNCEMENTS',
  /** Topluluk sayfası bilgileri ve başvuru soruları. */
  Community = 'COMMUNITY',
  /** Üyeyi yönetici yapma ve yöneticilere izin verme. */
  Admins = 'ADMINS',
}

/** Bütün izinler, yanıtlarda kullanılan sabit sırayla. */
export const ALL_COMMUNITY_PERMISSIONS: readonly CommunityPermission[] =
  Object.values(CommunityPermission);

/** İzinleri sabit sıraya dizer; yanıtlar veritabanının döndürdüğü sıraya bağlı kalmaz. */
export function sortPermissions(
  permissions: Iterable<CommunityPermission>,
): CommunityPermission[] {
  const owned = new Set(permissions);
  return ALL_COMMUNITY_PERMISSIONS.filter((permission) =>
    owned.has(permission),
  );
}
