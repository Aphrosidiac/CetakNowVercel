-- POS System Tables
-- Run this in Supabase SQL Editor

-- POS Settings table (for configurable tax rates, etc.)
CREATE TABLE IF NOT EXISTS pos_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key TEXT UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default settings
INSERT INTO pos_settings (setting_key, setting_value, description) VALUES
    ('tax_rate', '6', 'Tax rate percentage (e.g., SST 6%)'),
    ('tax_name', 'SST', 'Tax name to display on receipts'),
    ('tax_enabled', 'true', 'Whether tax is enabled'),
    ('currency', 'MYR', 'Currency code'),
    ('currency_symbol', 'RM', 'Currency symbol'),
    ('receipt_header', 'CetakNow Printing Services', 'Receipt header text'),
    ('receipt_footer', 'Thank you for your business!', 'Receipt footer text'),
    ('receipt_address', '', 'Business address for receipts'),
    ('receipt_phone', '', 'Business phone for receipts')
ON CONFLICT (setting_key) DO NOTHING;

-- Sales Transactions table
CREATE TABLE IF NOT EXISTS sales_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_number TEXT UNIQUE NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount_type TEXT CHECK (discount_type IN ('percentage', 'fixed')) DEFAULT 'fixed',
    discount_value DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    amount_paid DECIMAL(12,2) DEFAULT 0,
    change_amount DECIMAL(12,2) DEFAULT 0,
    payment_method TEXT CHECK (payment_method IN ('cash', 'card', 'ewallet', 'bank_transfer', 'mixed')) DEFAULT 'cash',
    payment_status TEXT CHECK (payment_status IN ('paid', 'pending', 'partial', 'refunded', 'cancelled')) DEFAULT 'pending',
    transaction_status TEXT CHECK (transaction_status IN ('completed', 'held', 'cancelled', 'refunded')) DEFAULT 'completed',
    cashier_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    notes TEXT,
    refund_reason TEXT,
    refunded_at TIMESTAMPTZ,
    refunded_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    original_transaction_id UUID REFERENCES sales_transactions(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sales Transaction Items table
CREATE TABLE IF NOT EXISTS sales_transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES sales_transactions(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    product_sku TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL,
    discount_type TEXT CHECK (discount_type IN ('percentage', 'fixed')) DEFAULT 'fixed',
    discount_value DECIMAL(12,2) DEFAULT 0,
    discount_amount DECIMAL(12,2) DEFAULT 0,
    line_total DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Payment Records table (for split payments and payment tracking)
CREATE TABLE IF NOT EXISTS payment_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES sales_transactions(id) ON DELETE CASCADE,
    amount DECIMAL(12,2) NOT NULL,
    payment_method TEXT CHECK (payment_method IN ('cash', 'card', 'ewallet', 'bank_transfer')) NOT NULL,
    reference_number TEXT,
    card_last_four TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Function to generate transaction number
CREATE OR REPLACE FUNCTION generate_transaction_number()
RETURNS TEXT AS $$
DECLARE
    today_date TEXT;
    seq_num INTEGER;
    new_number TEXT;
BEGIN
    today_date := TO_CHAR(NOW(), 'YYYYMMDD');
    
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(transaction_number FROM 'TXN-' || today_date || '-(\d+)') AS INTEGER)
    ), 0) + 1
    INTO seq_num
    FROM sales_transactions
    WHERE transaction_number LIKE 'TXN-' || today_date || '-%';
    
    new_number := 'TXN-' || today_date || '-' || LPAD(seq_num::TEXT, 4, '0');
    
    RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_transactions_number ON sales_transactions(transaction_number);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_customer ON sales_transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_cashier ON sales_transactions(cashier_id);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_status ON sales_transactions(transaction_status);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_created ON sales_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_sales_transaction_items_transaction ON sales_transaction_items(transaction_id);
CREATE INDEX IF NOT EXISTS idx_payment_records_transaction ON payment_records(transaction_id);

-- Enable RLS
ALTER TABLE pos_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pos_settings (admin can manage, all authenticated can read)
CREATE POLICY "Anyone can read pos_settings" ON pos_settings
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin can manage pos_settings" ON pos_settings
    FOR ALL TO authenticated
    USING (                            
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

-- RLS Policies for sales_transactions
CREATE POLICY "Authenticated users can read sales_transactions" ON sales_transactions
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert sales_transactions" ON sales_transactions
    FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update sales_transactions" ON sales_transactions
    FOR UPDATE TO authenticated USING (true);

-- RLS Policies for sales_transaction_items
CREATE POLICY "Authenticated users can read sales_transaction_items" ON sales_transaction_items
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert sales_transaction_items" ON sales_transaction_items
    FOR INSERT TO authenticated WITH CHECK (true);

-- RLS Policies for payment_records
CREATE POLICY "Authenticated users can read payment_records" ON payment_records
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert payment_records" ON payment_records
    FOR INSERT TO authenticated WITH CHECK (true);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_pos_settings_updated_at
    BEFORE UPDATE ON pos_settings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sales_transactions_updated_at
    BEFORE UPDATE ON sales_transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
