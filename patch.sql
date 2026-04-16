ALTER TABLE teams ADD COLUMN IF NOT EXISTS google_sheets jsonb DEFAULT '[]'::jsonb;
