-- ============================================
-- CetakNow Invoicing System Schema
-- Run this AFTER the main schema.sql and rbac-schema.sql
-- ============================================

-- ============================================
-- CUSTOMERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  customer_code TEXT UNIQUE,
  company_name TEXT NOT NULL,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT DEFAULT 'Malaysia',
  tax_id TEXT,
  birthday DATE,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view customers" ON public.customers
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert customers" ON public.customers
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update customers" ON public.customers
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete customers" ON public.customers
  FOR DELETE USING (public.is_admin());

-- ============================================
-- PRODUCTS/SERVICES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  sku TEXT UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  unit TEXT DEFAULT 'pcs',
  unit_price DECIMAL(12,2) DEFAULT 0,
  tax_rate DECIMAL(5,2) DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view products" ON public.products
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert products" ON public.products
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update products" ON public.products
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete products" ON public.products
  FOR DELETE USING (public.is_admin());

-- ============================================
-- DOCUMENT TYPES ENUM
-- ============================================
DO $$ BEGIN
  CREATE TYPE document_type AS ENUM ('quotation', 'invoice', 'purchase_order', 'receipt', 'delivery_order');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE document_status AS ENUM ('draft', 'pending', 'approved', 'sent', 'paid', 'partial', 'overdue', 'cancelled', 'completed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ============================================
-- DOCUMENTS TABLE (Main table for all document types)
-- ============================================
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_type document_type NOT NULL,
  document_number TEXT NOT NULL,
  reference_number TEXT,
  customer_id UUID REFERENCES public.customers(id),
  
  -- Dates
  issue_date DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  delivery_date DATE,
  
  -- Status
  status document_status DEFAULT 'draft',
  
  -- Amounts
  subtotal DECIMAL(12,2) DEFAULT 0,
  tax_amount DECIMAL(12,2) DEFAULT 0,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  paid_amount DECIMAL(12,2) DEFAULT 0,
  
  -- Additional info
  notes TEXT,
  terms TEXT,
  footer_note TEXT,
  
  -- Linked documents
  linked_quotation_id UUID REFERENCES public.documents(id),
  linked_invoice_id UUID REFERENCES public.documents(id),
  linked_po_id UUID REFERENCES public.documents(id),
  
  -- Metadata
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(document_type, document_number)
);

-- Enable RLS
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view documents" ON public.documents
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert documents" ON public.documents
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update documents" ON public.documents
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete documents" ON public.documents
  FOR DELETE USING (public.is_admin());

-- ============================================
-- DOCUMENT ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.document_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  
  -- Item details
  description TEXT NOT NULL,
  quantity DECIMAL(12,2) DEFAULT 1,
  unit TEXT DEFAULT 'pcs',
  unit_price DECIMAL(12,2) DEFAULT 0,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  tax_rate DECIMAL(5,2) DEFAULT 0,
  
  -- Calculated
  subtotal DECIMAL(12,2) DEFAULT 0,
  tax_amount DECIMAL(12,2) DEFAULT 0,
  total DECIMAL(12,2) DEFAULT 0,
  
  -- Order
  sort_order INTEGER DEFAULT 0,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.document_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view document items" ON public.document_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert document items" ON public.document_items
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update document items" ON public.document_items
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Users can delete document items" ON public.document_items
  FOR DELETE USING (auth.role() = 'authenticated');

-- ============================================
-- PAYMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  
  payment_date DATE DEFAULT CURRENT_DATE,
  amount DECIMAL(12,2) NOT NULL,
  payment_method TEXT DEFAULT 'bank_transfer',
  reference_number TEXT,
  notes TEXT,
  
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view payments" ON public.payments
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Users can insert payments" ON public.payments
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Users can update payments" ON public.payments
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete payments" ON public.payments
  FOR DELETE USING (public.is_admin());

-- ============================================
-- COMPANY SETTINGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  company_name TEXT NOT NULL,
  company_address TEXT,
  company_phone TEXT,
  company_email TEXT,
  company_website TEXT,
  tax_id TEXT,
  logo_url TEXT,
  
  -- Document prefixes
  quotation_prefix TEXT DEFAULT 'QT',
  invoice_prefix TEXT DEFAULT 'INV',
  po_prefix TEXT DEFAULT 'PO',
  receipt_prefix TEXT DEFAULT 'RCP',
  do_prefix TEXT DEFAULT 'DO',
  
  -- Counters
  quotation_counter INTEGER DEFAULT 1,
  invoice_counter INTEGER DEFAULT 1,
  po_counter INTEGER DEFAULT 1,
  receipt_counter INTEGER DEFAULT 1,
  do_counter INTEGER DEFAULT 1,
  
  -- Default terms
  default_payment_terms TEXT DEFAULT 'Payment due within 30 days',
  default_quotation_validity TEXT DEFAULT 'This quotation is valid for 30 days',
  
  -- Bank details
  bank_name TEXT,
  bank_account_name TEXT,
  bank_account_number TEXT,
  bank_swift_code TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view company settings" ON public.company_settings
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage company settings" ON public.company_settings
  FOR ALL USING (public.is_admin());

