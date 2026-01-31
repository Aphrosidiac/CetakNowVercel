<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useDepartmentsStore, type Position } from "@/stores/departments";
import { usePermissionsStore, type Menu } from "@/stores/permissions";
import Button from "@/components/Base/Button";
import { FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const departmentsStore = useDepartmentsStore();
const permissionsStore = usePermissionsStore();

const selectedDepartment = ref("");
const selectedPosition = ref("");
const formSuccess = ref("");
const formError = ref("");
const isSaving = ref(false);

// Local permissions state for editing
const localPermissions = ref<
  Record<string, { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean }>
>({});

const filteredPositions = computed(() => {
  if (!selectedDepartment.value) return [];
  return departmentsStore.positions.filter((p) => p.department_id === selectedDepartment.value);
});

const selectedPositionData = computed(() => {
  return departmentsStore.positions.find((p) => p.id === selectedPosition.value);
});

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to tab to ensure fresh data
    await departmentsStore.fetchDepartments();
    await departmentsStore.fetchPositions();
    await permissionsStore.fetchMenus();
  }
};

onMounted(async () => {
  await departmentsStore.fetchDepartments();
  await departmentsStore.fetchPositions();
  await permissionsStore.fetchMenus();
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  // Clean up event listener
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

// Watch for position changes to load permissions
watch(selectedPosition, async (positionId) => {
  if (positionId) {
    await permissionsStore.fetchPositionPermissions(positionId);
    
    // Initialize local permissions
    localPermissions.value = {};
    for (const menu of permissionsStore.menus) {
      const existing = permissionsStore.positionPermissions.find((p) => p.menu_id === menu.id);
      localPermissions.value[menu.id] = {
        can_view: existing?.can_view ?? false,
        can_create: existing?.can_create ?? false,
        can_edit: existing?.can_edit ?? false,
        can_delete: existing?.can_delete ?? false,
      };
    }
  } else {
    localPermissions.value = {};
  }
});

const togglePermission = (menuId: string, permission: "can_view" | "can_create" | "can_edit" | "can_delete") => {
  if (!localPermissions.value[menuId]) {
    localPermissions.value[menuId] = { can_view: false, can_create: false, can_edit: false, can_delete: false };
  }
  localPermissions.value[menuId][permission] = !localPermissions.value[menuId][permission];
  
  // If removing view, remove all other permissions
  if (permission === "can_view" && !localPermissions.value[menuId].can_view) {
    localPermissions.value[menuId].can_create = false;
    localPermissions.value[menuId].can_edit = false;
    localPermissions.value[menuId].can_delete = false;
  }
};

const toggleAllView = (menuId: string) => {
  const current = localPermissions.value[menuId];
  const allChecked = current?.can_view && current?.can_create && current?.can_edit && current?.can_delete;
  
  localPermissions.value[menuId] = {
    can_view: !allChecked,
    can_create: !allChecked,
    can_edit: !allChecked,
    can_delete: !allChecked,
  };
};

const savePermissions = async () => {
  if (!selectedPosition.value) return;
  
  isSaving.value = true;
  formError.value = "";
  
  try {
    const permissions = Object.entries(localPermissions.value)
      .filter(([_, perms]) => perms.can_view) // Only save if can_view is true
      .map(([menuId, perms]) => ({
        menu_id: menuId,
        ...perms,
      }));
    
    const { error } = await permissionsStore.bulkSetPermissions(selectedPosition.value, permissions);
    
    if (error) {
      formError.value = error;
    } else {
      formSuccess.value = "Permissions saved successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } catch (err) {
    formError.value = "Failed to save permissions";
  } finally {
    isSaving.value = false;
  }
};

const getMenuIcon = (menu: Menu) => {
  return (menu.icon || "Circle") as any;
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Permission Management</h2>
    </div>

    <!-- Success/Error Alerts -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>
    <Alert v-if="formError" variant="soft-danger" class="mt-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
    </Alert>

    <!-- Selection Box -->
    <div class="box p-5 mt-5">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <FormLabel>Select Department</FormLabel>
          <select
            v-model="selectedDepartment"
            class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
            @change="selectedPosition = ''"
          >
            <option value="">-- Select Department --</option>
            <option v-for="dept in departmentsStore.departments" :key="dept.id" :value="dept.id">
              {{ dept.name }}
            </option>
          </select>
        </div>
        <div>
          <FormLabel>Select Position</FormLabel>
          <select
            v-model="selectedPosition"
            class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
            :disabled="!selectedDepartment"
          >
            <option value="">-- Select Position --</option>
            <option v-for="pos in filteredPositions" :key="pos.id" :value="pos.id">
              {{ pos.name }} (Level {{ pos.level }})
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- Permissions Table -->
    <div v-if="selectedPosition" class="box mt-5">
      <div class="flex items-center justify-between p-5 border-b border-slate-200 dark:border-darkmode-400">
        <div>
          <h3 class="text-base font-medium">
            Permissions for: {{ selectedPositionData?.name }}
          </h3>
          <p class="text-sm text-slate-500">
            {{ selectedPositionData?.department?.name }} - Level {{ selectedPositionData?.level }}
          </p>
        </div>
        <Button variant="primary" :disabled="isSaving" @click="savePermissions">
          <Lucide v-if="isSaving" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          {{ isSaving ? 'Saving...' : 'Save Permissions' }}
        </Button>
      </div>

      <div class="p-5 overflow-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-slate-100 dark:bg-darkmode-400">
              <th class="px-5 py-3 font-medium">Menu / Module</th>
              <th class="px-5 py-3 font-medium text-center">View</th>
              <th class="px-5 py-3 font-medium text-center">Create</th>
              <th class="px-5 py-3 font-medium text-center">Edit</th>
              <th class="px-5 py-3 font-medium text-center">Delete</th>
              <th class="px-5 py-3 font-medium text-center">All</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="menu in permissionsStore.menus"
              :key="menu.id"
              class="border-b border-slate-200 dark:border-darkmode-400"
            >
              <td class="px-5 py-4">
                <div class="flex items-center">
                  <Lucide :icon="getMenuIcon(menu) as any" class="w-4 h-4 mr-2 text-slate-500" />
                  <span class="font-medium">{{ menu.title }}</span>
                </div>
              </td>
              <td class="px-5 py-4 text-center">
                <input
                  type="checkbox"
                  :checked="localPermissions[menu.id]?.can_view"
                  class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary"
                  @change="togglePermission(menu.id, 'can_view')"
                />
              </td>
              <td class="px-5 py-4 text-center">
                <input
                  type="checkbox"
                  :checked="localPermissions[menu.id]?.can_create"
                  :disabled="!localPermissions[menu.id]?.can_view"
                  class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary disabled:opacity-50"
                  @change="togglePermission(menu.id, 'can_create')"
                />
              </td>
              <td class="px-5 py-4 text-center">
                <input
                  type="checkbox"
                  :checked="localPermissions[menu.id]?.can_edit"
                  :disabled="!localPermissions[menu.id]?.can_view"
                  class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary disabled:opacity-50"
                  @change="togglePermission(menu.id, 'can_edit')"
                />
              </td>
              <td class="px-5 py-4 text-center">
                <input
                  type="checkbox"
                  :checked="localPermissions[menu.id]?.can_delete"
                  :disabled="!localPermissions[menu.id]?.can_view"
                  class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary disabled:opacity-50"
                  @change="togglePermission(menu.id, 'can_delete')"
                />
              </td>
              <td class="px-5 py-4 text-center">
                <button
                  class="text-primary hover:text-primary/80 text-sm font-medium"
                  @click="toggleAllView(menu.id)"
                >
                  Toggle All
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- No Selection Message -->
    <div v-else class="box mt-5 p-10 text-center">
      <Lucide icon="Shield" class="w-16 h-16 mx-auto text-slate-300 mb-4" />
      <h3 class="text-lg font-medium text-slate-500">Select a Position</h3>
      <p class="text-slate-400 mt-2">
        Choose a department and position to manage their access permissions
      </p>
    </div>
  </div>
</template>
