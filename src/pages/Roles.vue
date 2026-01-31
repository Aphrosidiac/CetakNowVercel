<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRolesStore, type Role } from "@/stores/roles";
import { useUsersStore } from "@/stores/users";
import type { Profile } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const rolesStore = useRolesStore();
const usersStore = useUsersStore();

const searchQuery = ref("");

// Role form
const showRoleModal = ref(false);
const editingRole = ref<Role | null>(null);
const roleForm = ref({ name: "", description: "" });

// Delete confirmation
const showDeleteModal = ref(false);
const deleteItem = ref<Role | null>(null);

// User assignment
const showUsersModal = ref(false);
const selectedRole = ref<Role | null>(null);
const roleUsers = ref<Profile[]>([]);
const availableUsers = ref<Profile[]>([]);
const userSearchQuery = ref("");
const assigningUser = ref(false);

const formError = ref("");
const formSuccess = ref("");

// Protected roles that cannot be deleted
const protectedRoles = ["admin", "manager", "staff", "internship", "vendor"];

const filteredRoles = computed(() => {
  if (!searchQuery.value) return rolesStore.roles;
  const query = searchQuery.value.toLowerCase();
  return rolesStore.roles.filter(
    (r) => r.name.toLowerCase().includes(query) || r.description?.toLowerCase().includes(query)
  );
});

const filteredAvailableUsers = computed(() => {
  if (!userSearchQuery.value) return availableUsers.value;
  const query = userSearchQuery.value.toLowerCase();
  return availableUsers.value.filter(
    (u) =>
      u.email.toLowerCase().includes(query) ||
      u.first_name?.toLowerCase().includes(query) ||
      u.last_name?.toLowerCase().includes(query)
  );
});

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    await rolesStore.fetchRoles();
    await usersStore.fetchUsers();
  }
};

