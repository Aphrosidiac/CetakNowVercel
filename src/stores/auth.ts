import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import type { User, Session } from "@supabase/supabase-js";

export interface Profile {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: string;
  user_type: "staff" | "internship" | "vendor" | null;
  is_active: boolean;
  department_id: string | null;
  position_id: string | null;
  // Additional personal information
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  birthday: string | null;
  ic_number: string | null;
  race: string | null;
  religion: string | null;
  social_media: string | null;      // JSON array of social media entries
  education: string | null;          // JSON array of education entries
  emergency_contacts: string | null; // JSON array of emergency contact entries
  first_working_date: string | null;
  kwsp_number: string | null;
  staff_code: string | null;
  profile_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserMenu {
  id: string;
  name: string;
  title: string;
  icon: string | null;
  parent_id: string | null;
  sort_order: number;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<User | null>(null);
  const session = ref<Session | null>(null);
  const profile = ref<Profile | null>(null);
  const loading = ref(true);
  const error = ref<string | null>(null);

  const userMenus = ref<UserMenu[]>([]);
  const userDepartmentName = ref<string | null>(null); // For department-based menu access

  // Impersonation state
  const isImpersonating = ref(false);
  const originalAdminProfile = ref<Profile | null>(null);
  const impersonatedProfile = ref<Profile | null>(null);

  const isAuthenticated = computed(() => !!user.value);

  // isAdmin checks the CURRENT profile (impersonated or real)
  // This is used for menu visibility - shows menus based on who you're viewing as
  const isAdmin = computed(() => profile.value?.role === "admin");

  // isRealAdmin checks if the actual logged-in user is admin (ignores impersonation)
  // This is used for features that should always be available to admins (like the back button)
  const isRealAdmin = computed(() => {
    if (isImpersonating.value && originalAdminProfile.value) {
      return originalAdminProfile.value.role === "admin";
    }
    return profile.value?.role === "admin";
  });

  // For actual role checks (non-admin features), use the current profile
  const currentRole = computed(() => profile.value?.role || "");
  const isManager = computed(() => profile.value?.role === "manager" || isAdmin.value);
  const fullName = computed(() => {
    if (!profile.value) return "";
    const { first_name, last_name } = profile.value;
    return [first_name, last_name].filter(Boolean).join(" ") || profile.value.email;
  });

  // Check if profile is complete (all mandatory fields filled)
  const isProfileComplete = computed(() => {
    if (!profile.value) return false;

    const p = profile.value;

    // Check basic required fields
    if (!p.first_name || !p.last_name || !p.phone || !p.avatar_url) return false;
    if (!p.ic_number || !p.birthday || !p.race || !p.religion) return false;

    // Check address fields
    if (!p.address || !p.city || !p.state || !p.postal_code || !p.country) return false;

    // Check social media (at least one entry)
    if (!p.social_media) return false;
    try {
      const socialMedia = JSON.parse(p.social_media);
      if (!Array.isArray(socialMedia) || socialMedia.length === 0) return false;
    } catch { return false; }

    // Check education (at least one entry)
    if (!p.education) return false;
    try {
      const education = JSON.parse(p.education);
      if (!Array.isArray(education) || education.length === 0) return false;
    } catch { return false; }

    // Check emergency contacts (at least one entry)
    if (!p.emergency_contacts) return false;
    try {
      const contacts = JSON.parse(p.emergency_contacts);
      if (!Array.isArray(contacts) || contacts.length === 0) return false;
    } catch { return false; }

    // Check employment (first working date required, KWSP optional)
    if (!p.first_working_date) return false;

    return true;
  });

  async function initialize() {
    try {
      loading.value = true;

      // Get initial session
      const { data: { session: initialSession }, error: sessionError } = await supabase.auth.getSession();
      
      // If there's an error getting session, clear everything
      if (sessionError) {
        console.error("Session error:", sessionError);
        session.value = null;
        user.value = null;
        profile.value = null;
        userMenus.value = [];
        loading.value = false;
        return;
      }

      session.value = initialSession;
      user.value = initialSession?.user ?? null;

      if (user.value) {
        // Check if there's an impersonation state to restore BEFORE fetching profile
        const storedImpersonation = sessionStorage.getItem("impersonation");

        if (storedImpersonation) {
          // Restore impersonation state
          restoreImpersonationState();
        } else {
          // No impersonation, fetch real profile
          try {
            await fetchProfile();
          } catch (profileError) {
            console.error("Failed to fetch profile:", profileError);
            // If profile fetch fails, clear session
            session.value = null;
            user.value = null;
            profile.value = null;
          }
        }
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (event, newSession) => {
        console.log("Auth state changed:", event);
        
        // Auth state changed
        session.value = newSession;
        user.value = newSession?.user ?? null;

        if (event === "TOKEN_REFRESHED") {
          // Token refreshed successfully
          console.log("Token refreshed");
        }

        if (event === "SIGNED_OUT" || !newSession) {
          profile.value = null;
          userMenus.value = [];
          // Clear impersonation on sign out
          isImpersonating.value = false;
          originalAdminProfile.value = null;
          impersonatedProfile.value = null;
          sessionStorage.removeItem("impersonation");
        } else if (user.value && !isImpersonating.value) {
          try {
            await fetchProfile();
          } catch (err) {
            console.error("Failed to fetch profile on auth change:", err);
          }
        }
      });

      // Handle tab visibility change - verify session and refresh if needed
      document.addEventListener("visibilitychange", async () => {
        if (document.visibilityState === "visible") {
          console.log("Tab visible - checking session...");
          
          try {
            // First, check if we have a valid session
            const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
            
            if (sessionError || !currentSession) {
              console.log("No valid session found, redirecting to login");
              session.value = null;
              user.value = null;
              profile.value = null;
              userMenus.value = [];
              window.location.href = "/login";
              return;
            }
            
            // Session exists, update our state
            session.value = currentSession;
            user.value = currentSession.user;
            
            // Refresh profile if not impersonating
            if (user.value && !isImpersonating.value) {
              await fetchProfile();
            }
          } catch (err) {
            console.error("Error checking session on visibility change:", err);
            // On error, redirect to login to be safe
            window.location.href = "/login";
          }
        }
      });

      // Periodic session check every 5 minutes to prevent stale sessions
      setInterval(async () => {
        if (user.value) {
          try {
            const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
            if (sessionError || !currentSession) {
              console.log("Session expired during periodic check");
              session.value = null;
              user.value = null;
              profile.value = null;
              userMenus.value = [];
              window.location.href = "/login";
            }
          } catch (err) {
            console.error("Error during periodic session check:", err);
          }
        }
      }, 5 * 60 * 1000); // 5 minutes

    } catch (err) {
      // Ignore AbortError - these are expected when requests are cancelled
      if (err instanceof Error && err.name === 'AbortError') {
        console.log("Auth initialization aborted (this is normal during navigation)");
        return;
      }
      
      console.error("Initialize error:", err);
      error.value = err instanceof Error ? err.message : "Failed to initialize auth";
      // Clear everything on initialization error
      session.value = null;
      user.value = null;
      profile.value = null;
    } finally {
      loading.value = false;
    }
  }

  async function refreshSession() {
    try {
      const { data: { session: refreshedSession }, error: refreshError } = await supabase.auth.refreshSession();

      if (refreshError || !refreshedSession) {
        // Session expired or refresh failed - redirecting to login
        session.value = null;
        user.value = null;
        profile.value = null;
        userMenus.value = [];
        window.location.href = "/login";
        return false;
      }

      session.value = refreshedSession;
      user.value = refreshedSession.user;
      // Session refreshed successfully
      return true;
    } catch (err) {
      console.error("Error refreshing session:", err);
      // On any error, redirect to login
      session.value = null;
      user.value = null;
      profile.value = null;
      window.location.href = "/login";
      return false;
    }
  }

  // Check if session is valid - call this before API requests
  async function ensureValidSession(): Promise<boolean> {
    const { data: { session: currentSession } } = await supabase.auth.getSession();
    if (!currentSession) {
      window.location.href = "/login";
      return false;
    }
    return true;
  }

  async function fetchProfile() {
    if (!user.value) return;

    try {
      const { data, error: fetchError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.value.id)
        .single();

      if (fetchError) throw fetchError;
      profile.value = data;

      // Fetch user menus based on permissions
      await fetchUserMenus();

      // Fetch departments for menu filtering (department-based access)
      try {
        const { useDepartmentsStore } = await import("./departments");
        const departmentsStore = useDepartmentsStore();
        await departmentsStore.fetchDepartments();

        // Set user's department name for quick access in canAccess
        if (profile.value?.department_id) {
          const userDept = departmentsStore.departments.find(
            (d) => d.id === profile.value?.department_id
          );
          userDepartmentName.value = userDept?.name || null;
        }
      } catch (err) {
        console.error("Error fetching departments:", err);
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
    }
  }

  async function fetchUserMenus() {
    if (!user.value) return;

    try {
      const { data, error: fetchError } = await supabase
        .rpc("get_user_menus", { user_id: user.value.id });

      if (fetchError) throw fetchError;
      userMenus.value = data || [];
    } catch (err) {
      console.error("Error fetching user menus:", err);
      // Fallback: if RPC doesn't exist yet, set empty array
      userMenus.value = [];
    }
  }

  function canAccess(menuName: string): boolean {
    // Admin can access everything
    if (isAdmin.value) return true;

    // Profile, dashboard, and machine update (QR scan) always accessible
    if (menuName === "profile" || menuName === "dashboard" || menuName === "machine_update") return true;

    // Production department members can access all production pages
    const productionPages = [
      "machine_status",
      "machine_label",
      "job_list",
      "job_create",
      "job_edit",
      "machine_areas",
      "monitoring",
      "stock_management",
      "stock_entry",
      "stock_label",
      "stock_history",
      "suppliers",
    ];

    if (productionPages.includes(menuName) && profile.value?.department_id) {
      // Check if user is in Production department using the stored department name
      if (userDepartmentName.value?.toLowerCase() === "production") {
        return true;
      }
    }

    // Sales department members can access all POS pages
    const posPages = [
      "pos_terminal",
      "pos_sales",
      "pos_transaction_detail",
      "pos_daily_summary",
      "pos_settings",
    ];

    if (posPages.includes(menuName) && profile.value?.department_id) {
      // Check if user is in Sales department
      if (userDepartmentName.value?.toLowerCase() === "sales") {
        return true;
      }
    }

    // Sales department members can access all Sales pages
    const salesPages = [
      "sales_dashboard",
      "sales_invoices",
      "sales_invoice_create",
      "sales_invoice_view",
      "sales_invoice_edit",
    ];

    if (salesPages.includes(menuName) && profile.value?.department_id) {
      // Check if user is in Sales department
      if (userDepartmentName.value?.toLowerCase() === "sales") {
        return true;
      }
    }

    // Design department members can access all Design pages
    const designPages = [
      "design_dashboard",
      "design_jobs",
      "design_my_jobs",
    ];

    if (designPages.includes(menuName) && profile.value?.department_id) {
      // Check if user is in Design department
      if (userDepartmentName.value?.toLowerCase() === "design") {
        return true;
      }
    }

    // Human Resources department members can access all HR pages
    const hrPages = [
      "hr_dashboard",
      "hr_leave_management",
      "hr_ot_management",
      "hr_benefits_management",
      "hr_staff_balances",
      "hr_calendar_management",
    ];

    if (hrPages.includes(menuName) && profile.value?.department_id) {
      // Check if user is in Human Resources department
      if (userDepartmentName.value?.toLowerCase() === "human resources") {
        return true;
      }
    }

    // Staff section pages are accessible to all authenticated users
    const staffPages = [
      "staff_id_card",
      "staff_my_claims",
      "staff_my_benefits",
      "staff_my_leave",
      "staff_my_overtime",
      "staff_calendar",
      "staff_attendance",
    ];

    if (staffPages.includes(menuName)) {
      return true;
    }

    // Check user menus
    const menu = userMenus.value.find((m) => m.name === menuName);
    return menu?.can_view ?? false;
  }

  function getPermission(menuName: string) {
    if (isAdmin.value) {
      return { can_view: true, can_create: true, can_edit: true, can_delete: true };
    }
    const menu = userMenus.value.find((m) => m.name === menuName);
    return {
      can_view: menu?.can_view ?? false,
      can_create: menu?.can_create ?? false,
      can_edit: menu?.can_edit ?? false,
      can_delete: menu?.can_delete ?? false,
    };
  }

  async function signUp(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    userType: "staff" | "internship" | "vendor" = "staff"
  ) {
    try {
      loading.value = true;
      error.value = null;

      // Map user_type to role
      const roleMap: Record<string, string> = {
        staff: "staff",
        internship: "internship",
        vendor: "vendor",
      };
      const role = roleMap[userType] || "staff";

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            user_type: userType,
            role: role,
          },
        },
      });

