ALTER TABLE "Project"
ADD COLUMN "lastUseDate" TIMESTAMP(3);

CREATE INDEX "Project_lastUseDate_idx"
ON "Project"("lastUseDate");
