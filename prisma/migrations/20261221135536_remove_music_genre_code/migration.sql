/*
  Warnings:

  - You are about to drop the column `code` on the `MusicGenre` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[name]` on the table `Language` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "MusicGenre_code_key";

-- AlterTable
ALTER TABLE "MusicGenre" DROP COLUMN "code";

-- CreateIndex
CREATE UNIQUE INDEX "Language_name_key" ON "Language"("name");
