-- Add salesperson field to documents table
-- Created: 2026-01-25

-- Add salesperson_id column to documents table
ALTER TABLE documents ADD COLUMN IF NOT EXISTS salesperson_id UUID REFERENCES profiles(id);

-- Create index for salesperson lookup
CREATE INDEX IF NOT EXISTS idx_documents_salesperson ON documents(salesperson_id);

-- Add comment
COMMENT ON COLUMN documents.salesperson_id IS 'Sales staff member who created/handled this invoice';
