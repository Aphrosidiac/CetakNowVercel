-- ============================================
-- CetakNow Production Department Schema
-- ============================================
-- Run this migration after the main schema.sql

-- Enable UUID extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- HELPER FUNCTION: Check if user is admin
-- ============================================
-- This function checks if the current user has admin role
-- Skip if already exists

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- HELPER FUNCTION: Check if user is in Production department
-- ============================================

CREATE OR REPLACE FUNCTION public.is_production_staff()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.departments d ON p.department_id = d.id
    WHERE p.id = auth.uid() 
    AND LOWER(d.name) = 'production'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- MACHINE AREAS TABLE
-- ============================================
-- Physical areas/zones in the production floor

CREATE TABLE IF NOT EXISTS public.machine_areas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  area_code TEXT NOT NULL UNIQUE,
  area_name TEXT NOT NULL,
  description TEXT,
  capacity INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.machine_areas ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for re-running)
DROP POLICY IF EXISTS "Authenticated users can view machine areas" ON public.machine_areas;
DROP POLICY IF EXISTS "Admins can manage machine areas" ON public.machine_areas;
DROP POLICY IF EXISTS "Production staff can manage machine areas" ON public.machine_areas;

-- Policies for machine_areas
CREATE POLICY "Authenticated users can view machine areas" ON public.machine_areas
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage machine areas" ON public.machine_areas
  FOR ALL USING (public.is_admin());

CREATE POLICY "Production staff can manage machine areas" ON public.machine_areas
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- MACHINES TABLE
-- ============================================
-- Production machines tracking

CREATE TABLE IF NOT EXISTS public.machines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  machine_code TEXT NOT NULL UNIQUE,
  machine_name TEXT NOT NULL,
  machine_type TEXT NOT NULL,
  area_id UUID REFERENCES public.machine_areas(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'idle' CHECK (status IN ('running', 'idle', 'maintenance', 'breakdown')),
  current_job_id UUID,
  last_maintenance TIMESTAMPTZ,
  next_maintenance TIMESTAMPTZ,
  notes TEXT,
  specifications JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view machines" ON public.machines;
DROP POLICY IF EXISTS "Authenticated users can insert machines" ON public.machines;
DROP POLICY IF EXISTS "Authenticated users can update machines" ON public.machines;
DROP POLICY IF EXISTS "Admins can manage machines" ON public.machines;
DROP POLICY IF EXISTS "Admins can delete machines" ON public.machines;
DROP POLICY IF EXISTS "Staff can update machine status" ON public.machines;
DROP POLICY IF EXISTS "Production staff can manage machines" ON public.machines;

-- Policies for machines
CREATE POLICY "Authenticated users can view machines" ON public.machines
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can insert machines" ON public.machines
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update machines" ON public.machines
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete machines" ON public.machines
  FOR DELETE USING (public.is_admin());

CREATE POLICY "Production staff can manage machines" ON public.machines
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- SUPPLIERS TABLE
-- ============================================
-- Supplier/vendor management for stock

CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  supplier_code TEXT NOT NULL UNIQUE,
  supplier_name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  country TEXT DEFAULT 'Malaysia',
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Admins can manage suppliers" ON public.suppliers;
DROP POLICY IF EXISTS "Production staff can manage suppliers" ON public.suppliers;

-- Policies for suppliers
CREATE POLICY "Authenticated users can view suppliers" ON public.suppliers
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage suppliers" ON public.suppliers
  FOR ALL USING (public.is_admin());

CREATE POLICY "Production staff can manage suppliers" ON public.suppliers
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- STOCK ITEMS TABLE
-- ============================================
-- Inventory management with rack location

CREATE TABLE IF NOT EXISTS public.stock_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stock_code TEXT NOT NULL UNIQUE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('paper', 'ink', 'plate', 'chemical', 'spare_parts', 'packaging', 'other')),
  specifications JSONB,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  rack_location TEXT,
  quantity DECIMAL(10,2) DEFAULT 0,
  unit TEXT NOT NULL,
  min_stock_level DECIMAL(10,2) DEFAULT 0,
  unit_cost DECIMAL(10,2) DEFAULT 0,
  date_received TIMESTAMPTZ,
  expiry_date DATE,
  batch_number TEXT,
  status TEXT DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'low_stock', 'out_of_stock')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view stock items" ON public.stock_items;
DROP POLICY IF EXISTS "Authenticated users can insert stock items" ON public.stock_items;
DROP POLICY IF EXISTS "Authenticated users can update stock items" ON public.stock_items;
DROP POLICY IF EXISTS "Admins can delete stock items" ON public.stock_items;
DROP POLICY IF EXISTS "Production staff can manage stock items" ON public.stock_items;

