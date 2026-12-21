-- Add bounded binary storage for private KIN user documents.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_data BYTEA;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size INTEGER NOT NULL DEFAULT 0;
