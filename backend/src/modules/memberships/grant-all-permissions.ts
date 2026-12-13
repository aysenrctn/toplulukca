import type { EntityManager } from 'typeorm';
import { ALL_COMMUNITY_PERMISSIONS } from './community-permission.js';
import { AdminPermission } from './entities/admin-permission.entity.js';

/**
 * Bir yönetici üyeliğine bütün izinleri verir (plan 3.4, 7.10): platform yöneticisinin
 * atadığı yönetici ve seed'in oluşturduğu yönetici her şeyi yapabilir hâlde başlar.
 * Yönetici üyeliğini oluşturan her kod yolu bunu çağırır; çağırmazsa yöneticinin hiç
 * izni olmaz, kimsede ADMINS bulunmadığı için de topluluk yönetici atayamaz hâle gelir.
 *
 * Üyeliği yazan işlemle aynı transaction'da çağrılır; o yüzden `EntityManager` alır.
 * Tekrar çağırmak güvenlidir: zaten verilmiş izne dokunmaz, onu kimin verdiğini değiştirmez.
 *
 * @param grantedById İzni veren kullanıcı. Boşsa izni platform yöneticisi vermiş sayılır
 *   ve yalnızca platform yöneticisi geri alabilir.
 */
export async function grantAllPermissions(
  manager: EntityManager,
  membershipId: string,
  grantedById: string | null = null,
): Promise<void> {
  await manager
    .createQueryBuilder()
    .insert()
    .into(AdminPermission)
    .values(
      ALL_COMMUNITY_PERMISSIONS.map((permission) => ({
        membershipId,
        permission,
        grantedById,
      })),
    )
    .orIgnore()
    .execute();
}
