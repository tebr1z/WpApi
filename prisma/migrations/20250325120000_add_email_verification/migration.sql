-- AlterTable
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "emailOtpHash" TEXT,
ADD COLUMN "emailOtpExpiresAt" TIMESTAMP(3);

-- Mövcud istifadəçilər: email təsdiqi tələb olunmasın (yalnız yeni qeydiyyatlar)
UPDATE "User" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;
