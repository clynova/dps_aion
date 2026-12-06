ALTER TABLE "apodos" ALTER COLUMN "apodo" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "apodos" ADD COLUMN "descripcion" text;