onMounted(async () => {
  await rolesStore.fetchRoles();
  await usersStore.fetchUsers();
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

// Role handlers
const openAddRoleModal = () => {
  editingRole.value = null;
  roleForm.value = { name: "", description: "" };
  formError.value = "";
  showRoleModal.value = true;
};

const openEditRoleModal = (role: Role) => {
  editingRole.value = role;
  roleForm.value = { name: role.name, description: role.description || "" };
  formError.value = "";
  showRoleModal.value = true;
};

const handleSaveRole = async () => {
  formError.value = "";
  if (!roleForm.value.name) {
    formError.value = "Role name is required";
    return;
  }

  // Validate role name format (lowercase, no spaces)
  const roleName = roleForm.value.name.toLowerCase().replace(/\s+/g, "_");

  if (editingRole.value) {
    const { error } = await rolesStore.updateRole(editingRole.value.id, {
      name: roleName,
      description: roleForm.value.description,
    });
    if (error) {
      formError.value = error;
    } else {
      showRoleModal.value = false;
      formSuccess.value = "Role updated successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await rolesStore.createRole(roleName, roleForm.value.description);
    if (error) {
      formError.value = error;
    } else {
      showRoleModal.value = false;
      formSuccess.value = "Role created successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

// Delete handlers
const openDeleteModal = (item: Role) => {
  if (protectedRoles.includes(item.name.toLowerCase())) {
    formError.value = `Cannot delete protected role: ${item.name}`;
    setTimeout(() => (formError.value = ""), 3000);
    return;
  }
  deleteItem.value = item;
  showDeleteModal.value = true;
};

const handleDelete = async () => {
  if (!deleteItem.value) return;

  const { error } = await rolesStore.deleteRole(deleteItem.value.id);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Role deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  showDeleteModal.value = false;
};

// User assignment handlers
const openUsersModal = async (role: Role) => {
  selectedRole.value = role;
  userSearchQuery.value = "";
  
  // Get users with this role
  roleUsers.value = usersStore.users.filter(u => u.role === role.name);
  
  // Get users with different roles (available to reassign)
  availableUsers.value = usersStore.users.filter(u => u.role !== role.name);
  
  showUsersModal.value = true;
};

const assignUserToRole = async (user: Profile) => {
  if (!selectedRole.value) return;
  assigningUser.value = true;
  
  const { error } = await usersStore.updateUser(user.id, {
    role: selectedRole.value.name,
  });
  
  if (error) {
    formError.value = error;
  } else {
    // Update local lists
    roleUsers.value.push({ ...user, role: selectedRole.value.name });
    availableUsers.value = availableUsers.value.filter(u => u.id !== user.id);
    formSuccess.value = `${user.first_name || user.email} assigned to ${selectedRole.value.name}`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  assigningUser.value = false;
};

const removeUserFromRole = async (user: Profile) => {
  assigningUser.value = true;
  
  // Assign to default "staff" role
  const { error } = await usersStore.updateUser(user.id, {
    role: "staff",
  });
  
  if (error) {
    formError.value = error;
  } else {
    // Update local lists
    availableUsers.value.push({ ...user, role: "staff" });
    roleUsers.value = roleUsers.value.filter(u => u.id !== user.id);
    formSuccess.value = `${user.first_name || user.email} role changed to staff`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  assigningUser.value = false;
};

const getUserAvatar = (user: Profile) => {
  return user.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent((user.first_name || '') + ' ' + (user.last_name || ''))}&background=random`;
};

const getRoleUserCount = (roleName: string) => {
  return usersStore.users.filter(u => u.role === roleName).length;
};

const isProtectedRole = (roleName: string) => {
  return protectedRoles.includes(roleName.toLowerCase());
};

const getRoleBadgeClass = (roleName: string) => {
  switch (roleName.toLowerCase()) {
    case "admin":
      return "bg-danger/20 text-danger";
    case "manager":
      return "bg-warning/20 text-warning";
    case "staff":
      return "bg-primary/20 text-primary";
    case "internship":
      return "bg-info/20 text-info";
    case "vendor":
      return "bg-success/20 text-success";
    default:
      return "bg-slate-200 text-slate-600 dark:bg-darkmode-400 dark:text-slate-300";
  }
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Roles</h2>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Error Alert -->
    <Alert v-if="formError && !showRoleModal && !showDeleteModal" variant="soft-danger" class="mt-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
    </Alert>

    <!-- Main Content -->
    <div class="mt-5 box">
      <div class="p-5">
        <!-- Search & Add -->
        <div class="flex flex-col sm:flex-row gap-3 mb-5">
          <div class="flex-1 relative">
            <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
            <FormInput v-model="searchQuery" type="text" class="pl-10" placeholder="Search roles..." />
          </div>
          <Button variant="primary" @click="openAddRoleModal">
            <Lucide icon="Plus" class="w-4 h-4 mr-2" />
            Add Role
          </Button>
        </div>

        <!-- Roles Table -->
        <div class="overflow-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-100 dark:bg-darkmode-400">
                <th class="px-5 py-3 font-medium">Role</th>
                <th class="px-5 py-3 font-medium">Description</th>
                <th class="px-5 py-3 font-medium">Users</th>
                <th class="px-5 py-3 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="role in filteredRoles"
                :key="role.id"
                class="border-b border-slate-200 dark:border-darkmode-400 hover:bg-slate-50 dark:hover:bg-darkmode-400 cursor-pointer"
                @click="openUsersModal(role)"
              >
                <td class="px-5 py-4">
                  <div class="flex items-center gap-2">
                    <span :class="['px-2 py-1 rounded-full text-xs font-medium capitalize', getRoleBadgeClass(role.name)]">
                      {{ role.name }}
                    </span>
                    <span v-if="isProtectedRole(role.name)" class="text-xs text-slate-400">
                      <Lucide icon="Lock" class="w-3 h-3 inline" />
                    </span>
                  </div>
                </td>
                <td class="px-5 py-4 text-slate-500">{{ role.description || '-' }}</td>
                <td class="px-5 py-4">
                  <span class="px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                    {{ getRoleUserCount(role.name) }} users
                  </span>
                </td>
                <td class="px-5 py-4" @click.stop>
                  <div class="flex items-center justify-center gap-2">
                    <button 
                      class="text-primary hover:text-primary/80" 
                      title="View Users"
                      @click="openUsersModal(role)"
                    >
                      <Lucide icon="Users" class="w-4 h-4" />
                    </button>
                    <button 
                      class="text-primary hover:text-primary/80" 
                      title="Edit"
                      @click="openEditRoleModal(role)"
                    >
                      <Lucide icon="Pencil" class="w-4 h-4" />
                    </button>
                    <button 
                      v-if="!isProtectedRole(role.name)"
                      class="text-danger hover:text-danger/80" 
                      title="Delete"
                      @click="openDeleteModal(role)"
                    >
                      <Lucide icon="Trash2" class="w-4 h-4" />
                    </button>
                    <span v-else class="text-slate-300 dark:text-slate-600">
                      <Lucide icon="Trash2" class="w-4 h-4" />
                    </span>
                  </div>
                </td>
              </tr>
              <tr v-if="filteredRoles.length === 0">
                <td colspan="4" class="px-5 py-10 text-center text-slate-500">
                  No roles found
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Role Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="showRoleModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showRoleModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingRole ? 'Edit' : 'Add' }} Role</h3>
              <button @click="showRoleModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>
            <Alert v-if="formError" variant="soft-danger" class="mb-5">{{ formError }}</Alert>
            <form @submit.prevent="handleSaveRole">
              <div class="mb-3">
                <FormLabel>Name *</FormLabel>
                <FormInput v-model="roleForm.name" type="text" placeholder="Role name (e.g., editor, viewer)" />
                <p class="text-xs text-slate-500 mt-1">Will be converted to lowercase with underscores</p>
              </div>
              <div class="mb-3">
                <FormLabel>Description</FormLabel>
                <FormInput v-model="roleForm.description" type="text" placeholder="Role description" />
              </div>
              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showRoleModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="rolesStore.loading">
                  {{ rolesStore.loading ? 'Saving...' : 'Save' }}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Users Assignment Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="showUsersModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showUsersModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-2xl mx-4 p-6 z-10 animate-modal-in max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between mb-5">
              <div>
                <h3 class="text-lg font-medium flex items-center gap-2">
                  <span :class="['px-2 py-1 rounded-full text-xs font-medium capitalize', getRoleBadgeClass(selectedRole?.name || '')]">
                    {{ selectedRole?.name }}
                  </span>
                  Role
                </h3>
                <p class="text-sm text-slate-500">{{ selectedRole?.description || 'Manage users with this role' }}</p>
              </div>
              <button @click="showUsersModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <!-- Assigned Users -->
            <div class="mb-6">
              <h4 class="font-medium mb-3 flex items-center">
                <Lucide icon="Users" class="w-4 h-4 mr-2" />
                Users with this role ({{ roleUsers.length }})
              </h4>
              <div v-if="roleUsers.length === 0" class="text-center py-4 text-slate-500 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
                No users have this role
              </div>
              <div v-else class="space-y-2">
                <div
                  v-for="user in roleUsers"
                  :key="user.id"
                  class="flex items-center justify-between p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg"
                >
                  <div class="flex items-center gap-3">
                    <img
                      :src="getUserAvatar(user)"
                      :alt="user.first_name || user.email"
                      class="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <div class="font-medium">{{ user.first_name }} {{ user.last_name }}</div>
                      <div class="text-xs text-slate-500">{{ user.email }}</div>
                    </div>
                  </div>
                  <Button
                    v-if="selectedRole?.name !== 'staff'"
                    variant="soft-danger"
                    size="sm"
                    :disabled="assigningUser"
                    title="Change to 'staff' role"
                    @click="removeUserFromRole(user)"
                  >
                    <Lucide icon="UserMinus" class="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            <!-- Add Users -->
            <div v-if="selectedRole?.name !== 'staff'">
              <h4 class="font-medium mb-3 flex items-center">
                <Lucide icon="UserPlus" class="w-4 h-4 mr-2" />
                Assign Users to this Role
              </h4>
              <div class="relative mb-3">
                <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
                <FormInput
                  v-model="userSearchQuery"
                  type="text"
                  class="pl-10"
                  placeholder="Search users to assign..."
                />
              </div>
              <div v-if="filteredAvailableUsers.length === 0" class="text-center py-4 text-slate-500 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
                No available users to assign
              </div>
              <div v-else class="space-y-2 max-h-60 overflow-y-auto">
                <div
                  v-for="user in filteredAvailableUsers"
                  :key="user.id"
                  class="flex items-center justify-between p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg"
                >
                  <div class="flex items-center gap-3">
                    <img
                      :src="getUserAvatar(user)"
                      :alt="user.first_name || user.email"
                      class="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <div class="font-medium">{{ user.first_name }} {{ user.last_name }}</div>
                      <div class="text-xs text-slate-500">
                        {{ user.email }}
                        <span :class="['ml-2 px-1.5 py-0.5 rounded text-xs', getRoleBadgeClass(user.role)]">
                          {{ user.role }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="soft-primary"
                    size="sm"
                    :disabled="assigningUser"
                    @click="assignUserToRole(user)"
                  >
                    <Lucide icon="UserPlus" class="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Delete Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="showDeleteModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeleteModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete Role?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete <strong>{{ deleteItem?.name }}</strong>?
                Users with this role will need to be reassigned.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
              <Button variant="danger" :disabled="rolesStore.loading" @click="handleDelete">
                {{ rolesStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
