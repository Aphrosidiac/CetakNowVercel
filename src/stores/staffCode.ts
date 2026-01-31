import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export const useStaffCodeStore = defineStore("staffCode", () => {
  
  // Generate staff code format: DEPT12345 (department prefix + 5 random digits)
  async function generateStaffCode(departmentId: string): Promise<string> {
    // Get department prefix
    const { data: dept } = await supabase
      .from("departments")
      .select("code_prefix, name")
      .eq("id", departmentId)
      .single();

    let prefix = "STAFF";
    if (dept) {
      prefix = dept.code_prefix || dept.name.substring(0, 4).toUpperCase();
    }

    // Generate unique code
    let isUnique = false;
    let staffCode = "";
    let attempts = 0;
    const maxAttempts = 10;

    while (!isUnique && attempts < maxAttempts) {
      // Generate 5 random digits
      const randomDigits = String(Math.floor(10000 + Math.random() * 90000));
      staffCode = `${prefix}${randomDigits}`;

      // Check if code already exists
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("staff_code", staffCode)
        .limit(1);

      if (!existing || existing.length === 0) {
        isUnique = true;
      }
      attempts++;
    }

    if (!isUnique) {
      throw new Error("Failed to generate unique staff code");
    }

    return staffCode;
  }

  // Assign staff code to a user
  async function assignStaffCode(userId: string, departmentId: string) {
    try {
      // Check if user already has a staff code
      const { data: profile } = await supabase
        .from("profiles")
        .select("staff_code")
        .eq("id", userId)
        .single();

      if (profile?.staff_code) {
        return { staffCode: profile.staff_code, error: null };
      }

      // Generate new staff code
      const staffCode = await generateStaffCode(departmentId);

      // Update profile with staff code
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ staff_code: staffCode })
        .eq("id", userId);

      if (updateError) throw updateError;

      return { staffCode, error: null };
    } catch (err) {
      return { 
        staffCode: null, 
        error: err instanceof Error ? err.message : "Failed to assign staff code" 
      };
    }
  }

  // Regenerate staff code (admin function)
  async function regenerateStaffCode(userId: string, departmentId: string) {
    try {
      const staffCode = await generateStaffCode(departmentId);

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ staff_code: staffCode })
        .eq("id", userId);

      if (updateError) throw updateError;

      return { staffCode, error: null };
    } catch (err) {
      return { 
        staffCode: null, 
        error: err instanceof Error ? err.message : "Failed to regenerate staff code" 
      };
    }
  }

  return {
    generateStaffCode,
    assignStaffCode,
    regenerateStaffCode,
  };
});
