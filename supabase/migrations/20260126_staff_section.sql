-- Staff Section Migration
-- Adds tables for Staff ID, Leave, OT, Benefits, Calendar features

-- ============================================
-- 1. STAFF CODE - Add to profiles
-- ============================================
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS staff_code VARCHAR(20) UNIQUE;

-- Add code_prefix to departments for staff code generation
ALTER TABLE departments ADD COLUMN IF NOT EXISTS code_prefix VARCHAR(10);

-- Update existing departments with prefixes (adjust as needed)
UPDATE departments SET code_prefix = 'PROD' WHERE LOWER(name) LIKE '%production%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = 'SALES' WHERE LOWER(name) LIKE '%sales%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = 'DESIGN' WHERE LOWER(name) LIKE '%design%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = 'FIN' WHERE LOWER(name) LIKE '%finance%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = 'ADMIN' WHERE LOWER(name) LIKE '%admin%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = 'POS' WHERE LOWER(name) LIKE '%pos%' AND code_prefix IS NULL;
UPDATE departments SET code_prefix = UPPER(SUBSTRING(name, 1, 4)) WHERE code_prefix IS NULL;

-- ============================================
-- 2. LEAVE MANAGEMENT
-- ============================================

-- Leave Types
CREATE TABLE IF NOT EXISTS leave_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    default_days INT DEFAULT 0,
    is_paid BOOLEAN DEFAULT true,
    requires_attachment BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default leave types
INSERT INTO leave_types (name, description, default_days, is_paid, requires_attachment) VALUES
    ('Annual Leave', 'Yearly entitled leave', 14, true, false),
    ('Medical Leave', 'Sick leave with MC', 14, true, true),
    ('Emergency Leave', 'Urgent personal matters', 3, true, false),
    ('Unpaid Leave', 'Leave without pay', 0, false, false)
ON CONFLICT DO NOTHING;

-- Leave Balances per user per year
CREATE TABLE IF NOT EXISTS leave_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    leave_type_id UUID NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
    year INT NOT NULL,
    entitled_days DECIMAL(5,1) DEFAULT 0,
    used_days DECIMAL(5,1) DEFAULT 0,
    carried_forward DECIMAL(5,1) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, leave_type_id, year)
);

