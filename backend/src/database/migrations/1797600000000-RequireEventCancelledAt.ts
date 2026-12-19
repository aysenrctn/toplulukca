import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan 5.6: iptal edilen etkinlikte `cancelled_at` her zaman doludur (PR #8 incelemesi).
 * Eskiden kalmış, iptal zamanı boş satırlar varsa son güncellenme zamanıyla doldurulur;
 * yoksa kısıt eklenemezdi.
 */
export class RequireEventCancelledAt1797600000000 implements MigrationInterface {
  name = 'RequireEventCancelledAt1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            UPDATE "events" SET "cancelled_at" = "updated_at"
            WHERE "status" = 'CANCELLED' AND "cancelled_at" IS NULL
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD CONSTRAINT "CHK_events_cancelled_at" CHECK (
                "status" <> 'CANCELLED'
                OR "cancelled_at" IS NOT NULL
            )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "events" DROP CONSTRAINT "CHK_events_cancelled_at"
        `);
  }
}
