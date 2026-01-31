-- ============================================
-- Migration: Add Additional Profile Fields
-- ============================================
-- Run this in Supabase SQL Editor to add new profile fields

-- Add user type field
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS user_type TEXT DEFAULT 'staff';

-- Add address fields
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS state TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS postal_code TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'Malaysia';

-- Add personal information fields
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS birthday DATE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ic_number TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS race TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS religion TEXT;

-- Add social, education, and emergency contact fields (stored as JSON arrays)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS social_media TEXT;       -- JSON array: [{platform, url}]
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS education TEXT;          -- JSON array: [{level, institution, year}]
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS emergency_contacts TEXT; -- JSON array: [{name, relationship, phone}]

-- Add employment fields
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_working_date DATE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS kwsp_number TEXT;

-- Add profile completion tracking
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT false;

-- Add comment to document the fields
COMMENT ON COLUMN public.profiles.user_type IS 'User type: staff, internship, or vendor';
COMMENT ON COLUMN public.profiles.address IS 'Street address';
COMMENT ON COLUMN public.profiles.city IS 'City';
COMMENT ON COLUMN public.profiles.state IS 'State/Province';
COMMENT ON COLUMN public.profiles.postal_code IS 'Postal/ZIP code';
COMMENT ON COLUMN public.profiles.country IS 'Country';
COMMENT ON COLUMN public.profiles.birthday IS 'Date of birth';
COMMENT ON COLUMN public.profiles.ic_number IS 'Identification number (IC/Passport)';
COMMENT ON COLUMN public.profiles.race IS 'Race/Ethnicity';
COMMENT ON COLUMN public.profiles.religion IS 'Religion';
COMMENT ON COLUMN public.profiles.social_media IS 'JSON array of social media entries: [{platform, url}]';
COMMENT ON COLUMN public.profiles.education IS 'JSON array of education entries: [{level, institution, year}]';
COMMENT ON COLUMN public.profiles.emergency_contacts IS 'JSON array of emergency contact entries: [{name, relationship, phone}]';
COMMENT ON COLUMN public.profiles.first_working_date IS 'First day of employment';
COMMENT ON COLUMN public.profiles.kwsp_number IS 'KWSP/EPF number';
COMMENT ON COLUMN public.profiles.profile_completed IS 'Whether user has completed all mandatory profile fields';

-- ============================================
-- UPDATE HANDLE NEW USER FUNCTION
-- ============================================
-- Update the function to include user_type from registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, first_name, last_name, role, user_type, is_active, profile_completed)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'customer'),
    COALESCE(NEW.raw_user_meta_data->>'user_type', 'staff'),
    true,
    false
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
