-- Finance Department Database Schema
-- This migration creates all tables needed for the Finance module

-- ============================================
-- BANK ACCOUNTS
-- ============================================
CREATE TABLE IF NOT EXISTS bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_type TEXT NOT NULL DEFAULT 'current',
  current_balance DECIMAL(15,2) DEFAULT 0,
  currency TEXT DEFAULT 'MYR',
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_bank_accounts_active ON bank_accounts(is_active);

-- ============================================
-- BANK STATEMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS bank_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id UUID NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
  statement_month INTEGER NOT NULL CHECK (statement_month >= 1 AND statement_month <= 12),
  statement_year INTEGER NOT NULL,
  opening_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  closing_balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_credits DECIMAL(15,2) DEFAULT 0,
  total_debits DECIMAL(15,2) DEFAULT 0,
  file_url TEXT,
  notes TEXT,
  uploaded_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(bank_account_id, statement_month, statement_year)
);

CREATE INDEX idx_bank_statements_account ON bank_statements(bank_account_id);
CREATE INDEX idx_bank_statements_period ON bank_statements(statement_year, statement_month);

-- ============================================
-- EXPENSE CATEGORIES
-- ============================================
CREATE TABLE IF NOT EXISTS expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default expense categories
INSERT INTO expense_categories (name, description) VALUES
  ('Office Supplies', 'Stationery, printing materials, etc.'),
  ('Utilities', 'Electricity, water, internet, phone'),
  ('Rent', 'Office/warehouse rent'),
  ('Equipment', 'Machinery, tools, equipment'),
  ('Maintenance', 'Repairs and maintenance'),
  ('Transportation', 'Fuel, vehicle maintenance, delivery'),
  ('Marketing', 'Advertising, promotions'),
  ('Professional Services', 'Legal, accounting, consulting'),
  ('Insurance', 'Business insurance'),
  ('Miscellaneous', 'Other expenses')
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- EXPENSES (Perbelanjaan)
-- ============================================
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_number TEXT NOT NULL UNIQUE,
  category_id UUID REFERENCES expense_categories(id),
  supplier_id UUID REFERENCES suppliers(id),
  description TEXT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  tax_amount DECIMAL(15,2) DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL,
  payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'bank_transfer', 'cheque', 'credit_card', 'e_wallet')),
  payment_date DATE,
  bank_account_id UUID REFERENCES bank_accounts(id),
  receipt_url TEXT,
  reference_number TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  notes TEXT,
  created_by UUID,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_expenses_category ON expenses(category_id);
CREATE INDEX idx_expenses_supplier ON expenses(supplier_id);
CREATE INDEX idx_expenses_status ON expenses(status);
CREATE INDEX idx_expenses_date ON expenses(payment_date);

-- ============================================
-- PAYROLL
-- ============================================
CREATE TABLE IF NOT EXISTS payroll (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  period_month INTEGER NOT NULL CHECK (period_month >= 1 AND period_month <= 12),
  period_year INTEGER NOT NULL,
  basic_salary DECIMAL(15,2) NOT NULL DEFAULT 0,
  allowances JSONB DEFAULT '[]',
  bonuses JSONB DEFAULT '[]',
  deductions JSONB DEFAULT '[]',
  total_allowances DECIMAL(15,2) DEFAULT 0,
  total_bonuses DECIMAL(15,2) DEFAULT 0,
  total_deductions DECIMAL(15,2) DEFAULT 0,
  gross_amount DECIMAL(15,2) DEFAULT 0,
  net_amount DECIMAL(15,2) DEFAULT 0,
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'processing', 'paid')),
  payment_date DATE,
  payment_method TEXT,
  bank_account_id UUID REFERENCES bank_accounts(id),
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, period_month, period_year)
);

CREATE INDEX idx_payroll_user ON payroll(user_id);
CREATE INDEX idx_payroll_period ON payroll(period_year, period_month);
CREATE INDEX idx_payroll_status ON payroll(payment_status);

