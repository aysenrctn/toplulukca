import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plan 5.3 ve 5.4, karar #1: kulübe özel başvuru soruları.
 * Serbest metinli `application_note` kalkar; yerini topluluğun soruları
 * (`application_questions`) ve başvurudaki cevaplar (`application_answers`) alır.
 * Eski notlar taşınmaz: bir soruya karşılık gelmezler.
 *
 * Dikkat: `down`, toplulukların sorularını ve başvurulardaki cevapları kalıcı olarak siler;
 * geri alınan migration yeniden uygulandığında bu veriler geri gelmez.
 */
export class AddApplicationQuestions1797170981459 implements MigrationInterface {
  name = 'AddApplicationQuestions1797170981459';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "communities"
            ADD "application_questions" jsonb NOT NULL DEFAULT '[]'
        `);
    await queryRunner.query(`
            ALTER TABLE "communities"
            ADD CONSTRAINT "CHK_communities_application_questions_max" CHECK (
                    CASE WHEN jsonb_typeof("application_questions") = 'array' THEN jsonb_array_length("application_questions") <= 5 ELSE false END
                )
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships" DROP COLUMN "application_note"
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships"
            ADD "application_answers" jsonb NOT NULL DEFAULT '[]'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "memberships" DROP COLUMN "application_answers"
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships"
            ADD "application_note" text
        `);
    await queryRunner.query(`
            ALTER TABLE "communities" DROP CONSTRAINT "CHK_communities_application_questions_max"
        `);
    await queryRunner.query(`
            ALTER TABLE "communities" DROP COLUMN "application_questions"
        `);
  }
}