      if (signUpError) throw signUpError;

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Sign up failed";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function signIn(email: string, password: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) throw signInError;

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Sign in failed";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function signOut() {
    try {
      loading.value = true;
      error.value = null;

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;

      user.value = null;
      session.value = null;
      profile.value = null;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Sign out failed";
    } finally {
      loading.value = false;
    }
  }

  async function updateProfile(updates: Partial<Profile>) {
    if (!user.value) return { error: "Not authenticated" };

    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.value.id)
        .select()
        .single();

      if (updateError) throw updateError;

      profile.value = data;
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Update failed";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function uploadAvatar(file: File) {
    if (!user.value) return { error: "Not authenticated" };

    try {
      loading.value = true;
      error.value = null;

      const fileExt = file.name.split(".").pop();
      const fileName = `${user.value.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      // Upload file to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      // Update profile with new avatar URL
      await updateProfile({ avatar_url: publicUrl });

      return { url: publicUrl, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Upload failed";
      return { url: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updatePassword(newPassword: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Password update failed";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function resetPassword(email: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (resetError) throw resetError;

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Password reset failed";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  // Impersonation functions - allows admin to view app as another user
  async function impersonateUser(targetUserId: string) {
    // Only real admins can impersonate (check original profile, not impersonated)
    if (!isRealAdmin.value || !profile.value) {
      return { error: "Only admins can impersonate users" };
    }

    // Can't impersonate yourself
    if (profile.value.id === targetUserId) {
      return { error: "Cannot impersonate yourself" };
    }

    try {
      // Fetch the target user's profile
      const { data: targetProfile, error: fetchError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", targetUserId)
        .single();

      if (fetchError) throw fetchError;
      if (!targetProfile) throw new Error("User not found");

      // Store original admin profile
      originalAdminProfile.value = { ...profile.value };

      // Switch to impersonated profile
      impersonatedProfile.value = targetProfile;
      profile.value = targetProfile;
      isImpersonating.value = true;

      // Store in sessionStorage so it persists across page refreshes
      sessionStorage.setItem("impersonation", JSON.stringify({
        originalAdminProfile: originalAdminProfile.value,
        impersonatedProfile: impersonatedProfile.value,
      }));

      return { data: targetProfile, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Failed to impersonate user" };
    }
  }

  function stopImpersonating() {
    if (!isImpersonating.value || !originalAdminProfile.value) return;

    // Restore original admin profile
    profile.value = originalAdminProfile.value;

    // Clear impersonation state
    isImpersonating.value = false;
    originalAdminProfile.value = null;
    impersonatedProfile.value = null;

    // Clear from sessionStorage
    sessionStorage.removeItem("impersonation");
  }

  function restoreImpersonationState() {
    const stored = sessionStorage.getItem("impersonation");
    if (stored) {
      try {
        const { originalAdminProfile: storedAdmin, impersonatedProfile: storedImpersonated } = JSON.parse(stored);
        if (storedAdmin && storedImpersonated) {
          originalAdminProfile.value = storedAdmin;
          impersonatedProfile.value = storedImpersonated;
          profile.value = storedImpersonated;
          isImpersonating.value = true;
        }
      } catch {
        sessionStorage.removeItem("impersonation");
      }
    }
  }

  return {
    user,
    session,
    profile,
    userMenus,
    userDepartmentName,
    loading,
    error,
    isAuthenticated,
    isAdmin,
    isRealAdmin,
    isManager,
    isProfileComplete,
    fullName,
    currentRole,
    isImpersonating,
    originalAdminProfile,
    impersonatedProfile,
    initialize,
    fetchProfile,
    fetchUserMenus,
    canAccess,
    getPermission,
    signUp,
    signIn,
    signOut,
    updateProfile,
    uploadAvatar,
    updatePassword,
    resetPassword,
    refreshSession,
    ensureValidSession,
    impersonateUser,
    stopImpersonating,
    restoreImpersonationState,
  };
});
