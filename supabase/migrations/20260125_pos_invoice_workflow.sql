-- Add POS to Invoice workflow tracking
-- Created: 2026-01-25
-- Purpose: Track which POS sales have been converted to invoices

-- Add invoice_status field to sales_transactions table
ALTER TABLE sales_transactions ADD COLUMN IF NOT EXISTS invoice_status VARCHAR(20) DEFAULT 'pending_invoice' CHECK (invoice_status IN ('pending_invoice', 'completed'));
ALTER TABLE sales_transactions ADD COLUMN IF NOT EXISTS invoice_completed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE sales_transactions ADD COLUMN IF NOT EXISTS invoice_completed_by UUID REFERENCES profiles(id);
ALTER TABLE sales_transactions ADD COLUMN IF NOT EXISTS invoice_notes TEXT;

-- Create indexes for invoice status queries
CREATE INDEX IF NOT EXISTS idx_sales_transactions_invoice_status ON sales_transactions(invoice_status);
CREATE INDEX IF NOT EXISTS idx_sales_transactions_invoice_completed_at ON sales_transactions(invoice_completed_at);

-- Add comments
COMMENT ON COLUMN sales_transactions.invoice_status IS 'Invoice creation status: pending_invoice (waiting for manual invoice creation), completed (invoice created and confirmed)';
COMMENT ON COLUMN sales_transactions.invoice_completed_at IS 'Timestamp when staff confirmed invoice was created';
COMMENT ON COLUMN sales_transactions.invoice_completed_by IS 'User who confirmed the invoice creation';
COMMENT ON COLUMN sales_transactions.invoice_notes IS 'Optional notes about the invoice (e.g., invoice number reference)';

-- Update existing completed transactions to 'completed' status
UPDATE sales_transactions 
SET invoice_status = 'completed' 
WHERE invoice_status IS NULL AND transaction_status = 'completed';

-- Set new transactions to 'pending_invoice' by default
UPDATE sales_transactions 
SET invoice_status = 'pending_invoice' 
WHERE invoice_status IS NULL AND transaction_status = 'completed';