-- Policies for stock_items
CREATE POLICY "Authenticated users can view stock items" ON public.stock_items
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete stock items" ON public.stock_items
  FOR DELETE USING (public.is_admin());

CREATE POLICY "Production staff can manage stock items" ON public.stock_items
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- STOCK TRANSACTIONS TABLE
-- ============================================
-- Records all stock movements (in/out/adjustment)

CREATE TABLE IF NOT EXISTS public.stock_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stock_item_id UUID REFERENCES public.stock_items(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('in', 'out', 'adjustment')),
  quantity DECIMAL(10,2) NOT NULL,
  previous_qty DECIMAL(10,2) DEFAULT 0,
  new_qty DECIMAL(10,2) DEFAULT 0,
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  performed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.stock_transactions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view stock transactions" ON public.stock_transactions;
DROP POLICY IF EXISTS "Authenticated users can insert stock transactions" ON public.stock_transactions;
DROP POLICY IF EXISTS "Admins can delete stock transactions" ON public.stock_transactions;
DROP POLICY IF EXISTS "Production staff can manage stock transactions" ON public.stock_transactions;

-- Policies for stock_transactions
CREATE POLICY "Authenticated users can view stock transactions" ON public.stock_transactions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can insert stock transactions" ON public.stock_transactions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete stock transactions" ON public.stock_transactions
  FOR DELETE USING (public.is_admin());

CREATE POLICY "Production staff can manage stock transactions" ON public.stock_transactions
  FOR ALL USING (public.is_production_staff());

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_stock_transactions_stock_item ON public.stock_transactions(stock_item_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_created_at ON public.stock_transactions(created_at DESC);

-- ============================================
-- PRODUCTION JOBS TABLE
-- ============================================
-- Production job tracking and queue
-- Note: customer_id and document_id are optional references

CREATE TABLE IF NOT EXISTS public.production_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_number TEXT NOT NULL UNIQUE,
  job_name TEXT NOT NULL,
  -- Optional: link to customer if customers table exists
  customer_id UUID,
  -- Optional: link to source document if documents table exists
  document_id UUID,
  -- Link to stock item used for this job
  stock_item_id UUID REFERENCES public.stock_items(id) ON DELETE SET NULL,
  stock_quantity_used DECIMAL(10,2) DEFAULT 0,
  priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_queue', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  quantity INTEGER DEFAULT 0,
  completed_qty INTEGER DEFAULT 0,
  start_date DATE,
  due_date DATE,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  notes TEXT,
  specifications JSONB,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key constraints only if referenced tables exist
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'customers') THEN
    BEGIN
      ALTER TABLE public.production_jobs 
      ADD CONSTRAINT fk_production_jobs_customer 
      FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;
    EXCEPTION WHEN duplicate_object THEN
      -- Constraint already exists, ignore
    END;
  END IF;
  
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'documents') THEN
    BEGIN
      ALTER TABLE public.production_jobs 
      ADD CONSTRAINT fk_production_jobs_document 
      FOREIGN KEY (document_id) REFERENCES public.documents(id) ON DELETE SET NULL;
    EXCEPTION WHEN duplicate_object THEN
      -- Constraint already exists, ignore
    END;
  END IF;
END $$;

-- Enable RLS
ALTER TABLE public.production_jobs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view jobs" ON public.production_jobs;
DROP POLICY IF EXISTS "Authenticated users can insert jobs" ON public.production_jobs;
DROP POLICY IF EXISTS "Authenticated users can update jobs" ON public.production_jobs;
DROP POLICY IF EXISTS "Admins can delete jobs" ON public.production_jobs;
DROP POLICY IF EXISTS "Production staff can manage jobs" ON public.production_jobs;

-- Policies for production_jobs
CREATE POLICY "Authenticated users can view jobs" ON public.production_jobs
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can insert jobs" ON public.production_jobs
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update jobs" ON public.production_jobs
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can delete jobs" ON public.production_jobs
  FOR DELETE USING (public.is_admin());

CREATE POLICY "Production staff can manage jobs" ON public.production_jobs
  FOR ALL USING (public.is_production_staff());