-- ============================================
-- CASH BOOK (Money In/Out)
-- ============================================
CREATE TABLE IF NOT EXISTS cash_book (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_date DATE NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('income', 'expense')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  amount DECIMAL(15,2) NOT NULL,
  bank_account_id UUID REFERENCES bank_accounts(id),
  balance_after DECIMAL(15,2),
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cash_book_date ON cash_book(transaction_date);
CREATE INDEX idx_cash_book_type ON cash_book(entry_type);
CREATE INDEX idx_cash_book_category ON cash_book(category);
CREATE INDEX idx_cash_book_reference ON cash_book(reference_type, reference_id);
CREATE INDEX idx_cash_book_bank ON cash_book(bank_account_id);

-- ============================================
-- CREDIT NOTES / REFUNDS
-- ============================================
CREATE TABLE IF NOT EXISTS credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number TEXT NOT NULL UNIQUE,
  credit_type TEXT NOT NULL CHECK (credit_type IN ('customer', 'supplier')),
  customer_id UUID REFERENCES customers(id),
  supplier_id UUID REFERENCES suppliers(id),
  original_document_type TEXT,
  original_document_id UUID,
  amount DECIMAL(15,2) NOT NULL,
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'applied', 'cancelled')),
  applied_to_document_type TEXT,
  applied_to_document_id UUID,
  notes TEXT,
  created_by UUID,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_credit_notes_type ON credit_notes(credit_type);
CREATE INDEX idx_credit_notes_customer ON credit_notes(customer_id);
CREATE INDEX idx_credit_notes_supplier ON credit_notes(supplier_id);
CREATE INDEX idx_credit_notes_status ON credit_notes(status);

-- ============================================
-- STAFF CLAIMS
-- ============================================
CREATE TABLE IF NOT EXISTS claim_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  max_amount DECIMAL(15,2),
  requires_receipt BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default claim types
INSERT INTO claim_types (name, description, requires_receipt) VALUES
  ('Transportation', 'Fuel, parking, toll, public transport', true),
  ('Meals', 'Business meals and entertainment', true),
  ('Accommodation', 'Hotel and lodging', true),
  ('Medical', 'Medical expenses', true),
  ('Training', 'Courses, seminars, certifications', true),
  ('Equipment', 'Work-related equipment purchases', true),
  ('Communication', 'Phone, internet for work', true),
  ('Miscellaneous', 'Other approved expenses', true)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS staff_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL,
  claim_type_id UUID REFERENCES claim_types(id),
  description TEXT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  receipt_url TEXT,
  expense_date DATE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  rejection_reason TEXT,
  notes TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  payment_method TEXT,
  bank_account_id UUID REFERENCES bank_accounts(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_staff_claims_user ON staff_claims(user_id);
CREATE INDEX idx_staff_claims_type ON staff_claims(claim_type_id);
CREATE INDEX idx_staff_claims_status ON staff_claims(status);
CREATE INDEX idx_staff_claims_date ON staff_claims(expense_date);

-- ============================================
-- PAYMENT FOLLOW-UPS
-- ============================================
CREATE TABLE IF NOT EXISTS payment_followups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_type TEXT NOT NULL,
  reference_id UUID NOT NULL,
  reference_number TEXT,
  party_type TEXT NOT NULL CHECK (party_type IN ('customer', 'supplier')),
  party_id UUID,
  party_name TEXT,
  due_date DATE NOT NULL,
  amount_due DECIMAL(15,2) NOT NULL,
  amount_paid DECIMAL(15,2) DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reminded', 'overdue', 'paid', 'cancelled')),
  last_followup_date DATE,
  followup_count INTEGER DEFAULT 0,
  next_followup_date DATE,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_payment_followups_reference ON payment_followups(reference_type, reference_id);
CREATE INDEX idx_payment_followups_party ON payment_followups(party_type, party_id);
CREATE INDEX idx_payment_followups_status ON payment_followups(status);
CREATE INDEX idx_payment_followups_due ON payment_followups(due_date);

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_book ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE claim_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_followups ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================
CREATE POLICY "Auth users can access bank_accounts" ON bank_accounts FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access bank_statements" ON bank_statements FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access finance_purchase_orders" ON finance_purchase_orders FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access finance_purchase_order_items" ON finance_purchase_order_items FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access expense_categories" ON expense_categories FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access expenses" ON expenses FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access payroll" ON payroll FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access cash_book" ON cash_book FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access credit_notes" ON credit_notes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access claim_types" ON claim_types FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access staff_claims" ON staff_claims FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Auth users can access payment_followups" ON payment_followups FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ============================================
-- TRIGGERS FOR updated_at
-- ============================================
CREATE OR REPLACE FUNCTION update_finance_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bank_accounts_updated_at BEFORE UPDATE ON bank_accounts FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER bank_statements_updated_at BEFORE UPDATE ON bank_statements FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER payroll_updated_at BEFORE UPDATE ON payroll FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER credit_notes_updated_at BEFORE UPDATE ON credit_notes FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER staff_claims_updated_at BEFORE UPDATE ON staff_claims FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
CREATE TRIGGER payment_followups_updated_at BEFORE UPDATE ON payment_followups FOR EACH ROW EXECUTE FUNCTION update_finance_updated_at();
