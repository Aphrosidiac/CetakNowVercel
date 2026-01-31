-- Create payment_terms table for managing custom payment term periods
CREATE TABLE IF NOT EXISTS payment_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  days INTEGER NOT NULL DEFAULT 30,
  description TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_payment_terms_is_active ON payment_terms(is_active);
CREATE INDEX IF NOT EXISTS idx_payment_terms_is_default ON payment_terms(is_default);

-- Insert default payment terms
INSERT INTO payment_terms (name, days, description, is_default, is_active) VALUES
  ('Due on Receipt', 0, 'Payment is due immediately upon receipt of invoice', FALSE, TRUE),
  ('Net 7', 7, 'Payment due within 7 days of invoice date', FALSE, TRUE),
  ('Net 14', 14, 'Payment due within 14 days of invoice date', FALSE, TRUE),
  ('Net 15', 15, 'Payment due within 15 days of invoice date', FALSE, TRUE),
  ('Net 30', 30, 'Payment due within 30 days of invoice date', TRUE, TRUE),
  ('Net 45', 45, 'Payment due within 45 days of invoice date', FALSE, TRUE),
  ('Net 60', 60, 'Payment due within 60 days of invoice date', FALSE, TRUE),
  ('Net 90', 90, 'Payment due within 90 days of invoice date', FALSE, TRUE)
ON CONFLICT DO NOTHING;

-- Add comment for documentation
COMMENT ON TABLE payment_terms IS 'Custom payment term periods for invoices and quotations';
COMMENT ON COLUMN payment_terms.name IS 'Display name for the payment term (e.g. Net 30)';
COMMENT ON COLUMN payment_terms.days IS 'Number of days until payment is due (0 = due on receipt)';
COMMENT ON COLUMN payment_terms.is_default IS 'Whether this is the default payment term for new documents';
COMMENT ON COLUMN payment_terms.is_active IS 'Whether this payment term is available for selection';

-- Add default_payment_term_days column to document_settings table
ALTER TABLE document_settings 
ADD COLUMN IF NOT EXISTS default_payment_term_days INTEGER DEFAULT 30;

COMMENT ON COLUMN document_settings.default_payment_term_days IS 'Default payment term in days for this document type (30 days default)';

-- Add receipt_number column to payments table for linking to receipts
ALTER TABLE payments 
ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(50);

-- Create index for receipt_number lookups
CREATE INDEX IF NOT EXISTS idx_payments_receipt_number ON payments(receipt_number);

COMMENT ON COLUMN payments.receipt_number IS 'Receipt number for this payment (e.g., RCP-2026-0001)';
