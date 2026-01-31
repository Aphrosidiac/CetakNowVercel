-- ============================================
-- Migration: Add Company and Document Settings Tables
-- ============================================
-- Run this in Supabase SQL Editor to add settings tables

-- ============================================
-- COMPANY SETTINGS TABLE
-- ============================================
-- Drop existing table if it has wrong structure
DROP TABLE IF EXISTS public.company_settings CASCADE;

CREATE TABLE public.company_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT '',
  registration_number TEXT,
  tax_number TEXT,
  sst_number TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT DEFAULT 'Malaysia',
  phone TEXT,
  fax TEXT,
  email TEXT,
  website TEXT,
  logo_url TEXT,
  bank_name TEXT,
  bank_account_name TEXT,
  bank_account_number TEXT,
  bank_swift_code TEXT,
  footer_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Policies for company_settings
CREATE POLICY "Authenticated users can view company settings" ON public.company_settings
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can insert company settings" ON public.company_settings
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update company settings" ON public.company_settings
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Admins can delete company settings" ON public.company_settings
  FOR DELETE USING (public.is_admin());

-- Comments
COMMENT ON TABLE public.company_settings IS 'Company information for documents';
COMMENT ON COLUMN public.company_settings.company_name IS 'Company legal name';
COMMENT ON COLUMN public.company_settings.registration_number IS 'SSM registration number';
COMMENT ON COLUMN public.company_settings.tax_number IS 'Tax Identification Number (TIN)';
COMMENT ON COLUMN public.company_settings.sst_number IS 'SST registration number';
COMMENT ON COLUMN public.company_settings.logo_url IS 'URL to company logo image';
COMMENT ON COLUMN public.company_settings.footer_notes IS 'Default footer text for documents';

-- ============================================
-- DOCUMENT SETTINGS TABLE
-- ============================================
-- Drop existing table if it has wrong structure
DROP TABLE IF EXISTS public.document_settings CASCADE;

CREATE TABLE public.document_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  document_type TEXT NOT NULL UNIQUE,
  prefix TEXT DEFAULT '',
  suffix TEXT DEFAULT '',
  next_number INTEGER DEFAULT 1,
  padding_length INTEGER DEFAULT 4,
  include_year BOOLEAN DEFAULT true,
  include_month BOOLEAN DEFAULT false,
  year_format TEXT DEFAULT 'YYYY',
  separator TEXT DEFAULT '-',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.document_settings ENABLE ROW LEVEL SECURITY;

-- Policies for document_settings
CREATE POLICY "Authenticated users can view document settings" ON public.document_settings
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can insert document settings" ON public.document_settings
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update document settings" ON public.document_settings
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Admins can delete document settings" ON public.document_settings
  FOR DELETE USING (public.is_admin());

-- Comments
COMMENT ON TABLE public.document_settings IS 'Document numbering format settings';
COMMENT ON COLUMN public.document_settings.document_type IS 'Type: quotation, invoice, purchase_order, receipt, delivery_order';
COMMENT ON COLUMN public.document_settings.prefix IS 'Prefix for document number (e.g. INV)';
COMMENT ON COLUMN public.document_settings.suffix IS 'Suffix for document number';
COMMENT ON COLUMN public.document_settings.next_number IS 'Next sequential number to use';
COMMENT ON COLUMN public.document_settings.padding_length IS 'Zero padding length for number (e.g. 4 = 0001)';
COMMENT ON COLUMN public.document_settings.include_year IS 'Include year in document number';
COMMENT ON COLUMN public.document_settings.include_month IS 'Include month in document number';
COMMENT ON COLUMN public.document_settings.year_format IS 'Year format: YY or YYYY';
COMMENT ON COLUMN public.document_settings.separator IS 'Separator character between parts';

-- ============================================
-- INSERT DEFAULT DOCUMENT SETTINGS
-- ============================================
INSERT INTO public.document_settings (document_type, prefix, next_number, padding_length, include_year, year_format, separator)
VALUES 
  ('quotation', 'QT', 1, 4, true, 'YYYY', '-'),
  ('invoice', 'INV', 1, 4, true, 'YYYY', '-'),
  ('purchase_order', 'PO', 1, 4, true, 'YYYY', '-'),
  ('receipt', 'RCP', 1, 4, true, 'YYYY', '-'),
  ('delivery_order', 'DO', 1, 4, true, 'YYYY', '-')
ON CONFLICT (document_type) DO NOTHING;

-- ============================================
-- CREATE STORAGE BUCKET FOR COMPANY ASSETS
-- ============================================
-- Note: Run this in Supabase Dashboard > Storage > Create new bucket
-- Bucket name: company
-- Public bucket: Yes (for logo access)
-- Or run via SQL:
INSERT INTO storage.buckets (id, name, public)
VALUES ('company', 'company', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy for company bucket (drop existing first)
DROP POLICY IF EXISTS "Authenticated users can view company assets" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload company assets" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update company assets" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete company assets" ON storage.objects;

CREATE POLICY "Authenticated users can view company assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'company' AND auth.role() = 'authenticated');

CREATE POLICY "Admins can upload company assets"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'company' AND public.is_admin());

CREATE POLICY "Admins can update company assets"
ON storage.objects FOR UPDATE
USING (bucket_id = 'company' AND public.is_admin());

CREATE POLICY "Admins can delete company assets"
ON storage.objects FOR DELETE
USING (bucket_id = 'company' AND public.is_admin());

-- ============================================
-- FUNCTION TO GENERATE DOCUMENT NUMBER
-- ============================================
CREATE OR REPLACE FUNCTION public.generate_document_number(doc_type TEXT)
RETURNS TEXT AS $$
DECLARE
  settings RECORD;
  doc_number TEXT := '';
  current_year TEXT;
  current_month TEXT;
BEGIN
  -- Get settings for document type
  SELECT * INTO settings FROM public.document_settings WHERE document_type = doc_type;
  
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  
  -- Build document number
  -- Prefix
  IF settings.prefix IS NOT NULL AND settings.prefix != '' THEN
    doc_number := settings.prefix;
  END IF;
  
  -- Year
  IF settings.include_year THEN
    IF doc_number != '' THEN
      doc_number := doc_number || settings.separator;
    END IF;
    IF settings.year_format = 'YY' THEN
      current_year := TO_CHAR(NOW(), 'YY');
    ELSE
      current_year := TO_CHAR(NOW(), 'YYYY');
    END IF;
    doc_number := doc_number || current_year;
  END IF;
  
  -- Month
  IF settings.include_month THEN
    IF doc_number != '' THEN
      doc_number := doc_number || settings.separator;
    END IF;
    current_month := TO_CHAR(NOW(), 'MM');
    doc_number := doc_number || current_month;
  END IF;
  
  -- Number
  IF doc_number != '' THEN
    doc_number := doc_number || settings.separator;
  END IF;
  doc_number := doc_number || LPAD(settings.next_number::TEXT, settings.padding_length, '0');
  
  -- Suffix
  IF settings.suffix IS NOT NULL AND settings.suffix != '' THEN
    doc_number := doc_number || settings.separator || settings.suffix;
  END IF;
  
  -- Increment next_number
  UPDATE public.document_settings 
  SET next_number = next_number + 1, updated_at = NOW()
  WHERE document_type = doc_type;
  
  RETURN doc_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.generate_document_number IS 'Generates next document number based on settings and increments counter';
