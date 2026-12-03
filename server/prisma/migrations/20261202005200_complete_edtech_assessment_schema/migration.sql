-- CreateEnum
CREATE TYPE "CouponType" AS ENUM ('PERCENTAGE', 'FLAT');

-- DropIndex
DROP INDEX IF EXISTS "Entitlement_userId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Entitlement_userId_subjectId_chapterId_key";

-- DropIndex
DROP INDEX IF EXISTS "Subject_name_key";

-- AlterTable
ALTER TABLE "Chapter" ADD COLUMN "isFreeSample" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "orderIndex" INTEGER NOT NULL DEFAULT 0;

-- AlterTable (preserve existing discountPercent values safely)
ALTER TABLE "Coupon" ADD COLUMN "discountType" "CouponType" NOT NULL DEFAULT 'PERCENTAGE',
ADD COLUMN "discountValue" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "minOrderAmount" DECIMAL(10,2);

UPDATE "Coupon" SET "discountValue" = COALESCE("discountPercent", 0);

ALTER TABLE "Coupon" DROP COLUMN "discountPercent";

-- AlterTable
ALTER TABLE "Entitlement" ADD COLUMN "classId" INTEGER,
ADD COLUMN "grantReason" TEXT,
ADD COLUMN "revokeReason" TEXT,
ADD COLUMN "source" TEXT NOT NULL DEFAULT 'PURCHASE';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "invoiceNumber" TEXT,
ADD COLUMN "upgradeCredit" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Pass" ADD COLUMN "classId" INTEGER;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "failureReason" TEXT;

-- AlterTable
ALTER TABLE "StudyMaterial" ADD COLUMN "fileName" TEXT,
ADD COLUMN "filePath" TEXT;

-- AlterTable
ALTER TABLE "Subject" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Science',
ADD COLUMN "classId" INTEGER,
ADD COLUMN "imageUrl" TEXT;

-- AlterTable
ALTER TABLE "WebhookEvent" ADD COLUMN "payload" JSONB;

-- CreateTable
CREATE TABLE "Board" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Board_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassLevel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "boardId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" INTEGER,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyProgress" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "materialId" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Board_name_key" ON "Board"("name");

-- CreateIndex
CREATE INDEX "ClassLevel_boardId_idx" ON "ClassLevel"("boardId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassLevel_boardId_name_key" ON "ClassLevel"("boardId", "name");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "StudyProgress_userId_idx" ON "StudyProgress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StudyProgress_userId_materialId_key" ON "StudyProgress"("userId", "materialId");

-- CreateIndex
CREATE INDEX "Entitlement_userId_isActive_endDate_idx" ON "Entitlement"("userId", "isActive", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "Entitlement_userId_classId_subjectId_chapterId_key" ON "Entitlement"("userId", "classId", "subjectId", "chapterId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_invoiceNumber_key" ON "Order"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "Pass_classId_idx" ON "Pass"("classId");

-- CreateIndex
CREATE INDEX "Subject_classId_idx" ON "Subject"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "Subject_classId_name_key" ON "Subject"("classId", "name");

-- AddForeignKey
ALTER TABLE "ClassLevel" ADD CONSTRAINT "ClassLevel_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassLevel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pass" ADD CONSTRAINT "Pass_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entitlement" ADD CONSTRAINT "Entitlement_classId_fkey" FOREIGN KEY ("classId") REFERENCES "ClassLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyProgress" ADD CONSTRAINT "StudyProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyProgress" ADD CONSTRAINT "StudyProgress_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "StudyMaterial"("id") ON DELETE CASCADE ON UPDATE CASCADE;
