-- ============================================
-- CetakNow RBAC (Role-Based Access Control) Schema
-- Run this AFTER the main schema.sql
-- ============================================

-- ============================================
-- DEPARTMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

-- Everyone can view active departments
CREATE POLICY "Anyone can view departments" ON public.departments
  FOR SELECT USING (true);

-- Only admins can manage departments
CREATE POLICY "Admins can insert departments" ON public.departments
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update departments" ON public.departments
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Admins can delete departments" ON public.departments
  FOR DELETE USING (public.is_admin());

-- ============================================
-- POSITIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.positions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  level INTEGER DEFAULT 1, -- 1 = lowest, higher = more authority
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(department_id, name)
);

-- Enable RLS
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;

-- Everyone can view positions
CREATE POLICY "Anyone can view positions" ON public.positions
  FOR SELECT USING (true);

-- Only admins can manage positions
CREATE POLICY "Admins can insert positions" ON public.positions
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update positions" ON public.positions
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Admins can delete positions" ON public.positions
  FOR DELETE USING (public.is_admin());

-- ============================================
-- MENUS/MODULES TABLE (What can be accessed)
-- ============================================
CREATE TABLE IF NOT EXISTS public.menus (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE, -- matches route name
  title TEXT NOT NULL,
  icon TEXT,
  parent_id UUID REFERENCES public.menus(id) ON DELETE CASCADE,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;

-- Everyone can view menus
CREATE POLICY "Anyone can view menus" ON public.menus
  FOR SELECT USING (true);

-- Only admins can manage menus
CREATE POLICY "Admins can manage menus" ON public.menus
  FOR ALL USING (public.is_admin());

-- Insert default menus
INSERT INTO public.menus (name, title, icon, sort_order) VALUES
  ('dashboard', 'Dashboard', 'Home', 1),
  ('users', 'User Management', 'Users', 2),
  ('departments', 'Departments', 'Building2', 3),
  ('positions', 'Positions', 'Briefcase', 4),
  ('permissions', 'Permissions', 'Shield', 5),
  ('profile', 'Profile', 'User', 100)
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- POSITION PERMISSIONS TABLE
-- Links positions to menus they can access
-- ============================================
CREATE TABLE IF NOT EXISTS public.position_permissions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  position_id UUID REFERENCES public.positions(id) ON DELETE CASCADE,
  menu_id UUID REFERENCES public.menus(id) ON DELETE CASCADE,
  can_view BOOLEAN DEFAULT true,
  can_create BOOLEAN DEFAULT false,
  can_edit BOOLEAN DEFAULT false,
  can_delete BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(position_id, menu_id)
);

-- Enable RLS
ALTER TABLE public.position_permissions ENABLE ROW LEVEL SECURITY;

-- Everyone can view permissions
CREATE POLICY "Anyone can view permissions" ON public.position_permissions
  FOR SELECT USING (true);

-- Only admins can manage permissions
CREATE POLICY "Admins can manage permissions" ON public.position_permissions
  FOR ALL USING (public.is_admin());

-- ============================================
-- UPDATE PROFILES TABLE
-- Add department and position references
-- ============================================
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS position_id UUID REFERENCES public.positions(id) ON DELETE SET NULL;

-- ============================================
-- FUNCTION: Get user's accessible menus
-- ============================================
CREATE OR REPLACE FUNCTION public.get_user_menus(user_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  title TEXT,
  icon TEXT,
  parent_id UUID,
  sort_order INTEGER,
  can_view BOOLEAN,
  can_create BOOLEAN,
  can_edit BOOLEAN,
  can_delete BOOLEAN
) AS $$
DECLARE
  user_role TEXT;
  user_position_id UUID;
BEGIN
  -- Get user's role and position
  SELECT p.role, p.position_id INTO user_role, user_position_id
  FROM public.profiles p
  WHERE p.id = user_id;

  -- If admin, return all menus with full permissions
  IF user_role = 'admin' THEN
    RETURN QUERY
    SELECT 
      m.id,
      m.name,
      m.title,
      m.icon,
      m.parent_id,
      m.sort_order,
      true AS can_view,
      true AS can_create,
      true AS can_edit,
      true AS can_delete
    FROM public.menus m
    WHERE m.is_active = true
    ORDER BY m.sort_order;
  ELSE
    -- Return menus based on position permissions
    RETURN QUERY
    SELECT 
      m.id,
      m.name,
      m.title,
      m.icon,
      m.parent_id,
      m.sort_order,
      COALESCE(pp.can_view, false) AS can_view,
      COALESCE(pp.can_create, false) AS can_create,
      COALESCE(pp.can_edit, false) AS can_edit,
      COALESCE(pp.can_delete, false) AS can_delete
    FROM public.menus m
    LEFT JOIN public.position_permissions pp ON pp.menu_id = m.id AND pp.position_id = user_position_id
    WHERE m.is_active = true
      AND (pp.can_view = true OR m.name = 'profile' OR m.name = 'dashboard') -- Always allow profile and dashboard
    ORDER BY m.sort_order;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: Check if user can access menu
-- ============================================
CREATE OR REPLACE FUNCTION public.can_access_menu(user_id UUID, menu_name TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  user_role TEXT;
  user_position_id UUID;
  has_access BOOLEAN;
BEGIN
  -- Get user's role and position
  SELECT p.role, p.position_id INTO user_role, user_position_id
  FROM public.profiles p
  WHERE p.id = user_id;

  -- Admin has access to everything
  IF user_role = 'admin' THEN
    RETURN true;
  END IF;

  -- Profile and dashboard are always accessible
  IF menu_name IN ('profile', 'dashboard') THEN
    RETURN true;
  END IF;

  -- Check position permissions
  SELECT pp.can_view INTO has_access
  FROM public.position_permissions pp
  JOIN public.menus m ON m.id = pp.menu_id
  WHERE pp.position_id = user_position_id
    AND m.name = menu_name;

  RETURN COALESCE(has_access, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- INSERT DEFAULT DEPARTMENTS
-- ============================================
INSERT INTO public.departments (name, description) VALUES
  ('Administration', 'Administrative and management staff'),
  ('Production', 'Production and printing staff'),
  ('Sales', 'Sales and customer service'),
  ('Design', 'Graphic design team'),
  ('Finance', 'Accounting and finance')
ON CONFLICT (name) DO NOTHING;
