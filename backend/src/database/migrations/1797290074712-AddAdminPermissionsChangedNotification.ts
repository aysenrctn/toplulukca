import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan 3.4 ve 5.8: yönetici izinleri değişince oluşan `ADMIN_PERMISSIONS_CHANGED`
 * bildirim türü (karar #7). İzin tablosu (AddAdminPermissions) bu türü eklememişti.
 *
 * Dikkat: `down`, bu türdeki bildirimleri siler; PostgreSQL enum'dan değer çıkarmaya
 * izin vermediği için tür yeniden oluşturulur ve eski türe sığmayan satır kalamaz.
 */
export class AddAdminPermissionsChangedNotification1797290074712 implements MigrationInterface {
  name = 'AddAdminPermissionsChangedNotification1797290074712';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TYPE "public"."notifications_type_enum"
            ADD VALUE 'ADMIN_PERMISSIONS_CHANGED'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DELETE FROM "notifications" WHERE "type" = 'ADMIN_PERMISSIONS_CHANGED'
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."notifications_type_enum_old" AS ENUM(
                'MEMBERSHIP_APPROVED',
                'MEMBERSHIP_REJECTED',
                'EVENT_CANCELLED',
                'EVENT_UPDATED'
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ALTER COLUMN "type" TYPE "public"."notifications_type_enum_old" USING "type"::"text"::"public"."notifications_type_enum_old"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."notifications_type_enum"
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."notifications_type_enum_old"
            RENAME TO "notifications_type_enum"
        `);
  }
}
