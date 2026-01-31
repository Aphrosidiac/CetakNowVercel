<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useMachinesStore, type Machine, type MachineStatus } from "@/stores/machines";
import { useMachineAreasStore } from "@/stores/machineAreas";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";
import QRCode from "qrcode";

const machinesStore = useMachinesStore();
const areasStore = useMachineAreasStore();

// Page loading state
const pageLoading = ref(true);
const pageError = ref("");

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();

// Filter dropdown IDs
const filterStatusDropdownId = "machine-filter-status";
const filterAreaDropdownId = "machine-filter-area";
// Add modal dropdown IDs
const addTypeDropdownId = "machine-add-type";
const addAreaDropdownId = "machine-add-area";
const addStatusDropdownId = "machine-add-status";
// Edit modal dropdown IDs
const editTypeDropdownId = "machine-edit-type";
const editAreaDropdownId = "machine-edit-area";
const editStatusDropdownId = "machine-edit-status";

// Computed dropdown states
const showFilterStatusDropdown = computed(() => isDropdownOpen(filterStatusDropdownId));
const showFilterAreaDropdown = computed(() => isDropdownOpen(filterAreaDropdownId));
const showAddTypeDropdown = computed(() => isDropdownOpen(addTypeDropdownId));
const showAddAreaDropdown = computed(() => isDropdownOpen(addAreaDropdownId));
const showAddStatusDropdown = computed(() => isDropdownOpen(addStatusDropdownId));
const showEditTypeDropdown = computed(() => isDropdownOpen(editTypeDropdownId));
const showEditAreaDropdown = computed(() => isDropdownOpen(editAreaDropdownId));
const showEditStatusDropdown = computed(() => isDropdownOpen(editStatusDropdownId));

// Toggle functions
const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

// Selected labels
const selectedFilterStatusLabel = computed(() => {
  if (!filterStatus.value) return "All Status";
  const found = statusOptions.find(s => s.value === filterStatus.value);
  return found?.label || filterStatus.value;
});

const selectedFilterAreaLabel = computed(() => {
  if (!filterArea.value) return "All Areas";
  const found = areasStore.areas.find(a => a.id === filterArea.value);
  return found?.area_name || filterArea.value;
});

const selectedAddTypeLabel = computed(() => {
  return formData.value.machine_type || "Select Type";
});

const selectedAddAreaLabel = computed(() => {
  if (!formData.value.area_id) return "Select Area";
  const found = areasStore.activeAreas.find(a => a.id === formData.value.area_id);
  return found?.area_name || "Select Area";
});

const selectedAddStatusLabel = computed(() => {
  const found = statusOptions.find(s => s.value === formData.value.status);
  return found?.label || "Idle";
});

// Click outside handler
const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const searchQuery = ref("");
const filterStatus = ref("");
const filterArea = ref("");
const showAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const showLabelModal = ref(false);
const showDetailsModal = ref(false);
const selectedMachine = ref<Machine | null>(null);
const qrCodeDataUrl = ref("");

// Details modal state
const detailsSearchQuery = ref("");
const detailsFilterType = ref<"all" | "regular" | "ot">("all");
const detailsFilterDate = ref("");

const formData = ref({
  machine_code: "",
  machine_name: "",
  machine_type: "",
  area_id: "",
  status: "idle" as MachineStatus,
  notes: "",
});

const formError = ref("");
const formSuccess = ref("");

const machineTypes = [
  "Offset Press",
  "Digital Press",
  "Wide Format",
  "Laminator",
  "Die Cutter",
  "Folder",
  "Binder",
  "CTP",
  "Other",
];

const statusOptions: { value: MachineStatus; label: string; color: string; bg: string }[] = [
  { value: "running", label: "Running", color: "text-green-600", bg: "bg-green-100" },
  { value: "idle", label: "Idle", color: "text-blue-600", bg: "bg-blue-100" },
  { value: "maintenance", label: "Maintenance", color: "text-yellow-600", bg: "bg-yellow-100" },
  { value: "breakdown", label: "Breakdown", color: "text-red-600", bg: "bg-red-100" },
];

const filteredMachines = computed(() => {
  let result = machinesStore.machines;

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (m) =>
        m.machine_name.toLowerCase().includes(query) ||
        m.machine_code.toLowerCase().includes(query) ||
        m.machine_type.toLowerCase().includes(query)
    );
  }

  if (filterStatus.value) {
    result = result.filter((m) => m.status === filterStatus.value);
  }

  if (filterArea.value) {
    result = result.filter((m) => m.area_id === filterArea.value);
  }

  return result;
});

