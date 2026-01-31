-- Attendance System Migration
-- Adds tables for attendance tracking with selfie verification

-- ============================================
-- 1. ATTENDANCE SETTINGS
-- ============================================
CREATE TABLE IF NOT EXISTS attendance_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clock_in_time TIME NOT NULL DEFAULT '09:00:00',
    clock_out_time TIME NOT NULL DEFAULT '18:00:00',
    grace_period_minutes INT DEFAULT 0,
    require_selfie BOOLEAN DEFAULT true,
    allow_gallery_upload BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default settings
INSERT INTO attendance_settings (clock_in_time, clock_out_time, grace_period_minutes, require_selfie, allow_gallery_upload)
VALUES ('09:00:00', '18:00:00', 0, true, true)
ON CONFLICT DO NOTHING;

-- ============================================
-- 2. ATTENDANCE RECORDS
-- ============================================
CREATE TABLE IF NOT EXISTS attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    
    -- Clock In
    clock_in_time TIMESTAMP WITH TIME ZONE,
    clock_in_photo_url TEXT,
    clock_in_location JSONB,
    is_late BOOLEAN DEFAULT false,
    late_minutes INT DEFAULT 0,
    
    -- Clock Out
    clock_out_time TIMESTAMP WITH TIME ZONE,
    clock_out_photo_url TEXT,
    clock_out_location JSONB,
    is_early_leave BOOLEAN DEFAULT false,
    early_leave_minutes INT DEFAULT 0,
    
    -- Work Duration
    total_work_minutes INT,
    
    -- Verification
    is_suspicious BOOLEAN DEFAULT false,
    suspicious_reason TEXT,
    flagged_by UUID REFERENCES profiles(id),
    flagged_at TIMESTAMP WITH TIME ZONE,
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_records_user ON attendance_records(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_date ON attendance_records(attendance_date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_suspicious ON attendance_records(is_suspicious) WHERE is_suspicious = true;
CREATE INDEX IF NOT EXISTS idx_attendance_records_late ON attendance_records(is_late) WHERE is_late = true;

-- ============================================
-- 3. RLS POLICIES
-- ============================================
ALTER TABLE attendance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;

-- Anyone can read attendance settings
CREATE POLICY "Anyone can read attendance_settings" ON attendance_settings 
    FOR SELECT TO authenticated USING (true);

-- Only admins/managers can modify attendance settings
CREATE POLICY "Admins can do all on attendance_settings" ON attendance_settings 
    FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));

-- Users can read their own attendance records
CREATE POLICY "Users can read own attendance_records" ON attendance_records 
    FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Users can insert their own attendance records
CREATE POLICY "Users can insert own attendance_records" ON attendance_records 
    FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Users can update their own attendance records (for clock out)
CREATE POLICY "Users can update own attendance_records" ON attendance_records 
    FOR UPDATE TO authenticated USING (user_id = auth.uid());

-- Admins/managers can do all on attendance records
CREATE POLICY "Admins can do all on attendance_records" ON attendance_records 
    FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));

-- ============================================
-- 4. FUNCTION TO CALCULATE LATE STATUS
-- ============================================
CREATE OR REPLACE FUNCTION calculate_late_status()
RETURNS TRIGGER AS $$
DECLARE
    settings_record RECORD;
    clock_in_threshold TIME;
    actual_clock_in_time TIME;
    scheduled_minutes INT;
    actual_minutes INT;
BEGIN
    -- Get attendance settings
    SELECT * INTO settings_record FROM attendance_settings LIMIT 1;
    
    IF settings_record IS NULL THEN
        RETURN NEW;
    END IF;
    
    -- Calculate threshold with grace period
    clock_in_threshold := settings_record.clock_in_time + (settings_record.grace_period_minutes || ' minutes')::INTERVAL;
    
    -- Get the time portion of clock_in_time (in local timezone)
    IF NEW.clock_in_time IS NOT NULL THEN
        -- Extract time in the server's timezone
        actual_clock_in_time := (NEW.clock_in_time AT TIME ZONE 'Asia/Kuala_Lumpur')::TIME;
        
        -- Convert times to minutes since midnight for accurate calculation
        scheduled_minutes := EXTRACT(HOUR FROM settings_record.clock_in_time) * 60 + EXTRACT(MINUTE FROM settings_record.clock_in_time);
        actual_minutes := EXTRACT(HOUR FROM actual_clock_in_time) * 60 + EXTRACT(MINUTE FROM actual_clock_in_time);
        
        -- Check if late (compare with threshold that includes grace period)
        IF actual_clock_in_time > clock_in_threshold THEN
            NEW.is_late := true;
            NEW.late_minutes := actual_minutes - scheduled_minutes;
        ELSE
            NEW.is_late := false;
            NEW.late_minutes := 0;
        END IF;
    END IF;
    
    -- Calculate total work minutes if both clock in and out exist
    IF NEW.clock_in_time IS NOT NULL AND NEW.clock_out_time IS NOT NULL THEN
        NEW.total_work_minutes := EXTRACT(EPOCH FROM (NEW.clock_out_time - NEW.clock_in_time)) / 60;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for late calculation
DROP TRIGGER IF EXISTS trigger_calculate_late_status ON attendance_records;
CREATE TRIGGER trigger_calculate_late_status
    BEFORE INSERT OR UPDATE ON attendance_records
    FOR EACH ROW
    EXECUTE FUNCTION calculate_late_status();

-- ============================================
-- 5. STORAGE BUCKET FOR ATTENDANCE PHOTOS
-- ============================================
-- Note: Run this in Supabase dashboard or via API
-- INSERT INTO storage.buckets (id, name, public) VALUES ('attendance-photos', 'attendance-photos', false);