-- Add foreign key constraint to machines for current_job
DO $$
BEGIN
  ALTER TABLE public.machines 
  ADD CONSTRAINT fk_machines_current_job 
  FOREIGN KEY (current_job_id) REFERENCES public.production_jobs(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN
  -- Constraint already exists, ignore
END $$;

-- ============================================
-- STOCK TRANSACTIONS TABLE
-- ============================================
-- Track stock in/out movements

CREATE TABLE IF NOT EXISTS public.stock_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  stock_item_id UUID REFERENCES public.stock_items(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('in', 'out', 'adjustment')),
  quantity DECIMAL(10,2) NOT NULL,
  previous_qty DECIMAL(10,2),
  new_qty DECIMAL(10,2),
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.stock_transactions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view stock transactions" ON public.stock_transactions;
DROP POLICY IF EXISTS "Authenticated users can insert stock transactions" ON public.stock_transactions;
DROP POLICY IF EXISTS "Production staff can manage stock transactions" ON public.stock_transactions;

-- Policies for stock_transactions
CREATE POLICY "Authenticated users can view stock transactions" ON public.stock_transactions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Production staff can manage stock transactions" ON public.stock_transactions
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- RACK LOCATIONS TABLE
-- ============================================
-- Define rack/shelf locations for stock

CREATE TABLE IF NOT EXISTS public.rack_locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  location_code TEXT NOT NULL UNIQUE,
  location_name TEXT NOT NULL,
  zone TEXT,
  row_number TEXT,
  shelf_number TEXT,
  capacity TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.rack_locations ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Authenticated users can view rack locations" ON public.rack_locations;
DROP POLICY IF EXISTS "Admins can manage rack locations" ON public.rack_locations;
DROP POLICY IF EXISTS "Production staff can manage rack locations" ON public.rack_locations;

-- Policies for rack_locations
CREATE POLICY "Authenticated users can view rack locations" ON public.rack_locations
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admins can manage rack locations" ON public.rack_locations
  FOR ALL USING (public.is_admin());

CREATE POLICY "Production staff can manage rack locations" ON public.rack_locations
  FOR ALL USING (public.is_production_staff());

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX IF NOT EXISTS idx_machines_status ON public.machines(status);
CREATE INDEX IF NOT EXISTS idx_machines_area ON public.machines(area_id);
CREATE INDEX IF NOT EXISTS idx_stock_items_category ON public.stock_items(category);
CREATE INDEX IF NOT EXISTS idx_stock_items_status ON public.stock_items(status);
CREATE INDEX IF NOT EXISTS idx_stock_items_rack ON public.stock_items(rack_location);
CREATE INDEX IF NOT EXISTS idx_stock_items_supplier ON public.stock_items(supplier_id);
CREATE INDEX IF NOT EXISTS idx_production_jobs_status ON public.production_jobs(status);
CREATE INDEX IF NOT EXISTS idx_production_jobs_priority ON public.production_jobs(priority);
CREATE INDEX IF NOT EXISTS idx_production_jobs_machine ON public.production_jobs(machine_id);
CREATE INDEX IF NOT EXISTS idx_stock_transactions_item ON public.stock_transactions(stock_item_id);

-- ============================================
-- FUNCTIONS FOR AUTO-GENERATED CODES
-- ============================================

-- Function to generate stock code
CREATE OR REPLACE FUNCTION public.generate_stock_code()
RETURNS TEXT AS $$
DECLARE
  today_date TEXT;
  sequence_num INTEGER;
  new_code TEXT;
BEGIN
  today_date := TO_CHAR(NOW(), 'YYYYMMDD');
  
  SELECT COALESCE(MAX(
    NULLIF(SUBSTRING(stock_code FROM 'STK-' || today_date || '-(\d+)')::INTEGER, 0)
  ), 0) + 1
  INTO sequence_num
  FROM public.stock_items
  WHERE stock_code LIKE 'STK-' || today_date || '-%';
  
  new_code := 'STK-' || today_date || '-' || LPAD(sequence_num::TEXT, 4, '0');
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Function to generate job number
CREATE OR REPLACE FUNCTION public.generate_job_number()
RETURNS TEXT AS $$
DECLARE
  today_date TEXT;
  sequence_num INTEGER;
  new_code TEXT;
BEGIN
  today_date := TO_CHAR(NOW(), 'YYYYMMDD');
  
  SELECT COALESCE(MAX(
    NULLIF(SUBSTRING(job_number FROM 'JOB-' || today_date || '-(\d+)')::INTEGER, 0)
  ), 0) + 1
  INTO sequence_num
  FROM public.production_jobs
  WHERE job_number LIKE 'JOB-' || today_date || '-%';
  
  new_code := 'JOB-' || today_date || '-' || LPAD(sequence_num::TEXT, 3, '0');
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Function to generate supplier code
CREATE OR REPLACE FUNCTION public.generate_supplier_code()
RETURNS TEXT AS $$
DECLARE
  sequence_num INTEGER;
  new_code TEXT;
BEGIN
  SELECT COALESCE(MAX(
    NULLIF(SUBSTRING(supplier_code FROM 'SUP-(\d+)')::INTEGER, 0)
  ), 0) + 1
  INTO sequence_num
  FROM public.suppliers;
  
  new_code := 'SUP-' || LPAD(sequence_num::TEXT, 4, '0');
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Function to generate machine code
CREATE OR REPLACE FUNCTION public.generate_machine_code()
RETURNS TEXT AS $$
DECLARE
  sequence_num INTEGER;
  new_code TEXT;
BEGIN
  SELECT COALESCE(MAX(
    NULLIF(SUBSTRING(machine_code FROM 'MCH-(\d+)')::INTEGER, 0)
  ), 0) + 1
  INTO sequence_num
  FROM public.machines;
  
  new_code := 'MCH-' || LPAD(sequence_num::TEXT, 4, '0');
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- TRIGGER: Update stock status based on quantity
-- ============================================

CREATE OR REPLACE FUNCTION public.update_stock_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.quantity <= 0 THEN
    NEW.status := 'out_of_stock';
  ELSIF NEW.quantity <= NEW.min_stock_level THEN
    NEW.status := 'low_stock';
  ELSE
    NEW.status := 'available';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_stock_status ON public.stock_items;
CREATE TRIGGER trigger_update_stock_status
  BEFORE INSERT OR UPDATE OF quantity ON public.stock_items
  FOR EACH ROW EXECUTE FUNCTION public.update_stock_status();

-- ============================================
-- TRIGGER: Update timestamps
-- ============================================

CREATE OR REPLACE FUNCTION public.update_production_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_machines_updated ON public.machines;
CREATE TRIGGER trigger_machines_updated
  BEFORE UPDATE ON public.machines
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

DROP TRIGGER IF EXISTS trigger_stock_items_updated ON public.stock_items;
CREATE TRIGGER trigger_stock_items_updated
  BEFORE UPDATE ON public.stock_items
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

DROP TRIGGER IF EXISTS trigger_production_jobs_updated ON public.production_jobs;
CREATE TRIGGER trigger_production_jobs_updated
  BEFORE UPDATE ON public.production_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

DROP TRIGGER IF EXISTS trigger_suppliers_updated ON public.suppliers;
CREATE TRIGGER trigger_suppliers_updated
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

DROP TRIGGER IF EXISTS trigger_machine_areas_updated ON public.machine_areas;
CREATE TRIGGER trigger_machine_areas_updated
  BEFORE UPDATE ON public.machine_areas
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

DROP TRIGGER IF EXISTS trigger_rack_locations_updated ON public.rack_locations;
CREATE TRIGGER trigger_rack_locations_updated
  BEFORE UPDATE ON public.rack_locations
  FOR EACH ROW EXECUTE FUNCTION public.update_production_timestamp();

-- ============================================
-- INSERT DEFAULT RACK LOCATIONS
-- ============================================

INSERT INTO public.rack_locations (location_code, location_name, zone, row_number, shelf_number) VALUES
  ('RAK-A1-S1', 'Rack A1 Shelf 1', 'A', '1', '1'),
  ('RAK-A1-S2', 'Rack A1 Shelf 2', 'A', '1', '2'),
  ('RAK-A1-S3', 'Rack A1 Shelf 3', 'A', '1', '3'),
  ('RAK-A2-S1', 'Rack A2 Shelf 1', 'A', '2', '1'),
  ('RAK-A2-S2', 'Rack A2 Shelf 2', 'A', '2', '2'),
  ('RAK-A2-S3', 'Rack A2 Shelf 3', 'A', '2', '3'),
  ('RAK-B1-S1', 'Rack B1 Shelf 1', 'B', '1', '1'),
  ('RAK-B1-S2', 'Rack B1 Shelf 2', 'B', '1', '2'),
  ('RAK-B1-S3', 'Rack B1 Shelf 3', 'B', '1', '3'),
  ('RAK-B2-S1', 'Rack B2 Shelf 1', 'B', '2', '1'),
  ('RAK-B2-S2', 'Rack B2 Shelf 2', 'B', '2', '2'),
  ('RAK-B2-S3', 'Rack B2 Shelf 3', 'B', '2', '3')
ON CONFLICT (location_code) DO NOTHING;

-- ============================================
-- INSERT DEFAULT MACHINE AREAS
-- ============================================

INSERT INTO public.machine_areas (area_code, area_name, description, capacity) VALUES
  ('ZONE-PRESS', 'Press Area', 'Printing press machines', 4),
  ('ZONE-DIGITAL', 'Digital Area', 'Digital printing machines', 3),
  ('ZONE-FINISH', 'Finishing Area', 'Finishing and binding machines', 5),
  ('ZONE-PREPRESS', 'Pre-Press Area', 'CTP and plate making', 2)
ON CONFLICT (area_code) DO NOTHING;

-- ============================================
-- GRANT PERMISSIONS (for Supabase)
-- ============================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
