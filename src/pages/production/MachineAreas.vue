<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useMachineAreasStore, type MachineArea } from "@/stores/machineAreas";
import { useMachinesStore } from "@/stores/machines";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const areasStore = useMachineAreasStore();
const machinesStore = useMachinesStore();

const searchQuery = ref("");
const showAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const selectedArea = ref<MachineArea | null>(null);

const formData = ref({
  area_code: "",
  area_name: "",
  description: "",
  capacity: 0,
});

const formError = ref("");
const formSuccess = ref("");

const filteredAreas = computed(() => {
  if (!searchQuery.value) return areasStore.areas;

  const query = searchQuery.value.toLowerCase();
  return areasStore.areas.filter(
    (a) =>
      a.area_name.toLowerCase().includes(query) ||
      a.area_code.toLowerCase().includes(query)
  );
});

const getMachineCountByArea = (areaId: string) => {
  return machinesStore.machines.filter((m) => m.area_id === areaId).length;
};

onMounted(async () => {
  await Promise.all([
    areasStore.fetchAreas(),
    machinesStore.fetchMachines(),
  ]);
});

const resetForm = () => {
  formData.value = {
    area_code: "",
    area_name: "",
    description: "",
    capacity: 0,
  };
  formError.value = "";
};

const openAddModal = () => {
  resetForm();
  showAddModal.value = true;
};

const openEditModal = (area: MachineArea) => {
  selectedArea.value = area;
  formData.value = {
    area_code: area.area_code,
    area_name: area.area_name,
    description: area.description || "",
    capacity: area.capacity || 0,
  };
  formError.value = "";
  showEditModal.value = true;
};

const openDeleteModal = (area: MachineArea) => {
  selectedArea.value = area;
  showDeleteModal.value = true;
};

