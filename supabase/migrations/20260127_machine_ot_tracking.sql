-- Add OT/Emergency tracking to machines table
ALTER TABLE machines 
ADD COLUMN IF NOT EXISTS is_ot_mode BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ot_start_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS ot_start_by UUID REFERENCES profiles(id),
ADD COLUMN IF NOT EXISTS ot_close_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS ot_close_by UUID REFERENCES profiles(id);

-- Add indexes for OT tracking
CREATE INDEX IF NOT EXISTS idx_machines_ot_start ON machines(ot_start_at);
CREATE INDEX IF NOT EXISTS idx_machines_is_ot_mode ON machines(is_ot_mode);

COMMENT ON COLUMN machines.is_ot_mode IS 'Indicates if machine is currently in OT/Emergency mode';
COMMENT ON COLUMN machines.ot_start_at IS 'Timestamp when OT/Emergency shift started';
COMMENT ON COLUMN machines.ot_start_by IS 'User who started the OT/Emergency shift';
COMMENT ON COLUMN machines.ot_close_at IS 'Timestamp when OT/Emergency shift ended';
COMMENT ON COLUMN machines.ot_close_by IS 'User who closed the OT/Emergency shift';
