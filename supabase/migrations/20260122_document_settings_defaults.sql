-- Add default_notes and default_terms columns to document_settings table
-- These fields allow setting default content that will be pre-filled when creating new documents

ALTER TABLE document_settings 
ADD COLUMN IF NOT EXISTS default_notes TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS default_terms TEXT DEFAULT '';

-- Set default terms for existing settings
UPDATE document_settings 
SET default_terms = 'This quotation is valid for 30 days from the date of issue.'
WHERE document_type = 'quotation' AND (default_terms IS NULL OR default_terms = '');

UPDATE document_settings 
SET default_terms = 'Payment is due within 30 days of invoice date.'
WHERE document_type = 'invoice' AND (default_terms IS NULL OR default_terms = '');

-- Add comment for documentation
COMMENT ON COLUMN document_settings.default_notes IS 'Default notes to pre-fill when creating new documents of this type';
COMMENT ON COLUMN document_settings.default_terms IS 'Default terms & conditions to pre-fill when creating new documents of this type';
