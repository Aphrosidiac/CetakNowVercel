import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";
import type { Profile } from "./auth";


export interface Role {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface CreateUserData {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
  role: string;
}

export interface UpdateUserData {
  first_name?: string;
  last_name?: string;
  phone?: string;
  role?: string;
  is_active?: boolean;
  department_id?: string | null;
  position_id?: string | null;
  // Extended profile fields
  user_type?: "staff" | "internship" | "vendor";
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
  birthday?: string | null;
  ic_number?: string | null;
  race?: string | null;
  religion?: string | null;
  first_working_date?: string | null;
  kwsp_number?: string | null;
  // JSON fields (stored as strings)
  education?: string | null;
  emergency_contacts?: string | null;
  social_media?: string | null;
}

export const useUsersStore = defineStore("users", () => {
  const users = ref<Profile[]>([]);
  const roles = ref<Role[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchUsers() {
    try {
      loading.value = true;
      error.value = null;

      console.log("Fetching users/profiles...");
      const { data, error: fetchError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      console.log("Users fetch result:", { data, error: fetchError });
      if (fetchError) throw fetchError;

      users.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch users";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchRoles() {
    try {
      const { data, error: fetchError } = await supabase
        .from("roles")
        .select("*")
        .order("name");

      if (fetchError) throw fetchError;

      roles.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch roles";
      return { data: null, error: error.value };
    }
  }

  async function createUser(userData: CreateUserData) {
    try {
      loading.value = true;
      error.value = null;

      // Use signUp to create user (they will need to verify email)
      // Note: For admin-created users, consider using Supabase Dashboard or invite flow
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: userData.email,
        password: userData.password,
        options: {
          data: {
            first_name: userData.first_name,
            last_name: userData.last_name,
            role: userData.role,
          },
        },
      });

      if (authError) throw authError;

      // Update the profile with additional data if user was created
      if (authData.user) {
        // Wait a moment for the trigger to create the profile
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const { error: updateError } = await supabase
          .from("profiles")
          .update({
            phone: userData.phone,
            role: userData.role,
          })
          .eq("id", authData.user.id);

        if (updateError) console.warn("Profile update warning:", updateError);
      }

      await fetchUsers();
      return { data: authData, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to create user";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updateUser(userId: string, userData: UpdateUserData) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          ...userData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId)
        .select()
        .single();

      if (updateError) throw updateError;

      // Update local state
      const index = users.value.findIndex((u) => u.id === userId);
      if (index !== -1) {
        users.value[index] = data;
      }

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to update user";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function deleteUser(userId: string) {
    try {
      loading.value = true;
      error.value = null;

      // Soft delete: deactivate user
      // Hard delete from auth.users requires service role key (use Supabase Dashboard)
      const { error: deleteError } = await supabase
        .from("profiles")
        .update({
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId);

      if (deleteError) throw deleteError;

      // Remove from local state
      users.value = users.value.filter((u) => u.id !== userId);

      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to delete user";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function toggleUserStatus(userId: string, isActive: boolean) {
    return updateUser(userId, { is_active: isActive });
  }

  async function updateUserRole(userId: string, role: string) {
    return updateUser(userId, { role });
  }

  function getUserById(userId: string) {
    return users.value.find((u) => u.id === userId);
  }

  async function updateUserPassword(userId: string, newPassword: string) {
    try {
      loading.value = true;
      error.value = null;

      // Admin password update requires service role key
      // Use password reset email instead
      const user = users.value.find(u => u.id === userId);
      if (!user?.email) {
        throw new Error("User email not found");
      }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (resetError) throw resetError;

      return { error: null, message: "Password reset email sent" };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to update password";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function sendPasswordResetEmail(email: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (resetError) throw resetError;

      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to send reset email";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  return {
    users,
    roles,
    loading,
    error,
    fetchUsers,
    fetchRoles,
    createUser,
    updateUser,
    deleteUser,
    toggleUserStatus,
    updateUserRole,
    getUserById,
    updateUserPassword,
    sendPasswordResetEmail,
  };
});
