CREATE TYPE "RoundStatus" AS ENUM ('active', 'finished', 'abandoned');

CREATE TABLE "Level" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL
);

CREATE TABLE "Target" (
    "id" TEXT PRIMARY KEY,
    "name" TEXT NOT NULL,
    "levelId" TEXT NOT NULL REFERENCES "Level" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "minX" DOUBLE PRECISION NOT NULL,
    "maxX" DOUBLE PRECISION NOT NULL,
    "minY" DOUBLE PRECISION NOT NULL,
    "maxY" DOUBLE PRECISION NOT NULL,
    "anchorX" DOUBLE PRECISION NOT NULL,
    "anchorY" DOUBLE PRECISION NOT NULL
);

CREATE TABLE "Round" (
    "id" TEXT PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL REFERENCES "Level" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "status" "RoundStatus" NOT NULL DEFAULT 'active'
);

CREATE UNIQUE INDEX "Round_active_owner_level" ON "Round" ("ownerId", "levelId") WHERE "status" = 'active';

CREATE TABLE "Find" (
    "roundId" TEXT NOT NULL REFERENCES "Round" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "targetId" TEXT NOT NULL REFERENCES "Target" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    PRIMARY KEY ("roundId", "targetId")
);

CREATE TABLE "Score" (
    "roundId" TEXT PRIMARY KEY REFERENCES "Round" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "name" TEXT NOT NULL
);
