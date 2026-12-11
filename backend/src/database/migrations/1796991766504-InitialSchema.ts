import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796991766504 implements MigrationInterface {
  name = 'InitialSchema1796991766504';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "communities" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "slug" text NOT NULL,
                "name" text NOT NULL,
                "short_description" text NOT NULL,
                "description" text NOT NULL,
                "city" text NOT NULL,
                "category" text NOT NULL,
                "cover_image_url" text,
                "brand_color" text NOT NULL,
                "audience" text,
                "join_condition" text,
                "meeting_frequency" text,
                "is_active" boolean NOT NULL DEFAULT true,
                "search_text" text NOT NULL,
                CONSTRAINT "CHK_communities_brand_color" CHECK (
                    "brand_color" IN (
                        'pink',
                        'peach',
                        'sage',
                        'butter',
                        'lilac',
                        'coral',
                        'mint',
                        'sand'
                    )
                ),
                CONSTRAINT "PK_fea1fe83c86ccde9d0a089e7ea2" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_communities_active_category" ON "communities" ("is_active", "category")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_communities_slug" ON "communities" ("slug")
        `);
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "email" text NOT NULL,
                "password_hash" text,
                "email_verified_at" TIMESTAMP WITH TIME ZONE,
                "full_name" text NOT NULL,
                "phone" text,
                "city" text,
                "is_platform_admin" boolean NOT NULL DEFAULT false,
                "email_notifications_enabled" boolean NOT NULL DEFAULT true,
                "token_version" integer NOT NULL DEFAULT '0',
                "deleted_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "CHK_users_email_lowercase" CHECK ("email" = lower("email")),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."announcements_visibility_enum" AS ENUM('PUBLIC', 'MEMBERS_ONLY')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."announcements_status_enum" AS ENUM('PUBLISHED', 'UNPUBLISHED')
        `);
    await queryRunner.query(`
            CREATE TABLE "announcements" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "community_id" uuid NOT NULL,
                "author_id" uuid NOT NULL,
                "title" text NOT NULL,
                "content" text NOT NULL,
                "visibility" "public"."announcements_visibility_enum" NOT NULL,
                "status" "public"."announcements_status_enum" NOT NULL DEFAULT 'PUBLISHED',
                "published_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_b3ad760876ff2e19d58e05dc8b0" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_announcements_community_status_published" ON "announcements" ("community_id", "status", "published_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "email_verification_tokens" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "token_hash" text NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "used_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_417a095bbed21c2369a6a01ab9a" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_email_verification_tokens_user" ON "email_verification_tokens" ("user_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_email_verification_tokens_token_hash" ON "email_verification_tokens" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE TABLE "password_reset_tokens" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "token_hash" text NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "used_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_d16bebd73e844c48bca50ff8d3d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_password_reset_tokens_user" ON "password_reset_tokens" ("user_id")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_password_reset_tokens_token_hash" ON "password_reset_tokens" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."events_location_type_enum" AS ENUM('IN_PERSON', 'ONLINE')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."events_registration_rule_enum" AS ENUM('OPEN', 'MEMBERS_ONLY')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."events_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'CANCELLED')
        `);
    await queryRunner.query(`
            CREATE TABLE "events" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "community_id" uuid NOT NULL,
                "slug" text NOT NULL,
                "title" text NOT NULL,
                "description" text NOT NULL,
                "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "location_type" "public"."events_location_type_enum" NOT NULL,
                "location_text" text,
                "online_url" text,
                "capacity" integer,
                "registration_rule" "public"."events_registration_rule_enum" NOT NULL DEFAULT 'OPEN',
                "registration_deadline" TIMESTAMP WITH TIME ZONE,
                "status" "public"."events_status_enum" NOT NULL DEFAULT 'DRAFT',
                "cancelled_at" TIMESTAMP WITH TIME ZONE,
                "cancel_reason" text,
                "search_text" text NOT NULL,
                CONSTRAINT "CHK_events_deadline_not_after_start" CHECK (
                    "registration_deadline" IS NULL
                    OR "registration_deadline" <= "starts_at"
                ),
                CONSTRAINT "CHK_events_capacity_positive" CHECK (
                    "capacity" IS NULL
                    OR "capacity" > 0
                ),
                CONSTRAINT "CHK_events_ends_after_starts" CHECK ("ends_at" > "starts_at"),
                CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_events_status_starts_at" ON "events" ("status", "starts_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_events_community_starts_at" ON "events" ("community_id", "starts_at")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_events_slug" ON "events" ("slug")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."memberships_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'LEFT')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."memberships_role_enum" AS ENUM('MEMBER', 'ADMIN')
        `);
    await queryRunner.query(`
            CREATE TABLE "memberships" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "community_id" uuid NOT NULL,
                "user_id" uuid NOT NULL,
                "status" "public"."memberships_status_enum" NOT NULL DEFAULT 'PENDING',
                "role" "public"."memberships_role_enum" NOT NULL DEFAULT 'MEMBER',
                "application_note" text,
                "decided_at" TIMESTAMP WITH TIME ZONE,
                "decided_by" uuid,
                CONSTRAINT "CHK_memberships_admin_is_approved" CHECK (
                    "role" = 'MEMBER'
                    OR "status" = 'APPROVED'
                ),
                CONSTRAINT "PK_25d28bd932097a9e90495ede7b4" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_memberships_user" ON "memberships" ("user_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_memberships_community_status" ON "memberships" ("community_id", "status")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_memberships_active_per_user" ON "memberships" ("community_id", "user_id")
            WHERE "status" IN ('PENDING', 'APPROVED')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."notifications_type_enum" AS ENUM(
                'MEMBERSHIP_APPROVED',
                'MEMBERSHIP_REJECTED',
                'EVENT_CANCELLED',
                'EVENT_UPDATED'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."notifications_email_status_enum" AS ENUM('PENDING', 'SENT', 'FAILED', 'SKIPPED')
        `);
    await queryRunner.query(`
            CREATE TABLE "notifications" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid NOT NULL,
                "type" "public"."notifications_type_enum" NOT NULL,
                "community_id" uuid NOT NULL,
                "event_id" uuid,
                "read_at" TIMESTAMP WITH TIME ZONE,
                "email_status" "public"."notifications_email_status_enum" NOT NULL DEFAULT 'PENDING',
                "email_attempts" integer NOT NULL DEFAULT '0',
                CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_notifications_email_pending" ON "notifications" ("created_at")
            WHERE "email_status" = 'PENDING'
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_notifications_user_created_at" ON "notifications" ("user_id", "created_at")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."event_registrations_status_enum" AS ENUM('REGISTERED', 'CANCELLED')
        `);
    await queryRunner.query(`
            CREATE TABLE "event_registrations" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "event_id" uuid NOT NULL,
                "user_id" uuid NOT NULL,
                "status" "public"."event_registrations_status_enum" NOT NULL DEFAULT 'REGISTERED',
                "cancelled_at" TIMESTAMP WITH TIME ZONE,
                "attended" boolean,
                "attendance_marked_by" uuid,
                "attendance_marked_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_953d3b862c2487289a92b2356e9" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_event_registrations_user" ON "event_registrations" ("user_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_event_registrations_event_status" ON "event_registrations" ("event_id", "status")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_event_registrations_active_per_user" ON "event_registrations" ("event_id", "user_id")
            WHERE "status" = 'REGISTERED'
        `);
    await queryRunner.query(`
            ALTER TABLE "announcements"
            ADD CONSTRAINT "FK_e521e701e5a844ea6585b9f9e4b" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "announcements"
            ADD CONSTRAINT "FK_0a13cf0aa1f1a2666699ff473f0" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "email_verification_tokens"
            ADD CONSTRAINT "FK_fdcb77f72f529bf65c95d72a147" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "password_reset_tokens"
            ADD CONSTRAINT "FK_52ac39dd8a28730c63aeb428c9c" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD CONSTRAINT "FK_efb5bffc011730644446a7760cf" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships"
            ADD CONSTRAINT "FK_5c1ee6007d9085076697a48dea0" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships"
            ADD CONSTRAINT "FK_7c1e2fdfed4f6838e0c05ae5051" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships"
            ADD CONSTRAINT "FK_adc9f505b52e81bd49ae083fb26" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_9a8a82462cab47c73d25f49261f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_6b7088e778848840b7c6d0e5683" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_6e28bd266f2b68f73f1a5d7a462" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_registrations"
            ADD CONSTRAINT "FK_28b0a253c87a80a4b013c437f7d" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_registrations"
            ADD CONSTRAINT "FK_e42ba7c85b05c49c8de4f360543" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_registrations"
            ADD CONSTRAINT "FK_e789109179d536102e917955d3e" FOREIGN KEY ("attendance_marked_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "event_registrations" DROP CONSTRAINT "FK_e789109179d536102e917955d3e"
        `);
    await queryRunner.query(`
            ALTER TABLE "event_registrations" DROP CONSTRAINT "FK_e42ba7c85b05c49c8de4f360543"
        `);
    await queryRunner.query(`
            ALTER TABLE "event_registrations" DROP CONSTRAINT "FK_28b0a253c87a80a4b013c437f7d"
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_6e28bd266f2b68f73f1a5d7a462"
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_6b7088e778848840b7c6d0e5683"
        `);
    await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_9a8a82462cab47c73d25f49261f"
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships" DROP CONSTRAINT "FK_adc9f505b52e81bd49ae083fb26"
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships" DROP CONSTRAINT "FK_7c1e2fdfed4f6838e0c05ae5051"
        `);
    await queryRunner.query(`
            ALTER TABLE "memberships" DROP CONSTRAINT "FK_5c1ee6007d9085076697a48dea0"
        `);
    await queryRunner.query(`
            ALTER TABLE "events" DROP CONSTRAINT "FK_efb5bffc011730644446a7760cf"
        `);
    await queryRunner.query(`
            ALTER TABLE "password_reset_tokens" DROP CONSTRAINT "FK_52ac39dd8a28730c63aeb428c9c"
        `);
    await queryRunner.query(`
            ALTER TABLE "email_verification_tokens" DROP CONSTRAINT "FK_fdcb77f72f529bf65c95d72a147"
        `);
    await queryRunner.query(`
            ALTER TABLE "announcements" DROP CONSTRAINT "FK_0a13cf0aa1f1a2666699ff473f0"
        `);
    await queryRunner.query(`
            ALTER TABLE "announcements" DROP CONSTRAINT "FK_e521e701e5a844ea6585b9f9e4b"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_event_registrations_active_per_user"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_event_registrations_event_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_event_registrations_user"
        `);
    await queryRunner.query(`
            DROP TABLE "event_registrations"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."event_registrations_status_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_notifications_user_created_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_notifications_email_pending"
        `);
    await queryRunner.query(`
            DROP TABLE "notifications"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."notifications_email_status_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."notifications_type_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_memberships_active_per_user"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_memberships_community_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_memberships_user"
        `);
    await queryRunner.query(`
            DROP TABLE "memberships"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."memberships_role_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."memberships_status_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_events_slug"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_events_community_starts_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_events_status_starts_at"
        `);
    await queryRunner.query(`
            DROP TABLE "events"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."events_status_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."events_registration_rule_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."events_location_type_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_password_reset_tokens_token_hash"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_password_reset_tokens_user"
        `);
    await queryRunner.query(`
            DROP TABLE "password_reset_tokens"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_email_verification_tokens_token_hash"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_email_verification_tokens_user"
        `);
    await queryRunner.query(`
            DROP TABLE "email_verification_tokens"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_announcements_community_status_published"
        `);
    await queryRunner.query(`
            DROP TABLE "announcements"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."announcements_status_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."announcements_visibility_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_users_email"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."UQ_communities_slug"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_communities_active_category"
        `);
    await queryRunner.query(`
            DROP TABLE "communities"
        `);
  }
}
