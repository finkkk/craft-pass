CREATE TABLE "rcon_shortcuts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "command" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "rcon_shortcuts" ("id", "label", "command")
VALUES ('online-players', '在线玩家', 'list'),
       ('neoforge-tps', 'NeoForge TPS', 'neoforge tps');

CREATE TABLE "rcon_schedules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "command" TEXT NOT NULL,
    "daily" BOOLEAN NOT NULL,
    "next_run_at" DATETIME,
    "last_run_at" DATETIME,
    "last_status" TEXT,
    "last_message" TEXT
);

CREATE INDEX "rcon_schedules_next_run_at_idx" ON "rcon_schedules"("next_run_at");
