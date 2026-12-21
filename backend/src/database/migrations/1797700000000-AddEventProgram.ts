import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan 5.6 ve 7.7, karar #24: "Program" ve "Yanına alman gerekenler" ayrı alanlar.
 * Eski etkinliklerde ikisi de boş kalır.
 *
 * Dikkat: `down`, girilmiş program ve "yanına al" bilgilerini kalıcı olarak siler.
 */
export class AddEventProgram1797700000000 implements MigrationInterface {
  name = 'AddEventProgram1797700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD "bring" text
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD "program" jsonb
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD CONSTRAINT "CHK_events_program_steps" CHECK (
                    CASE WHEN "program" IS NULL THEN true WHEN jsonb_typeof("program") = 'array' THEN jsonb_array_length("program") BETWEEN 1 AND 20 ELSE false END
                )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "events" DROP CONSTRAINT "CHK_events_program_steps"
        `);
    await queryRunner.query(`
            ALTER TABLE "events" DROP COLUMN "program"
        `);
    await queryRunner.query(`
            ALTER TABLE "events" DROP COLUMN "bring"
        `);
  }
}