-- Insert default company settings
INSERT INTO public.company_settings (company_name) 
VALUES ('CetakNow Sdn Bhd')
ON CONFLICT DO NOTHING;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to generate document number
CREATE OR REPLACE FUNCTION public.generate_document_number(doc_type document_type)
RETURNS TEXT AS $$
DECLARE
  prefix TEXT;
  counter INTEGER;
  new_number TEXT;
  year_suffix TEXT;
BEGIN
  year_suffix := TO_CHAR(CURRENT_DATE, 'YY');
  
  -- Get prefix and increment counter
  CASE doc_type
    WHEN 'quotation' THEN
      UPDATE public.company_settings 
      SET quotation_counter = quotation_counter + 1 
      RETURNING quotation_prefix, quotation_counter INTO prefix, counter;
    WHEN 'invoice' THEN
      UPDATE public.company_settings 
      SET invoice_counter = invoice_counter + 1 
      RETURNING invoice_prefix, invoice_counter INTO prefix, counter;
    WHEN 'purchase_order' THEN
      UPDATE public.company_settings 
      SET po_counter = po_counter + 1 
      RETURNING po_prefix, po_counter INTO prefix, counter;
    WHEN 'receipt' THEN
      UPDATE public.company_settings 
      SET receipt_counter = receipt_counter + 1 
      RETURNING receipt_prefix, receipt_counter INTO prefix, counter;
    WHEN 'delivery_order' THEN
      UPDATE public.company_settings 
      SET do_counter = do_counter + 1 
      RETURNING do_prefix, do_counter INTO prefix, counter;
  END CASE;
  
  new_number := prefix || year_suffix || '-' || LPAD(counter::TEXT, 5, '0');
  RETURN new_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to calculate document totals
CREATE OR REPLACE FUNCTION public.calculate_document_totals()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate item totals
  NEW.subtotal := NEW.quantity * NEW.unit_price * (1 - NEW.discount_percent / 100);
  NEW.tax_amount := NEW.subtotal * NEW.tax_rate / 100;
  NEW.total := NEW.subtotal + NEW.tax_amount;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for document items
DROP TRIGGER IF EXISTS calculate_item_totals ON public.document_items;
CREATE TRIGGER calculate_item_totals
  BEFORE INSERT OR UPDATE ON public.document_items
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_document_totals();

-- Function to update document totals when items change
CREATE OR REPLACE FUNCTION public.update_document_totals()
RETURNS TRIGGER AS $$
DECLARE
  doc_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    doc_id := OLD.document_id;
  ELSE
    doc_id := NEW.document_id;
  END IF;
  
  UPDATE public.documents
  SET 
    subtotal = COALESCE((SELECT SUM(subtotal) FROM public.document_items WHERE document_id = doc_id), 0),
    tax_amount = COALESCE((SELECT SUM(tax_amount) FROM public.document_items WHERE document_id = doc_id), 0),
    total_amount = COALESCE((SELECT SUM(total) FROM public.document_items WHERE document_id = doc_id), 0) - COALESCE(discount_amount, 0),
    updated_at = NOW()
  WHERE id = doc_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update document totals
DROP TRIGGER IF EXISTS update_doc_totals ON public.document_items;
CREATE TRIGGER update_doc_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.document_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_document_totals();

-- Function to update paid amount when payment is added
CREATE OR REPLACE FUNCTION public.update_paid_amount()
RETURNS TRIGGER AS $$
DECLARE
  doc_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    doc_id := OLD.document_id;
  ELSE
    doc_id := NEW.document_id;
  END IF;
  
  UPDATE public.documents
  SET 
    paid_amount = COALESCE((SELECT SUM(amount) FROM public.payments WHERE document_id = doc_id), 0),
    status = CASE 
      WHEN COALESCE((SELECT SUM(amount) FROM public.payments WHERE document_id = doc_id), 0) >= total_amount THEN 'paid'::document_status
      WHEN COALESCE((SELECT SUM(amount) FROM public.payments WHERE document_id = doc_id), 0) > 0 THEN 'partial'::document_status
      ELSE status
    END,
    updated_at = NOW()
  WHERE id = doc_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for payments
DROP TRIGGER IF EXISTS update_payment_totals ON public.payments;
CREATE TRIGGER update_payment_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_paid_amount();

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_documents_type ON public.documents(document_type);
CREATE INDEX IF NOT EXISTS idx_documents_status ON public.documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_customer ON public.documents(customer_id);
CREATE INDEX IF NOT EXISTS idx_documents_date ON public.documents(issue_date);
CREATE INDEX IF NOT EXISTS idx_document_items_document ON public.document_items(document_id);
CREATE INDEX IF NOT EXISTS idx_customers_code ON public.customers(customer_code);
CREATE INDEX IF NOT EXISTS idx_products_sku ON public.products(sku);
