-- Add daily tracking fields to machines table
ALTER TABLE machines 
ADD COLUMN IF NOT EXISTS daily_start_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS daily_start_by UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS daily_close_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS daily_close_by UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS last_status_change_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS last_status_change_by UUID REFERENCES profiles(id);

-- Add index for quick lookups
CREATE INDEX IF NOT EXISTS idx_machines_daily_start ON machines(daily_start_at);
