PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_rcon_attempts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "application_id" TEXT NOT NULL,
    "admin_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "response" TEXT,
    "error_message" TEXT,
    "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" DATETIME,
    CONSTRAINT "rcon_attempts_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "rcon_attempts_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_rcon_attempts" (
    "id",
    "application_id",
    "admin_id",
    "status",
    "response",
    "error_message",
    "started_at",
    "finished_at"
)
SELECT
    "id",
    "application_id",
    "admin_id",
    "status",
    "response",
    "error_message",
    "started_at",
    "finished_at"
FROM "rcon_attempts";

DROP TABLE "rcon_attempts";
ALTER TABLE "new_rcon_attempts" RENAME TO "rcon_attempts";

CREATE INDEX "rcon_attempts_application_id_started_at_idx" ON "rcon_attempts"("application_id", "started_at");
CREATE INDEX "rcon_attempts_status_started_at_idx" ON "rcon_attempts"("status", "started_at");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
