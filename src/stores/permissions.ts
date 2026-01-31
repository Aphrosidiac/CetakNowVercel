import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface Menu {
  id: string;
  name: string;
  title: string;
  icon: string | null;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface PositionPermission {
  id: string;
  position_id: string;
  menu_id: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  created_at: string;
  menu?: Menu;
}

export const usePermissionsStore = defineStore("permissions", () => {
  const menus = ref<Menu[]>([]);
  const positionPermissions = ref<PositionPermission[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchMenus() {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: fetchError } = await supabase
        .from("menus")
        .select("*")
        .order("sort_order");

      if (fetchError) throw fetchError;

      menus.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch menus";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchPositionPermissions(positionId: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: fetchError } = await supabase
        .from("position_permissions")
        .select("*, menu:menus(*)")
        .eq("position_id", positionId);

      if (fetchError) throw fetchError;

      positionPermissions.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch permissions";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function setPositionPermission(
    positionId: string,
    menuId: string,
    permissions: {
      can_view?: boolean;
      can_create?: boolean;
      can_edit?: boolean;
      can_delete?: boolean;
    }
  ) {
    try {
      loading.value = true;
      error.value = null;

      // Upsert permission
      const { data, error: upsertError } = await supabase
        .from("position_permissions")
        .upsert(
          {
            position_id: positionId,
            menu_id: menuId,
            ...permissions,
          },
          {
            onConflict: "position_id,menu_id",
          }
        )
        .select("*, menu:menus(*)")
        .single();

      if (upsertError) throw upsertError;

      // Update local state
      const index = positionPermissions.value.findIndex(
        (p) => p.position_id === positionId && p.menu_id === menuId
      );
      if (index !== -1) {
        positionPermissions.value[index] = data;
      } else {
        positionPermissions.value.push(data);
      }

      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to set permission";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function removePositionPermission(positionId: string, menuId: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("position_permissions")
        .delete()
        .eq("position_id", positionId)
        .eq("menu_id", menuId);

      if (deleteError) throw deleteError;

      positionPermissions.value = positionPermissions.value.filter(
        (p) => !(p.position_id === positionId && p.menu_id === menuId)
      );

      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to remove permission";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function bulkSetPermissions(
    positionId: string,
    permissions: Array<{
      menu_id: string;
      can_view: boolean;
      can_create: boolean;
      can_edit: boolean;
      can_delete: boolean;
    }>
  ) {
    try {
      loading.value = true;
      error.value = null;

      // Delete existing permissions for this position
      await supabase
        .from("position_permissions")
        .delete()
        .eq("position_id", positionId);

      // Insert new permissions
      if (permissions.length > 0) {
        const { error: insertError } = await supabase
          .from("position_permissions")
          .insert(
            permissions.map((p) => ({
              position_id: positionId,
              ...p,
            }))
          );

        if (insertError) throw insertError;
      }

      // Refresh permissions
      await fetchPositionPermissions(positionId);

      return { error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to set permissions";
      return { error: error.value };
    } finally {
      loading.value = false;
    }
  }

  function getPermissionForMenu(positionId: string, menuId: string) {
    return positionPermissions.value.find(
      (p) => p.position_id === positionId && p.menu_id === menuId
    );
  }

  return {
    menus,
    positionPermissions,
    loading,
    error,
    fetchMenus,
    fetchPositionPermissions,
    setPositionPermission,
    removePositionPermission,
    bulkSetPermissions,
    getPermissionForMenu,
  };
});
