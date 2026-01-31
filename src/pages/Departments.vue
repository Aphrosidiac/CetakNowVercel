<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useDepartmentsStore, type Department } from "@/stores/departments";
import { useUsersStore } from "@/stores/users";
import type { Profile } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const departmentsStore = useDepartmentsStore();
const usersStore = useUsersStore();

const searchQuery = ref("");

// Department form
const showDeptModal = ref(false);
const editingDept = ref<Department | null>(null);
const deptForm = ref({ name: "", description: "" });

// Delete confirmation
const showDeleteModal = ref(false);
const deleteItem = ref<Department | null>(null);

// User assignment
const showUsersModal = ref(false);
const selectedDepartment = ref<Department | null>(null);
const departmentUsers = ref<Profile[]>([]);
const availableUsers = ref<Profile[]>([]);
const userSearchQuery = ref("");
const assigningUser = ref(false);

const formError = ref("");
const formSuccess = ref("");

const filteredDepartments = computed(() => {
  if (!searchQuery.value) return departmentsStore.departments;
  const query = searchQuery.value.toLowerCase();
  return departmentsStore.departments.filter(
    (d) => d.name.toLowerCase().includes(query) || d.description?.toLowerCase().includes(query)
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
    await departmentsStore.fetchDepartments();
    await usersStore.fetchUsers();
  }
};

onMounted(async () => {
  await departmentsStore.fetchDepartments();
  await usersStore.fetchUsers();
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

// Department handlers
const openAddDeptModal = () => {
  editingDept.value = null;
  deptForm.value = { name: "", description: "" };
  formError.value = "";
  showDeptModal.value = true;
};

const openEditDeptModal = (dept: Department) => {
  editingDept.value = dept;
  deptForm.value = { name: dept.name, description: dept.description || "" };
  formError.value = "";
  showDeptModal.value = true;
};

const handleSaveDept = async () => {
  formError.value = "";
  if (!deptForm.value.name) {
    formError.value = "Department name is required";
    return;
  }

  if (editingDept.value) {
    const { error } = await departmentsStore.updateDepartment(editingDept.value.id, deptForm.value);
    if (error) {
      formError.value = error;
    } else {
      showDeptModal.value = false;
      formSuccess.value = "Department updated successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await departmentsStore.createDepartment(deptForm.value.name, deptForm.value.description);
    if (error) {
      formError.value = error;
    } else {
      showDeptModal.value = false;
      formSuccess.value = "Department created successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

// Delete handlers
const openDeleteModal = (item: Department) => {
  deleteItem.value = item;
  showDeleteModal.value = true;
};

const handleDelete = async () => {
  if (!deleteItem.value) return;

  const { error } = await departmentsStore.deleteDepartment(deleteItem.value.id);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Department deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  showDeleteModal.value = false;
};

// User assignment handlers
const openUsersModal = async (dept: Department) => {
  selectedDepartment.value = dept;
  userSearchQuery.value = "";
  
  // Get users assigned to this department
  departmentUsers.value = usersStore.users.filter(u => u.department_id === dept.id);
  
  // Get users not assigned to this department (available to add)
  availableUsers.value = usersStore.users.filter(u => u.department_id !== dept.id);
  
  showUsersModal.value = true;
};

const assignUserToDepartment = async (user: Profile) => {
  if (!selectedDepartment.value) return;
  assigningUser.value = true;
  
  const { error } = await usersStore.updateUser(user.id, {
    department_id: selectedDepartment.value.id,
  });
  
  if (error) {
    formError.value = error;
  } else {
    // Update local lists
    departmentUsers.value.push(user);
    availableUsers.value = availableUsers.value.filter(u => u.id !== user.id);
    formSuccess.value = `${user.first_name || user.email} assigned to department`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  assigningUser.value = false;
};

const removeUserFromDepartment = async (user: Profile) => {
  assigningUser.value = true;
  
  const { error } = await usersStore.updateUser(user.id, {
    department_id: null,
    position_id: null, // Also clear position when removing from department
  });
  
  if (error) {
    formError.value = error;
  } else {
    // Update local lists
    availableUsers.value.push(user);
    departmentUsers.value = departmentUsers.value.filter(u => u.id !== user.id);
    formSuccess.value = `${user.first_name || user.email} removed from department`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  assigningUser.value = false;
};

const getUserAvatar = (user: Profile) => {
  return user.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent((user.first_name || '') + ' ' + (user.last_name || ''))}&background=random`;
};

const getDepartmentUserCount = (departmentId: string) => {
  return usersStore.users.filter(u => u.department_id === departmentId).length;
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Departments</h2>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Main Content -->
    <div class="mt-5 box">
      <div class="p-5">
        <!-- Search & Add -->
        <div class="flex flex-col sm:flex-row gap-3 mb-5">
          <div class="flex-1 relative">
            <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
            <FormInput v-model="searchQuery" type="text" class="pl-10" placeholder="Search departments..." />
          </div>
          <Button variant="primary" @click="openAddDeptModal">
            <Lucide icon="Plus" class="w-4 h-4 mr-2" />
            Add Department
          </Button>
        </div>

        <!-- Departments Table -->
        <div class="overflow-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-100 dark:bg-darkmode-400">
                <th class="px-5 py-3 font-medium">Name</th>
                <th class="px-5 py-3 font-medium">Description</th>
                <th class="px-5 py-3 font-medium">Users</th>
                <th class="px-5 py-3 font-medium">Status</th>
                <th class="px-5 py-3 font-medium text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="dept in filteredDepartments"
                :key="dept.id"
                class="border-b border-slate-200 dark:border-darkmode-400 hover:bg-slate-50 dark:hover:bg-darkmode-400 cursor-pointer"
                @click="openUsersModal(dept)"
              >
                <td class="px-5 py-4 font-medium">{{ dept.name }}</td>
                <td class="px-5 py-4 text-slate-500">{{ dept.description || '-' }}</td>
                <td class="px-5 py-4">
                  <span class="px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                    {{ getDepartmentUserCount(dept.id) }} users
                  </span>
                </td>
                <td class="px-5 py-4">
                  <span
                    :class="[
                      'px-2 py-1 rounded-full text-xs font-medium',
                      dept.is_active ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger',
                    ]"
                  >
                    {{ dept.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="px-5 py-4" @click.stop>
                  <div class="flex items-center justify-center gap-2">
                    <button 
                      class="text-primary hover:text-primary/80" 
                      title="View Users"
                      @click="openUsersModal(dept)"
                    >
                      <Lucide icon="Users" class="w-4 h-4" />
                    </button>
                    <button 
                      class="text-primary hover:text-primary/80" 
                      title="Edit"
                      @click="openEditDeptModal(dept)"
                    >
                      <Lucide icon="Pencil" class="w-4 h-4" />
                    </button>
                    <button 
                      class="text-danger hover:text-danger/80" 
                      title="Delete"
                      @click="openDeleteModal(dept)"
                    >
                      <Lucide icon="Trash2" class="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="filteredDepartments.length === 0">
                <td colspan="5" class="px-5 py-10 text-center text-slate-500">
                  No departments found
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Department Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="showDeptModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeptModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingDept ? 'Edit' : 'Add' }} Department</h3>
              <button @click="showDeptModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>
            <Alert v-if="formError" variant="soft-danger" class="mb-5">{{ formError }}</Alert>
            <form @submit.prevent="handleSaveDept">
              <div class="mb-3">
                <FormLabel>Name *</FormLabel>
                <FormInput v-model="deptForm.name" type="text" placeholder="Department name" />
              </div>
              <div class="mb-3">
                <FormLabel>Description</FormLabel>
                <FormInput v-model="deptForm.description" type="text" placeholder="Description" />
              </div>
              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showDeptModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="departmentsStore.loading">
                  {{ departmentsStore.loading ? 'Saving...' : 'Save' }}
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
                <h3 class="text-lg font-medium">{{ selectedDepartment?.name }}</h3>
                <p class="text-sm text-slate-500">Manage department users</p>
              </div>
              <button @click="showUsersModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <!-- Assigned Users -->
            <div class="mb-6">
              <h4 class="font-medium mb-3 flex items-center">
                <Lucide icon="Users" class="w-4 h-4 mr-2" />
                Assigned Users ({{ departmentUsers.length }})
              </h4>
              <div v-if="departmentUsers.length === 0" class="text-center py-4 text-slate-500 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
                No users assigned to this department
              </div>
              <div v-else class="space-y-2">
                <div
                  v-for="user in departmentUsers"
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
                    variant="soft-danger"
                    size="sm"
                    :disabled="assigningUser"
                    @click="removeUserFromDepartment(user)"
                  >
                    <Lucide icon="UserMinus" class="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            <!-- Add Users -->
            <div>
              <h4 class="font-medium mb-3 flex items-center">
                <Lucide icon="UserPlus" class="w-4 h-4 mr-2" />
                Add Users
              </h4>
              <div class="relative mb-3">
                <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
                <FormInput
                  v-model="userSearchQuery"
                  type="text"
                  class="pl-10"
                  placeholder="Search users to add..."
                />
              </div>
              <div v-if="filteredAvailableUsers.length === 0" class="text-center py-4 text-slate-500 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
                No available users to add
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
                      <div class="text-xs text-slate-500">{{ user.email }}</div>
                    </div>
                  </div>
                  <Button
                    variant="soft-primary"
                    size="sm"
                    :disabled="assigningUser"
                    @click="assignUserToDepartment(user)"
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
              <h3 class="mt-4 text-lg font-medium">Delete Department?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete <strong>{{ deleteItem?.name }}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
              <Button variant="danger" :disabled="departmentsStore.loading" @click="handleDelete">
                {{ departmentsStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
