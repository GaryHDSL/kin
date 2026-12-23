-- Engineering job progress and reporting history. Safe additive migration.
BEGIN;
ALTER TABLE engineering_jobs ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE engineering_jobs ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE engineering_jobs ADD COLUMN IF NOT EXISTS completion_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE engineering_jobs ADD COLUMN IF NOT EXISTS progress_percent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE engineering_jobs ADD COLUMN IF NOT EXISTS last_update_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS engineering_job_updates (
 id TEXT PRIMARY KEY,
 job_id TEXT NOT NULL REFERENCES engineering_jobs(id) ON DELETE CASCADE,
 created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 update_type TEXT NOT NULL CHECK(update_type IN ('progress','started','completed')),
 status TEXT NOT NULL,
 progress_percent INTEGER NOT NULL DEFAULT 0 CHECK(progress_percent BETWEEN 0 AND 100),
 work_completed TEXT NOT NULL DEFAULT '',
 outstanding_tasks TEXT NOT NULL DEFAULT '',
 issues TEXT NOT NULL DEFAULT '',
 delay_reason TEXT NOT NULL DEFAULT '',
 next_action TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_engineering_job_updates_job ON engineering_job_updates(job_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_engineering_jobs_creator ON engineering_jobs(created_by,created_at DESC);
COMMIT;