-- Leave Requests
CREATE TABLE IF NOT EXISTS leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number VARCHAR(20) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    leave_type_id UUID NOT NULL REFERENCES leave_types(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days DECIMAL(4,1) NOT NULL,
    reason TEXT,
    attachment_url TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    approved_by UUID REFERENCES profiles(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_user ON leave_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON leave_requests(start_date, end_date);

-- ============================================
-- 3. OVERTIME (OT) MANAGEMENT
-- ============================================

-- OT Settings (for admin configuration)
CREATE TABLE IF NOT EXISTS ot_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hourly_rate DECIMAL(10,2) DEFAULT 10.00,
    weekday_multiplier DECIMAL(3,2) DEFAULT 1.5,
    weekend_multiplier DECIMAL(3,2) DEFAULT 2.0,
    holiday_multiplier DECIMAL(3,2) DEFAULT 2.0,
    max_hours_per_day DECIMAL(4,2) DEFAULT 4.0,
    requires_approval BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default OT settings
INSERT INTO ot_settings (hourly_rate, weekday_multiplier, weekend_multiplier, holiday_multiplier)
VALUES (10.00, 1.5, 2.0, 2.0)
ON CONFLICT DO NOTHING;

-- OT Requests
CREATE TABLE IF NOT EXISTS ot_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number VARCHAR(20) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    ot_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    total_hours DECIMAL(4,2) NOT NULL,
    reason TEXT,
    day_type VARCHAR(20) DEFAULT 'weekday' CHECK (day_type IN ('weekday', 'weekend', 'holiday')),
    hourly_rate DECIMAL(10,2) NOT NULL,
    multiplier DECIMAL(3,2) DEFAULT 1.0,
    total_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed', 'paid')),
    approved_by UUID REFERENCES profiles(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    is_paid BOOLEAN DEFAULT false,
    paid_at TIMESTAMP WITH TIME ZONE,
    paid_in_payroll_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ot_requests_user ON ot_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_ot_requests_status ON ot_requests(status);
CREATE INDEX IF NOT EXISTS idx_ot_requests_date ON ot_requests(ot_date);

-- ============================================
-- 4. BENEFIT CLAIMS
-- ============================================

-- Benefit Types
CREATE TABLE IF NOT EXISTS benefit_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    annual_limit DECIMAL(10,2) DEFAULT 0,
    requires_receipt BOOLEAN DEFAULT true,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default benefit types
INSERT INTO benefit_types (name, description, annual_limit, requires_receipt) VALUES
    ('Medical', 'Medical expenses and treatments', 500.00, true),
    ('Dental', 'Dental treatments and checkups', 200.00, true),
    ('Optical', 'Eye care and glasses', 200.00, true)
ON CONFLICT DO NOTHING;

-- Benefit Balances per user per year
CREATE TABLE IF NOT EXISTS benefit_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    benefit_type_id UUID NOT NULL REFERENCES benefit_types(id) ON DELETE CASCADE,
    year INT NOT NULL,
    limit_amount DECIMAL(10,2) DEFAULT 0,
    used_amount DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, benefit_type_id, year)
);

-- Benefit Claims
CREATE TABLE IF NOT EXISTS benefit_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    claim_number VARCHAR(20) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    benefit_type_id UUID NOT NULL REFERENCES benefit_types(id),
    amount DECIMAL(10,2) NOT NULL,
    description TEXT,
    receipt_url TEXT,
    claim_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
    approved_by UUID REFERENCES profiles(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    paid_at TIMESTAMP WITH TIME ZONE,
    payment_method VARCHAR(50),
    bank_account_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_benefit_claims_user ON benefit_claims(user_id);
CREATE INDEX IF NOT EXISTS idx_benefit_claims_status ON benefit_claims(status);

-- ============================================
-- 5. COMPANY CALENDAR (TAKWIM)
-- ============================================

CREATE TABLE IF NOT EXISTS company_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_type VARCHAR(50) DEFAULT 'other' CHECK (event_type IN ('holiday', 'meeting', 'training', 'birthday', 'anniversary', 'company', 'other')),
    start_date DATE NOT NULL,
    end_date DATE,
    start_time TIME,
    end_time TIME,
    is_all_day BOOLEAN DEFAULT true,
    is_recurring BOOLEAN DEFAULT false,
    recurrence_rule TEXT,
    department_id UUID REFERENCES departments(id),
    created_by UUID REFERENCES profiles(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_company_events_dates ON company_events(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_company_events_type ON company_events(event_type);

-- Insert some default Malaysian public holidays for 2026
INSERT INTO company_events (title, event_type, start_date, is_all_day) VALUES
    ('New Year''s Day', 'holiday', '2026-01-01', true),
    ('Thaipusam', 'holiday', '2026-02-11', true),
    ('Federal Territory Day', 'holiday', '2026-02-01', true),
    ('Hari Raya Aidilfitri', 'holiday', '2026-03-31', true),
    ('Hari Raya Aidilfitri (Day 2)', 'holiday', '2026-04-01', true),
    ('Labour Day', 'holiday', '2026-05-01', true),
    ('Wesak Day', 'holiday', '2026-05-12', true),
    ('Yang di-Pertuan Agong Birthday', 'holiday', '2026-06-01', true),
    ('Hari Raya Haji', 'holiday', '2026-06-07', true),
    ('Awal Muharram', 'holiday', '2026-06-27', true),
    ('Merdeka Day', 'holiday', '2026-08-31', true),
    ('Malaysia Day', 'holiday', '2026-09-16', true),
    ('Maulidur Rasul', 'holiday', '2026-09-05', true),
    ('Deepavali', 'holiday', '2026-11-01', true),
    ('Christmas Day', 'holiday', '2026-12-25', true)
ON CONFLICT DO NOTHING;

-- ============================================
-- 6. JOB DESCRIPTIONS
-- ============================================

CREATE TABLE IF NOT EXISTS job_descriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    position_id UUID REFERENCES positions(id) ON DELETE CASCADE,
    title VARCHAR(255),
    summary TEXT,
    responsibilities TEXT[], 
    requirements TEXT[],
    skills TEXT[],
    reporting_to_position_id UUID REFERENCES positions(id),
    version INT DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_job_descriptions_position ON job_descriptions(position_id);

-- ============================================
-- 7. STAFF DOCUMENTS & GUIDELINES
-- ============================================

CREATE TABLE IF NOT EXISTS staff_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(50) DEFAULT 'other' CHECK (category IN ('guideline', 'workbook', 'policy', 'form', 'training', 'other')),
    file_url TEXT NOT NULL,
    file_name VARCHAR(255),
    file_type VARCHAR(50),
    file_size INT,
    department_id UUID REFERENCES departments(id),
    position_id UUID REFERENCES positions(id),
    is_mandatory BOOLEAN DEFAULT false,
    acknowledgment_required BOOLEAN DEFAULT false,
    created_by UUID REFERENCES profiles(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_acknowledgments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES staff_documents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    acknowledged_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(document_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_documents_category ON staff_documents(category);
CREATE INDEX IF NOT EXISTS idx_staff_documents_department ON staff_documents(department_id);

-- ============================================
-- 8. KPI SYSTEM
-- ============================================

CREATE TABLE IF NOT EXISTS kpi_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    position_id UUID REFERENCES positions(id),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    metrics JSONB DEFAULT '[]',
    period_type VARCHAR(20) DEFAULT 'monthly' CHECK (period_type IN ('monthly', 'quarterly', 'yearly')),
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES profiles(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kpi_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    template_id UUID REFERENCES kpi_templates(id),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    scores JSONB DEFAULT '{}',
    total_score DECIMAL(5,2),
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewed', 'approved')),
    reviewed_by UUID REFERENCES profiles(id),
    review_comments TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kpi_records_user ON kpi_records(user_id);
CREATE INDEX IF NOT EXISTS idx_kpi_records_period ON kpi_records(period_start, period_end);

-- ============================================
-- RLS POLICIES
-- ============================================

-- Enable RLS on new tables
ALTER TABLE leave_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE ot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ot_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE benefit_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE benefit_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE benefit_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_descriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_acknowledgments ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_records ENABLE ROW LEVEL SECURITY;

-- Policies for authenticated users to read reference tables
CREATE POLICY "Anyone can read leave_types" ON leave_types FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read benefit_types" ON benefit_types FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read ot_settings" ON ot_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read company_events" ON company_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read job_descriptions" ON job_descriptions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read staff_documents" ON staff_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can read kpi_templates" ON kpi_templates FOR SELECT TO authenticated USING (true);

-- Users can read their own balances and requests
CREATE POLICY "Users can read own leave_balances" ON leave_balances FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own leave_requests" ON leave_requests FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own benefit_balances" ON benefit_balances FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own benefit_claims" ON benefit_claims FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own ot_requests" ON ot_requests FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own kpi_records" ON kpi_records FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can read own acknowledgments" ON document_acknowledgments FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Users can insert their own requests
CREATE POLICY "Users can insert own leave_requests" ON leave_requests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can insert own benefit_claims" ON benefit_claims FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can insert own ot_requests" ON ot_requests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can insert own kpi_records" ON kpi_records FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can insert own acknowledgments" ON document_acknowledgments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Admin/Manager policies (using role check from profiles)
CREATE POLICY "Admins can do all on leave_types" ON leave_types FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on leave_balances" ON leave_balances FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on leave_requests" ON leave_requests FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on ot_settings" ON ot_settings FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "Admins can do all on ot_requests" ON ot_requests FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on benefit_types" ON benefit_types FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on benefit_balances" ON benefit_balances FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on benefit_claims" ON benefit_claims FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on company_events" ON company_events FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on job_descriptions" ON job_descriptions FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on staff_documents" ON staff_documents FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on kpi_templates" ON kpi_templates FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
CREATE POLICY "Admins can do all on kpi_records" ON kpi_records FOR ALL TO authenticated 
    USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'manager')));
