import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface Role {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const useRolesStore = defineStore("roles", () => {
  const roles = ref<Role[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchRoles() {
    try {
      loading.value = true;
      error.value = null;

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
    } finally {
      loading.value = false;
    }
  }

  async function createRole(name: string, description?: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: createError } = await supabase
        .from("roles")
        .insert({ name, description })
        .select()
        .single();

      if (createError) throw createError;

      roles.value.push(data);
      // Sort by name
      roles.value.sort((a, b) => a.name.localeCompare(b.name));
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to create role";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updateRole(id: string, updates: Partial<Role>) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("roles")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (updateError) throw updateError;

      const index = roles.value.findIndex((r) => r.id === id);
      if (index !== -1) {
        roles.value[index] = data;
      }
      // Re-sort by name
      roles.value.sort((a, b) => a.name.localeCompare(b.name));

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to update role";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function deleteRole(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("roles")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      roles.value = roles.value.filter((r) => r.id !== id);
      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to delete role";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  function getRoleById(id: string) {
    return roles.value.find((r) => r.id === id);
  }

  function getRoleByName(name: string) {
    return roles.value.find((r) => r.name.toLowerCase() === name.toLowerCase());
  }

  return {
    roles,
    loading,
    error,
    fetchRoles,
    createRole,
    updateRole,
    deleteRole,
    getRoleById,
    getRoleByName,
  };
});
