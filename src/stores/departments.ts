import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface Department {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Position {
  id: string;
  department_id: string;
  name: string;
  description: string | null;
  level: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department?: Department;
}

export const useDepartmentsStore = defineStore("departments", () => {
  const departments = ref<Department[]>([]);
  const positions = ref<Position[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchDepartments() {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: fetchError } = await supabase
        .from("departments")
        .select("*")
        .order("name");

      if (fetchError) throw fetchError;

      departments.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch departments";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchPositions(departmentId?: string) {
    try {
      loading.value = true;
      error.value = null;

      let query = supabase
        .from("positions")
        .select("*, department:departments(*)");

      if (departmentId) {
        query = query.eq("department_id", departmentId);
      }

      const { data, error: fetchError } = await query.order("level", { ascending: false });

      if (fetchError) throw fetchError;

      positions.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch positions";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function createDepartment(name: string, description?: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: createError } = await supabase
        .from("departments")
        .insert({ name, description })
        .select()
        .single();

      if (createError) throw createError;

      departments.value.push(data);
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to create department";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updateDepartment(id: string, updates: Partial<Department>) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("departments")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (updateError) throw updateError;

      const index = departments.value.findIndex((d) => d.id === id);
      if (index !== -1) {
        departments.value[index] = data;
      }

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to update department";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function deleteDepartment(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("departments")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      departments.value = departments.value.filter((d) => d.id !== id);
      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to delete department";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function createPosition(
    departmentId: string,
    name: string,
    description?: string,
    level: number = 1
  ) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: createError } = await supabase
        .from("positions")
        .insert({
          department_id: departmentId,
          name,
          description,
          level,
        })
        .select("*, department:departments(*)")
        .single();

      if (createError) throw createError;

      positions.value.push(data);
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to create position";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updatePosition(id: string, updates: Partial<Position>) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("positions")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*, department:departments(*)")
        .single();

      if (updateError) throw updateError;

      const index = positions.value.findIndex((p) => p.id === id);
      if (index !== -1) {
        positions.value[index] = data;
      }

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to update position";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function deletePosition(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("positions")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      positions.value = positions.value.filter((p) => p.id !== id);
      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to delete position";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  function getDepartmentById(id: string) {
    return departments.value.find((d) => d.id === id);
  }

  function getPositionsByDepartment(departmentId: string) {
    return positions.value.filter((p) => p.department_id === departmentId);
  }

  return {
    departments,
    positions,
    loading,
    error,
    fetchDepartments,
    fetchPositions,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    createPosition,
    updatePosition,
    deletePosition,
    getDepartmentById,
    getPositionsByDepartment,
  };
});