const handleAddArea = async () => {
  formError.value = "";

  if (!formData.value.area_code || !formData.value.area_name) {
    formError.value = "Area code and name are required";
    return;
  }

  const { error } = await areasStore.createArea({
    area_code: formData.value.area_code,
    area_name: formData.value.area_name,
    description: formData.value.description,
    capacity: formData.value.capacity,
  });

  if (error) {
    formError.value = error;
  } else {
    showAddModal.value = false;
    formSuccess.value = "Area added successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleEditArea = async () => {
  if (!selectedArea.value) return;
  formError.value = "";

  const { error } = await areasStore.updateArea(selectedArea.value.id, {
    area_code: formData.value.area_code,
    area_name: formData.value.area_name,
    description: formData.value.description,
    capacity: formData.value.capacity,
  });

  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "Area updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDeleteArea = async () => {
  if (!selectedArea.value) return;

  const machineCount = getMachineCountByArea(selectedArea.value.id);
  if (machineCount > 0) {
    formError.value = `Cannot delete area with ${machineCount} machine(s). Please reassign machines first.`;
    return;
  }

  const { error } = await areasStore.deleteArea(selectedArea.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Area deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Machine Areas</h2>
      <div class="w-full sm:w-auto flex mt-4 sm:mt-0">
        <Button variant="primary" class="shadow-md" @click="openAddModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add Area
        </Button>
      </div>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Search -->
    <div class="intro-y box p-5 mt-5">
      <div class="flex flex-col sm:flex-row sm:items-end gap-5">
        <div class="flex-1">
          <FormLabel>Search</FormLabel>
          <div class="relative">
            <Lucide
              icon="Search"
              class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500"
            />
            <FormInput
              v-model="searchQuery"
              type="text"
              class="pl-10"
              placeholder="Search areas..."
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Areas Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Area Code</th>
            <th class="px-5 py-3 font-medium">Area Name</th>
            <th class="px-5 py-3 font-medium">Description</th>
            <th class="px-5 py-3 font-medium">Capacity</th>
            <th class="px-5 py-3 font-medium">Machines</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="area in filteredAreas"
            :key="area.id"
            class="border-b border-slate-200 dark:border-darkmode-400"
          >
            <td class="px-5 py-4">
              <span class="font-mono text-sm bg-slate-100 dark:bg-darkmode-400 px-2 py-1 rounded">
                {{ area.area_code }}
              </span>
            </td>
            <td class="px-5 py-4 font-medium">{{ area.area_name }}</td>
            <td class="px-5 py-4 text-slate-500">{{ area.description || "-" }}</td>
            <td class="px-5 py-4">{{ area.capacity || "-" }}</td>
            <td class="px-5 py-4">
              <span class="flex items-center gap-1">
                <Lucide icon="Monitor" class="w-4 h-4 text-slate-500" />
                {{ getMachineCountByArea(area.id) }}
              </span>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  area.is_active
                    ? 'bg-success/20 text-success'
                    : 'bg-danger/20 text-danger',
                ]"
              >
                {{ area.is_active ? "Active" : "Inactive" }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(area)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="openDeleteModal(area)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Empty State -->
      <div
        v-if="filteredAreas.length === 0"
        class="p-10 text-center"
      >
        <Lucide icon="LayoutGrid" class="w-12 h-12 mx-auto text-slate-300" />
        <div class="mt-4 text-slate-500">No areas found</div>
        <Button variant="primary" class="mt-4" @click="openAddModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add First Area
        </Button>
      </div>
    </div>

    <!-- Add Area Modal -->
    <Dialog :open="showAddModal" @close="showAddModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">Add Machine Area</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Area Code *</FormLabel>
              <FormInput v-model="formData.area_code" placeholder="e.g., ZONE-PRESS" />
            </div>
            <div>
              <FormLabel>Area Name *</FormLabel>
              <FormInput v-model="formData.area_name" placeholder="e.g., Press Area" />
            </div>
            <div>
              <FormLabel>Description</FormLabel>
              <FormTextarea
                v-model="formData.description"
                placeholder="Optional description..."
                rows="2"
              />
            </div>
            <div>
              <FormLabel>Capacity (machines)</FormLabel>
              <FormInput v-model.number="formData.capacity" type="number" min="0" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-3 mt-6">
          <Button variant="outline-secondary" @click="showAddModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleAddArea" :disabled="areasStore.loading">
            Add Area
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Area Modal -->
    <Dialog :open="showEditModal" @close="showEditModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">Edit Machine Area</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Area Code *</FormLabel>
              <FormInput v-model="formData.area_code" placeholder="e.g., ZONE-PRESS" />
            </div>
            <div>
              <FormLabel>Area Name *</FormLabel>
              <FormInput v-model="formData.area_name" placeholder="e.g., Press Area" />
            </div>
            <div>
              <FormLabel>Description</FormLabel>
              <FormTextarea
                v-model="formData.description"
                placeholder="Optional description..."
                rows="2"
              />
            </div>
            <div>
              <FormLabel>Capacity (machines)</FormLabel>
              <FormInput v-model.number="formData.capacity" type="number" min="0" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-3 mt-6">
          <Button variant="outline-secondary" @click="showEditModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleEditArea" :disabled="areasStore.loading">
            Save Changes
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Confirmation Modal -->
    <Dialog :open="showDeleteModal" @close="showDeleteModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <div class="text-center">
          <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
          <Dialog.Title class="text-lg font-medium mt-4">Delete Area?</Dialog.Title>
          <Dialog.Description class="text-slate-500 mt-2">
            Are you sure you want to delete "{{ selectedArea?.area_name }}"? This action cannot be undone.
          </Dialog.Description>

          <Alert v-if="formError" variant="soft-danger" class="mt-4 text-left">
            {{ formError }}
          </Alert>

          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showDeleteModal = false">
              Cancel
            </Button>
            <Button variant="danger" @click="handleDeleteArea" :disabled="areasStore.loading">
              Delete
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