// Machine history records for details modal
interface MachineHistoryRecord {
  type: "regular" | "ot";
  startTime: string | null;
  startBy: string | null;
  closeTime: string | null;
  closeBy: string | null;
  status: string;
}

const machineHistoryRecords = computed(() => {
  if (!selectedMachine.value) return [];
  
  const records: MachineHistoryRecord[] = [];
  const machine = selectedMachine.value;
  
  // Add regular shift record if exists
  if (machine.daily_start_at) {
    records.push({
      type: "regular",
      startTime: machine.daily_start_at,
      startBy: machine.daily_start_by,
      closeTime: machine.daily_close_at,
      closeBy: machine.daily_close_by,
      status: machine.status,
    });
  }
  
  // Add OT record if exists
  if (machine.ot_start_at) {
    records.push({
      type: "ot",
      startTime: machine.ot_start_at,
      startBy: machine.ot_start_by,
      closeTime: machine.ot_close_at,
      closeBy: machine.ot_close_by,
      status: machine.status,
    });
  }
  
  return records;
});

const filteredHistoryRecords = computed(() => {
  let result = machineHistoryRecords.value;
  
  // Filter by type
  if (detailsFilterType.value !== "all") {
    result = result.filter(r => r.type === detailsFilterType.value);
  }
  
  // Filter by date
  if (detailsFilterDate.value) {
    const filterDate = new Date(detailsFilterDate.value).toDateString();
    result = result.filter(r => {
      if (!r.startTime) return false;
      const recordDate = new Date(r.startTime).toDateString();
      return recordDate === filterDate;
    });
  }
  
  // Search filter
  if (detailsSearchQuery.value) {
    const query = detailsSearchQuery.value.toLowerCase();
    result = result.filter(r => {
      return r.type.toLowerCase().includes(query) ||
             r.status.toLowerCase().includes(query);
    });
  }
  
  return result;
});

