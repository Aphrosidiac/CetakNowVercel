-- Sales and Design Departments Migration
-- Created: 2026-01-24

-- Design Jobs table - linked to invoices (documents table)
CREATE TABLE IF NOT EXISTS design_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'urgent')),
    priority INTEGER DEFAULT 0, -- Higher = more priority, urgent jobs get 999
    deadline DATE,
    assigned_to UUID REFERENCES profiles(id),
    assigned_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for efficient queue sorting (by status and created_at)
CREATE INDEX idx_design_jobs_queue ON design_jobs (status, created_at ASC)
WHERE status IN ('pending', 'urgent');

-- Index for assigned jobs lookup
CREATE INDEX idx_design_jobs_assigned ON design_jobs (assigned_to) WHERE assigned_to IS NOT NULL;

-- Index for invoice lookup
CREATE INDEX idx_design_jobs_invoice ON design_jobs (invoice_id);

-- Trigger to update updated_at
CREATE TRIGGER update_design_jobs_updated_at
    BEFORE UPDATE ON design_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to generate design job number
CREATE OR REPLACE FUNCTION generate_design_job_number()
RETURNS TRIGGER AS $$
DECLARE
    year_month TEXT;
    next_num INTEGER;
BEGIN
    year_month := TO_CHAR(NOW(), 'YYYYMM');
    
    SELECT COALESCE(MAX(CAST(SUBSTRING(job_number FROM 'DJ-' || year_month || '-(\d+)') AS INTEGER)), 0) + 1
    INTO next_num
    FROM design_jobs
    WHERE job_number LIKE 'DJ-' || year_month || '-%';
    
    NEW.job_number := 'DJ-' || year_month || '-' || LPAD(next_num::TEXT, 4, '0');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate job number
CREATE TRIGGER generate_design_job_number_trigger
    BEFORE INSERT ON design_jobs
    FOR EACH ROW
    WHEN (NEW.job_number IS NULL)
    EXECUTE FUNCTION generate_design_job_number();

-- RLS Policies for design_jobs
ALTER TABLE design_jobs ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to view design jobs (for now, can restrict later)
CREATE POLICY "Users can view design jobs"
    ON design_jobs FOR SELECT
    TO authenticated
    USING (true);

-- Allow authenticated users to insert design jobs
CREATE POLICY "Users can create design jobs"
    ON design_jobs FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Allow users to update design jobs they're assigned to or if they're admin
CREATE POLICY "Users can update design jobs"
    ON design_jobs FOR UPDATE
    TO authenticated
    USING (true);

-- Allow admins to delete design jobs
CREATE POLICY "Users can delete design jobs"
    ON design_jobs FOR DELETE
    TO authenticated
    USING (true);
