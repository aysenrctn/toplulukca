import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan 3.4 ve 5.4: yönetici izinleri tablosu (karar #7).
 *
 * Dikkat: `up`, o an yönetici olan herkese beş izni de verir. Canlıda bu migration geri
 * alınıp yeniden uygulanırsa, sonradan kısıtlanmış izinler de dahil bütün yöneticiler
 * yeniden tam yetkili olur ve izinleri kimin verdiği bilgisi kaybolur.
 */
export class AddAdminPermissions1797170377421 implements MigrationInterface {
  name = 'AddAdminPermissions1797170377421';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TYPE "public"."admin_permissions_permission_enum" AS ENUM(
                'MEMBERS',
                'EVENTS',
                'ANNOUNCEMENTS',
                'COMMUNITY',
                'ADMINS'
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "admin_permissions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "membership_id" uuid NOT NULL,
                "permission" "public"."admin_permissions_permission_enum" NOT NULL,
                "granted_by" uuid,
                "granted_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_97efc32c48511fc4061111040a0" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_admin_permissions_membership_permission" ON "admin_permissions" ("membership_id", "permission")
        `);
    await queryRunner.query(`
            ALTER TABLE "admin_permissions"
            ADD CONSTRAINT "FK_16f45b757d92836c6989504f38e" FOREIGN KEY ("membership_id") REFERENCES "memberships"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "admin_permissions"
            ADD CONSTRAINT "FK_98b3d6590ee2077e8ad703720dc" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    // Bu migration'dan önce yönetici olanlar her şeyi yapabiliyordu; yetkileri
    // değişmesin diye bütün izinleri alırlar. "granted_by" boş kalır: bu izinleri
    // yalnızca platform yöneticisi geri alabilir (plan 3.4).
    await queryRunner.query(`
            INSERT INTO "admin_permissions" ("membership_id", "permission")
            SELECT m."id", p."permission"
            FROM "memberships" m
            CROSS JOIN unnest(enum_range(NULL::"public"."admin_permissions_permission_enum")) AS p("permission")
            WHERE m."role" = 'ADMIN' AND m."status" = 'APPROVED'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "admin_permissions" DROP CONSTRAINT "FK_98b3d6590ee2077e8ad703720dc"
        `);
    await queryRunner.query(`
            ALTER TABLE "admin_permissions" DROP CONSTRAINT "FK_16f45b757d92836c6989504f38e"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_admin_permissions_membership_permission"
        `);
    await queryRunner.query(`
            DROP TABLE "admin_permissions"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."admin_permissions_permission_enum"
        `);
  }
}
