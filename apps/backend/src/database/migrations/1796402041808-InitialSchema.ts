import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796402041808 implements MigrationInterface {
  name = 'InitialSchema1796402041808';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TYPE "public"."import_job_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'partially_completed')`,
    );
    await queryRunner.query(`CREATE TABLE "import_jobs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "file_name" character varying(255) NOT NULL, "storage_key" character varying(255) NOT NULL, "file_size" bigint NOT NULL, "status" "public"."import_job_status" NOT NULL DEFAULT 'pending', "total_rows" integer, "processed_rows" integer NOT NULL DEFAULT '0', "success_rows" integer NOT NULL DEFAULT '0', "error_rows" integer NOT NULL DEFAULT '0', "duplicate_rows" integer NOT NULL DEFAULT '0', "failure_reason" text, "uploaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "started_at" TIMESTAMP WITH TIME ZONE, "completed_at" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_9e6599245ec4950f40f13131e88" UNIQUE ("storage_key"), CONSTRAINT "chk_import_jobs_total_rows" CHECK (total_rows IS NULL OR total_rows >= processed_rows), CONSTRAINT "chk_import_jobs_row_counts" CHECK (processed_rows >= 0
   AND success_rows >= 0
   AND error_rows >= 0
   AND duplicate_rows >= 0
   AND processed_rows =
       success_rows + error_rows + duplicate_rows), CONSTRAINT "PK_4d206c602f173f98e4bb85819a3" PRIMARY KEY ("id"))`);
    await queryRunner.query(
      `CREATE INDEX "idx_import_jobs_uploaded_at" ON "import_jobs"  ("uploaded_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_import_jobs_status" ON "import_jobs"  ("status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "customers" ("id" BIGSERIAL NOT NULL, "import_job_id" uuid NOT NULL, "source_row_number" integer NOT NULL, "customer_id" character varying(100) NOT NULL, "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "national_id" character varying(11) NOT NULL, "email" character varying(254) NOT NULL, "phone" character varying(30) NOT NULL, "birth_date" date NOT NULL, "created_date" TIMESTAMP WITH TIME ZONE NOT NULL, "imported_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_customers_job_row" UNIQUE ("import_job_id", "source_row_number"), CONSTRAINT "uq_customers_national_id" UNIQUE ("national_id"), CONSTRAINT "uq_customers_customer_id" UNIQUE ("customer_id"), CONSTRAINT "chk_customers_source_row" CHECK (source_row_number >= 2), CONSTRAINT "chk_customers_national_id" CHECK (national_id ~ '^[1-9][0-9]{10}$'), CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."import_error_type" AS ENUM('validation', 'duplicate')`,
    );
    await queryRunner.query(
      `CREATE TABLE "import_errors" ("id" BIGSERIAL NOT NULL, "import_job_id" uuid NOT NULL, "row_number" integer NOT NULL, "error_type" "public"."import_error_type" NOT NULL, "error_reason" text NOT NULL, "raw_data" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_import_errors_job_row" UNIQUE ("import_job_id", "row_number"), CONSTRAINT "chk_import_errors_row_number" CHECK (row_number >= 2), CONSTRAINT "PK_c65e36717920cb27df5578dc5ee" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_import_errors_job_type" ON "import_errors"  ("import_job_id", "error_type") `,
    );
    await queryRunner.query(
      `ALTER TABLE "customers" ADD CONSTRAINT "FK_60bed015f0406a2cab26e5f223f" FOREIGN KEY ("import_job_id") REFERENCES "import_jobs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "import_errors" ADD CONSTRAINT "FK_b66b4539745a9470d96dec405fa" FOREIGN KEY ("import_job_id") REFERENCES "import_jobs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "import_errors" DROP CONSTRAINT "FK_b66b4539745a9470d96dec405fa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customers" DROP CONSTRAINT "FK_60bed015f0406a2cab26e5f223f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_import_errors_job_type"`);
    await queryRunner.query(`DROP TABLE "import_errors"`);
    await queryRunner.query(`DROP TYPE "public"."import_error_type"`);
    await queryRunner.query(`DROP TABLE "customers"`);
    await queryRunner.query(`DROP INDEX "public"."idx_import_jobs_status"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_import_jobs_uploaded_at"`,
    );
    await queryRunner.query(`DROP TABLE "import_jobs"`);
    await queryRunner.query(`DROP TYPE "public"."import_job_status"`);
  }
}