onMounted(async () => {
  try {
    await Promise.all([
      machinesStore.fetchMachines(),
      areasStore.fetchAreas(),
    ]);
  } catch (err) {
    console.error("Failed to load machine status page:", err);
    pageError.value = "Failed to load data. Please refresh the page.";
  } finally {
    pageLoading.value = false;
  }
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const resetForm = () => {
  formData.value = {
    machine_code: "",
    machine_name: "",
    machine_type: "",
    area_id: "",
    status: "idle",
    notes: "",
  };
  formError.value = "";
};

const openAddModal = () => {
  resetForm();
  showAddModal.value = true;
};

const openEditModal = (machine: Machine) => {
  selectedMachine.value = machine;
  formData.value = {
    machine_code: machine.machine_code,
    machine_name: machine.machine_name,
    machine_type: machine.machine_type,
    area_id: machine.area_id || "",
    status: machine.status,
    notes: machine.notes || "",
  };
  formError.value = "";
  showEditModal.value = true;
};

const openDetailsModal = (machine: Machine) => {
  selectedMachine.value = machine;
  detailsSearchQuery.value = "";
  detailsFilterType.value = "all";
  detailsFilterDate.value = "";
  showDetailsModal.value = true;
};

const openDeleteModal = (machine: Machine) => {
  selectedMachine.value = machine;
  showDeleteModal.value = true;
};

const handleAddMachine = async () => {
  formError.value = "";

  if (!formData.value.machine_code || !formData.value.machine_name || !formData.value.machine_type) {
    formError.value = "Machine code, name, and type are required";
    return;
  }

  const { error } = await machinesStore.createMachine({
    machine_code: formData.value.machine_code,
    machine_name: formData.value.machine_name,
    machine_type: formData.value.machine_type,
    area_id: formData.value.area_id || null,
    status: formData.value.status,
    notes: formData.value.notes,
  });

  if (error) {
    formError.value = error;
  } else {
    showAddModal.value = false;
    formSuccess.value = "Machine added successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleEditMachine = async () => {
  if (!selectedMachine.value) return;
  formError.value = "";

  const updateData = {
    machine_code: formData.value.machine_code,
    machine_name: formData.value.machine_name,
    machine_type: formData.value.machine_type,
    area_id: formData.value.area_id || null,
    status: formData.value.status,
    notes: formData.value.notes || undefined,
  };
  
  console.log("Submitting update for machine:", selectedMachine.value.id, updateData);

  const { error } = await machinesStore.updateMachine(selectedMachine.value.id, updateData);

  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "Machine updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDeleteMachine = async () => {
  if (!selectedMachine.value) return;

  const { error } = await machinesStore.deleteMachine(selectedMachine.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Machine deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return date.toLocaleString("en-MY", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatTime = (dateStr: string | null) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleTimeString("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const calculateDuration = (startTime: string, endTime: string) => {
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const diff = end - start;
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

const updateMachineStatus = async (machine: Machine, newStatus: MachineStatus) => {
  await machinesStore.updateMachineStatus(machine.id, newStatus);
};

const getStatusConfig = (status: MachineStatus) => {
  return statusOptions.find((s) => s.value === status) || statusOptions[1];
};

const getAreaName = (areaId: string | null) => {
  if (!areaId) return "-";
  const area = areasStore.areas.find((a) => a.id === areaId);
  return area?.area_name || "-";
};

const openLabelModal = async (machine: Machine) => {
  selectedMachine.value = machine;
  qrCodeDataUrl.value = "";
  showLabelModal.value = true;
  
  // Generate QR code with URL for machine update page
  try {
    const baseUrl = window.location.origin;
    const qrUrl = `${baseUrl}/machine/${machine.machine_code}`;
    qrCodeDataUrl.value = await QRCode.toDataURL(qrUrl, {
      width: 150,
      margin: 1,
      color: { dark: "#000000", light: "#ffffff" },
    });
  } catch (err) {
    console.error("Failed to generate QR code:", err);
  }
};

const printLabel = () => {
  window.print();
};

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getLabelStatusColor = (status: MachineStatus | undefined) => {
  switch (status) {
    case "running": return "text-green-600";
    case "idle": return "text-blue-600";
    case "maintenance": return "text-yellow-600";
    case "breakdown": return "text-red-600";
    default: return "text-slate-600";
  }
};

const refreshMachines = () => {
  window.location.reload();
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Loading State -->
    <div v-if="pageLoading" class="flex items-center justify-center py-20">
      <div class="text-center">
        <Lucide icon="Loader" class="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
        <p class="text-slate-600">Loading machine status...</p>
      </div>
    </div>

    <!-- Error State -->
    <Alert v-else-if="pageError" variant="outline-danger" class="mb-5">
      {{ pageError }}
    </Alert>

    <!-- Main Content -->
    <template v-else>
      <!-- Header -->
      <div class="flex flex-col sm:flex-row items-center">
        <h2 class="mr-auto text-lg font-medium">Machine Status</h2>
        <div class="w-full sm:w-auto flex gap-2 mt-4 sm:mt-0">
          <Button variant="outline-secondary" class="shadow-md" @click="refreshMachines">
            <Lucide icon="RefreshCw" class="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Button variant="primary" class="shadow-md" @click="openAddModal">
            <Lucide icon="Plus" class="w-4 h-4 mr-2" />
            Add Machine
          </Button>
        </div>
      </div>

    <!-- Stats Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="Play" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ machinesStore.machineStats.running }}</div>
            <div class="text-slate-500 text-sm">Running</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="Pause" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ machinesStore.machineStats.idle }}</div>
            <div class="text-slate-500 text-sm">Idle</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Wrench" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ machinesStore.machineStats.maintenance }}</div>
            <div class="text-slate-500 text-sm">Maintenance</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="AlertTriangle" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ machinesStore.machineStats.breakdown }}</div>
            <div class="text-slate-500 text-sm">Breakdown</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Search & Filter -->
    <div class="intro-y mt-5 relative z-50">
      <div class="flex flex-wrap items-center gap-4">
        <!-- Search -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Search</span>
          <div class="relative">
            <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model="searchQuery"
              type="text"
              class="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:ring-1 focus:ring-primary focus:border-primary w-40 text-slate-700 placeholder:text-slate-400"
              placeholder="Search..."
            />
          </div>
        </div>

        <!-- Status -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Status</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(filterStatusDropdownId, showFilterStatusDropdown)"
            >
              <span class="truncate">{{ selectedFilterStatusLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showFilterStatusDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === '' }"
                @click="filterStatus = ''; closeDropdown(filterStatusDropdownId)"
              >
                All Status
              </div>
              <div 
                v-for="status in statusOptions" 
                :key="status.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === status.value }"
                @click="filterStatus = status.value; closeDropdown(filterStatusDropdownId)"
              >
                {{ status.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Area -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Area</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(filterAreaDropdownId, showFilterAreaDropdown)"
            >
              <span class="truncate">{{ selectedFilterAreaLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showFilterAreaDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterArea === '' }"
                @click="filterArea = ''; closeDropdown(filterAreaDropdownId)"
              >
                All Areas
              </div>
              <div 
                v-for="area in areasStore.areas" 
                :key="area.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterArea === area.id }"
                @click="filterArea = area.id; closeDropdown(filterAreaDropdownId)"
              >
                {{ area.area_name }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Machine Cards Grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">
      <div
        v-for="machine in filteredMachines"
        :key="machine.id"
        class="intro-y box p-5 hover:shadow-lg transition-shadow cursor-pointer"
        @click="openDetailsModal(machine)"
      >
        <div class="flex items-start justify-between">
          <div class="flex items-center">
            <div
              :class="[
                'w-12 h-12 rounded-full flex items-center justify-center',
                getStatusConfig(machine.status).bg,
              ]"
            >
              <Lucide icon="Monitor" :class="['w-6 h-6', getStatusConfig(machine.status).color]" />
            </div>
            <div class="ml-4">
              <div class="font-medium">{{ machine.machine_name }}</div>
              <div class="text-slate-500 text-sm">{{ machine.machine_code }}</div>
            </div>
          </div>
          <div class="flex gap-1">
            <button
              class="text-slate-500 hover:text-primary"
              title="Print Label"
              @click.stop="openLabelModal(machine)"
            >
              <Lucide icon="QrCode" class="w-4 h-4" />
            </button>
            <button
              class="text-slate-500 hover:text-primary"
              @click.stop="openEditModal(machine)"
            >
              <Lucide icon="Pencil" class="w-4 h-4" />
            </button>
            <button
              class="text-slate-500 hover:text-danger"
              @click.stop="openDeleteModal(machine)"
            >
              <Lucide icon="Trash2" class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div class="mt-4 space-y-2">
          <div class="flex justify-between text-sm">
            <span class="text-slate-500">Type:</span>
            <span>{{ machine.machine_type }}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-slate-500">Area:</span>
            <span>{{ getAreaName(machine.area_id) }}</span>
          </div>
          <div class="flex justify-between text-sm items-center">
            <span class="text-slate-500">Status:</span>
            <span
              :class="[
                'px-2 py-1 rounded-full text-xs font-medium',
                getStatusConfig(machine.status).bg,
                getStatusConfig(machine.status).color,
              ]"
            >
              {{ getStatusConfig(machine.status).label }}
            </span>
          </div>
        </div>

        <!-- Quick Status Change -->
        <div class="mt-4 pt-4 border-t border-slate-200 dark:border-darkmode-400">
          <div class="text-xs text-slate-500 mb-2">Quick Status:</div>
          <div class="flex gap-2">
            <button
              v-for="status in statusOptions"
              :key="status.value"
              :class="[
                'flex-1 py-1 px-2 rounded text-xs font-medium transition-colors',
                machine.status === status.value
                  ? status.bg + ' ' + status.color
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-darkmode-400 dark:text-slate-300',
              ]"
              @click.stop="updateMachineStatus(machine, status.value)"
            >
              {{ status.label.charAt(0) }}
            </button>
          </div>
        </div>

        <!-- Current Job -->
        <div
          v-if="machine.current_job"
          class="mt-4 p-3 bg-primary/10 rounded-lg"
        >
          <div class="text-xs text-slate-500">Current Job:</div>
          <div class="font-medium text-sm">{{ machine.current_job.job_name }}</div>
          <div class="text-xs text-slate-500">{{ machine.current_job.job_number }}</div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-if="filteredMachines.length === 0"
      class="intro-y box p-10 mt-5 text-center"
    >
      <Lucide icon="Monitor" class="w-12 h-12 mx-auto text-slate-300" />
      <div class="mt-4 text-slate-500">No machines found</div>
      <Button variant="primary" class="mt-4" @click="openAddModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add First Machine
      </Button>
    </div>

    <!-- Add Machine Modal -->
    <Dialog
      :open="showAddModal"
      @close="showAddModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Add Machine</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showAddModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Machine Code *</FormLabel>
              <FormInput v-model="formData.machine_code" placeholder="e.g., PRESS-001" />
            </div>
            <div>
              <FormLabel>Machine Name *</FormLabel>
              <FormInput v-model="formData.machine_name" placeholder="e.g., Heidelberg SM74" />
            </div>
            <div>
              <FormLabel>Machine Type *</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(addTypeDropdownId, showAddTypeDropdown)"
                >
                  <span class="truncate">{{ selectedAddTypeLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showAddTypeDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    v-for="type in machineTypes" 
                    :key="type"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.machine_type === type }"
                    @click="formData.machine_type = type; closeDropdown(addTypeDropdownId)"
                  >
                    {{ type }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Area</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(addAreaDropdownId, showAddAreaDropdown)"
                >
                  <span class="truncate">{{ selectedAddAreaLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showAddAreaDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.area_id === '' }"
                    @click="formData.area_id = ''; closeDropdown(addAreaDropdownId)"
                  >
                    Select Area
                  </div>
                  <div 
                    v-for="area in areasStore.activeAreas" 
                    :key="area.id"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.area_id === area.id }"
                    @click="formData.area_id = area.id; closeDropdown(addAreaDropdownId)"
                  >
                    {{ area.area_name }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Initial Status</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(addStatusDropdownId, showAddStatusDropdown)"
                >
                  <span class="truncate">{{ selectedAddStatusLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showAddStatusDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    v-for="status in statusOptions" 
                    :key="status.value"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.status === status.value }"
                    @click="formData.status = status.value; closeDropdown(addStatusDropdownId)"
                  >
                    {{ status.label }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormInput v-model="formData.notes" placeholder="Optional notes..." />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showAddModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleAddMachine" :disabled="machinesStore.loading">
            Add Machine
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Machine Modal -->
    <Dialog
      :open="showEditModal"
      @close="showEditModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Edit Machine</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showEditModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Machine Code *</FormLabel>
              <FormInput v-model="formData.machine_code" placeholder="e.g., PRESS-001" />
            </div>
            <div>
              <FormLabel>Machine Name *</FormLabel>
              <FormInput v-model="formData.machine_name" placeholder="e.g., Heidelberg SM74" />
            </div>
            <div>
              <FormLabel>Machine Type *</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editTypeDropdownId, showEditTypeDropdown)"
                >
                  <span class="truncate">{{ selectedAddTypeLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditTypeDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    v-for="type in machineTypes" 
                    :key="type"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.machine_type === type }"
                    @click="formData.machine_type = type; closeDropdown(editTypeDropdownId)"
                  >
                    {{ type }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Area</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editAreaDropdownId, showEditAreaDropdown)"
                >
                  <span class="truncate">{{ selectedAddAreaLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditAreaDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.area_id === '' }"
                    @click="formData.area_id = ''; closeDropdown(editAreaDropdownId)"
                  >
                    Select Area
                  </div>
                  <div 
                    v-for="area in areasStore.activeAreas" 
                    :key="area.id"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.area_id === area.id }"
                    @click="formData.area_id = area.id; closeDropdown(editAreaDropdownId)"
                  >
                    {{ area.area_name }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Status</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editStatusDropdownId, showEditStatusDropdown)"
                >
                  <span class="truncate">{{ selectedAddStatusLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditStatusDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
                >
                  <div 
                    v-for="status in statusOptions" 
                    :key="status.value"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': formData.status === status.value }"
                    @click="formData.status = status.value; closeDropdown(editStatusDropdownId)"
                  >
                    {{ status.label }}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormInput v-model="formData.notes" placeholder="Optional notes..." />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showEditModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleEditMachine" :disabled="machinesStore.loading">
            Save Changes
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Confirmation Modal -->
    <Dialog
      :open="showDeleteModal"
      @close="showDeleteModal = false"
    >
      <Dialog.Panel>
        <div class="p-5 text-center">
          <Lucide icon="XCircle" class="w-16 h-16 mx-auto mt-3 text-danger" />
          <div class="mt-5 text-3xl">Delete Machine?</div>
          <div class="mt-2 text-slate-500">
            Are you sure you want to delete "{{ selectedMachine?.machine_name }}"?<br />
            This action cannot be undone.
          </div>
        </div>
        <div class="px-5 pb-8 text-center">
          <Button variant="outline-secondary" class="mr-2 w-24" @click="showDeleteModal = false">
            Cancel
          </Button>
          <Button variant="danger" class="w-24" @click="handleDeleteMachine" :disabled="machinesStore.loading">
            Delete
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Machine Label Modal -->
    <Dialog
      :open="showLabelModal"
      @close="showLabelModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Machine Label</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showLabelModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <!-- Label Preview -->
          <div class="flex justify-center">
            <div
              id="printable-label"
              class="bg-white p-5 border-2 border-dashed border-slate-300"
              style="width: 420px; min-height: 280px;"
            >
              <!-- Header with QR -->
              <div class="flex items-start gap-5">
                <!-- QR Code -->
                <div class="flex-shrink-0">
                  <img
                    v-if="qrCodeDataUrl"
                    :src="qrCodeDataUrl"
                    alt="QR Code"
                    class="w-32 h-32"
                  />
                  <div
                    v-else
                    class="w-32 h-32 bg-slate-100 flex items-center justify-center"
                  >
                    <Lucide icon="Loader2" class="w-8 h-8 text-slate-400 animate-spin" />
                  </div>
                </div>

                <!-- Machine Info -->
                <div class="flex-1">
                  <div class="text-xs text-slate-500 uppercase tracking-wider">CetakNow Machine</div>
                  <div class="text-2xl font-bold font-mono mt-1">
                    {{ selectedMachine?.machine_code }}
                  </div>
                  <div class="text-lg font-medium text-slate-700 mt-1">
                    {{ selectedMachine?.machine_name }}
                  </div>
                </div>
              </div>

              <!-- Divider -->
              <div class="border-t-2 border-dashed border-slate-300 my-4"></div>

              <!-- Machine Details -->
              <div class="grid grid-cols-2 gap-3 text-sm">
                <div class="flex">
                  <span class="w-24 text-slate-500 flex-shrink-0">Type:</span>
                  <span class="font-medium">{{ selectedMachine?.machine_type }}</span>
                </div>
                <div class="flex">
                  <span class="w-24 text-slate-500 flex-shrink-0">Area:</span>
                  <span class="font-medium">{{ getAreaName(selectedMachine?.area_id || null) }}</span>
                </div>
                <div class="flex">
                  <span class="w-24 text-slate-500 flex-shrink-0">Status:</span>
                  <span :class="['font-medium uppercase', getLabelStatusColor(selectedMachine?.status)]">
                    {{ selectedMachine?.status }}
                  </span>
                </div>
                <div class="flex">
                  <span class="w-24 text-slate-500 flex-shrink-0">Active:</span>
                  <span class="font-medium">{{ selectedMachine?.is_active ? 'Yes' : 'No' }}</span>
                </div>
              </div>

              <!-- Maintenance Info -->
              <div class="mt-4 pt-3 border-t border-slate-200">
                <div class="grid grid-cols-2 gap-3 text-sm">
                  <div class="flex">
                    <span class="w-24 text-slate-500 flex-shrink-0">Last Maint:</span>
                    <span>{{ formatDate(selectedMachine?.last_maintenance) }}</span>
                  </div>
                  <div class="flex">
                    <span class="w-24 text-slate-500 flex-shrink-0">Next Maint:</span>
                    <span class="font-medium text-primary">{{ formatDate(selectedMachine?.next_maintenance) }}</span>
                  </div>
                </div>
              </div>

              <!-- Footer -->
              <div class="mt-4 pt-3 border-t border-slate-200">
                <div class="text-xs text-slate-400 text-center">
                  Scan QR code for machine details • CetakNow Production
                </div>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showLabelModal = false">
            Close
          </Button>
          <Button variant="primary" @click="printLabel">
            <Lucide icon="Printer" class="w-4 h-4 mr-2" />
            Print Label
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Machine Details Modal -->
    <Dialog :open="showDetailsModal" @close="showDetailsModal = false" :initialFocus="null">
      <Dialog.Panel>
        <Dialog.Title>
          <div class="flex items-center gap-3">
            <Lucide icon="Monitor" class="w-6 h-6 text-primary" />
            <div>
              <h2 class="text-lg font-bold">{{ selectedMachine?.machine_name }}</h2>
              <p class="text-sm text-slate-500">{{ selectedMachine?.machine_code }}</p>
            </div>
          </div>
        </Dialog.Title>
        <Dialog.Description>
          <div class="space-y-4">
            <!-- Machine Info Summary -->
            <div class="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-lg">
              <div>
                <div class="text-xs text-slate-500 mb-1">Type</div>
                <div class="font-medium">{{ selectedMachine?.machine_type }}</div>
              </div>
              <div>
                <div class="text-xs text-slate-500 mb-1">Area</div>
                <div class="font-medium">{{ getAreaName(selectedMachine?.area_id || null) }}</div>
              </div>
              <div>
                <div class="text-xs text-slate-500 mb-1">Status</div>
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    getStatusConfig(selectedMachine?.status || 'idle').bg,
                    getStatusConfig(selectedMachine?.status || 'idle').color,
                  ]"
                >
                  {{ getStatusConfig(selectedMachine?.status || 'idle').label }}
                </span>
              </div>
            </div>

            <!-- Search and Filters -->
            <div class="flex flex-wrap gap-3 p-4 bg-white border border-slate-200 rounded-lg">
              <div class="flex-1 min-w-[200px]">
                <FormInput
                  v-model="detailsSearchQuery"
                  type="text"
                  placeholder="Search records..."
                  class="w-full"
                />
              </div>
              <div class="flex gap-2">
                <button
                  :class="[
                    'px-3 py-2 text-sm rounded-md font-medium transition-colors',
                    detailsFilterType === 'all'
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  ]"
                  @click="detailsFilterType = 'all'"
                >
                  All
                </button>
                <button
                  :class="[
                    'px-3 py-2 text-sm rounded-md font-medium transition-colors',
                    detailsFilterType === 'regular'
                      ? 'bg-primary text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  ]"
                  @click="detailsFilterType = 'regular'"
                >
                  Regular
                </button>
                <button
                  :class="[
                    'px-3 py-2 text-sm rounded-md font-medium transition-colors',
                    detailsFilterType === 'ot'
                      ? 'bg-orange-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  ]"
                  @click="detailsFilterType = 'ot'"
                >
                  OT/Emergency
                </button>
              </div>
              <div>
                <FormInput
                  v-model="detailsFilterDate"
                  type="date"
                  class="w-full"
                />
              </div>
            </div>

            <!-- Records List -->
            <div class="space-y-3 max-h-96 overflow-y-auto">
              <div
                v-if="filteredHistoryRecords.length === 0"
                class="text-center py-8 text-slate-500"
              >
                <Lucide icon="FileX" class="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p>No records found</p>
              </div>
              <div
                v-for="(record, index) in filteredHistoryRecords"
                :key="index"
                class="p-4 border border-slate-200 rounded-lg hover:border-primary transition-colors"
              >
                <div class="flex items-start justify-between mb-3">
                  <div class="flex items-center gap-2">
                    <span
                      :class="[
                        'px-2 py-1 rounded-full text-xs font-medium',
                        record.type === 'ot'
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-blue-100 text-blue-700',
                      ]"
                    >
                      {{ record.type === 'ot' ? 'OT/Emergency' : 'Regular Shift' }}
                    </span>
                    <span
                      :class="[
                        'px-2 py-1 rounded-full text-xs font-medium',
                        getStatusConfig(record.status as MachineStatus).bg,
                        getStatusConfig(record.status as MachineStatus).color,
                      ]"
                    >
                      {{ getStatusConfig(record.status as MachineStatus).label }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-500">
                    {{ record.closeTime ? 'Completed' : 'In Progress' }}
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div class="text-xs text-slate-500 mb-1">Start Time</div>
                    <div class="font-medium flex items-center gap-1">
                      <Lucide icon="Clock" class="w-3 h-3 text-green-600" />
                      {{ formatDateTime(record.startTime) }}
                    </div>
                  </div>
                  <div>
                    <div class="text-xs text-slate-500 mb-1">Close Time</div>
                    <div class="font-medium flex items-center gap-1">
                      <Lucide icon="Clock" class="w-3 h-3 text-red-600" />
                      {{ formatDateTime(record.closeTime) }}
                    </div>
                  </div>
                </div>

                <div v-if="record.startTime && record.closeTime" class="mt-3 pt-3 border-t border-slate-100">
                  <div class="text-xs text-slate-500 mb-1">Duration</div>
                  <div class="font-medium text-primary">
                    {{ calculateDuration(record.startTime, record.closeTime) }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showDetailsModal = false">
            Close
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
    </template>
  </div>
</template>
