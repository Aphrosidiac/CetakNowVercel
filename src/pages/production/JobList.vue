<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRouter } from "vue-router";
import { supabase } from "@/lib/supabase";
import { useProductionJobsStore, type ProductionJob, type JobStatus, type JobPriority } from "@/stores/productionJobs";
import { useMachinesStore } from "@/stores/machines";
import { useCustomersStore } from "@/stores/customers";
import { useUsersStore } from "@/stores/users";
import { useStockItemsStore } from "@/stores/stockItems";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const router = useRouter();
const jobsStore = useProductionJobsStore();
const machinesStore = useMachinesStore();
const customersStore = useCustomersStore();
const usersStore = useUsersStore();
const stockItemsStore = useStockItemsStore();

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();
const statusDropdownId = "joblist-status";
const priorityDropdownId = "joblist-priority";
const showStatusDropdown = computed(() => isDropdownOpen(statusDropdownId));
const showPriorityDropdown = computed(() => isDropdownOpen(priorityDropdownId));

const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

const selectedStatusLabel = computed(() => {
  if (!filterStatus.value) return "All Status";
  const found = jobsStore.statuses.find(s => s.value === filterStatus.value);
  return found?.label || filterStatus.value;
});

const selectedPriorityLabel = computed(() => {
  if (!filterPriority.value) return "All Priority";
  const found = jobsStore.priorities.find(p => p.value === filterPriority.value);
  return found?.label || filterPriority.value;
});

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const searchQuery = ref("");
const filterStatus = ref("");
const filterPriority = ref("");
const showDeleteModal = ref(false);
const showEditModal = ref(false);
const selectedJob = ref<ProductionJob | null>(null);

const formError = ref("");
const formSuccess = ref("");
const editLoading = ref(false);

const editFormData = ref({
  job_name: "",
  customer_id: "",
  priority: "normal" as JobPriority,
  status: "pending" as JobStatus,
  machine_id: "",
  assigned_to: "",
  stock_item_id: "",
  quantity: 0,
  completed_qty: 0,
  start_date: "",
  due_date: "",
  notes: "",
});

// Edit modal dropdown IDs
const editCustomerDropdownId = "edit-customer";
const editPriorityDropdownId = "edit-priority";
const editStatusDropdownId = "edit-status";
const editMachineDropdownId = "edit-machine";
const editAssignedDropdownId = "edit-assigned";
const editStockDropdownId = "edit-stock";

const showEditCustomerDropdown = computed(() => isDropdownOpen(editCustomerDropdownId));
const showEditPriorityDropdown = computed(() => isDropdownOpen(editPriorityDropdownId));
const showEditStatusDropdown = computed(() => isDropdownOpen(editStatusDropdownId));
const showEditMachineDropdown = computed(() => isDropdownOpen(editMachineDropdownId));
const showEditAssignedDropdown = computed(() => isDropdownOpen(editAssignedDropdownId));
const showEditStockDropdown = computed(() => isDropdownOpen(editStockDropdownId));

const editSelectedCustomerLabel = computed(() => {
  if (!editFormData.value.customer_id) return "No Customer";
  const found = customersStore.customers.find(c => c.id === editFormData.value.customer_id);
  return found?.company_name || "No Customer";
});

const editSelectedPriorityLabel = computed(() => {
  const found = jobsStore.priorities.find(p => p.value === editFormData.value.priority);
  return found?.label || "Normal";
});

const editSelectedStatusLabel = computed(() => {
  const found = jobsStore.statuses.find(s => s.value === editFormData.value.status);
  return found?.label || "Pending";
});

const editSelectedMachineLabel = computed(() => {
  if (!editFormData.value.machine_id) return "No Machine";
  const found = machinesStore.activeMachines.find(m => m.id === editFormData.value.machine_id);
  return found ? `${found.machine_name} (${found.machine_code})` : "No Machine";
});

const editSelectedAssignedLabel = computed(() => {
  if (!editFormData.value.assigned_to) return "Unassigned";
  const found = usersStore.users.find(u => u.id === editFormData.value.assigned_to);
  return found ? `${found.first_name} ${found.last_name}` : "Unassigned";
});

const editSelectedStockLabel = computed(() => {
  if (!editFormData.value.stock_item_id) return "No Stock Selected";
  const found = stockItemsStore.availableStock.find(s => s.id === editFormData.value.stock_item_id);
  return found ? `${found.item_name} (${found.quantity} ${found.unit})` : "No Stock Selected";
});

// Get selected stock item for validation in edit modal
const editSelectedStock = computed(() => {
  if (!editFormData.value.stock_item_id) return null;
  return stockItemsStore.availableStock.find(s => s.id === editFormData.value.stock_item_id) || null;
});

// Check if quantity exceeds available stock in edit modal
const editQuantityExceedsStock = computed(() => {
  if (!editSelectedStock.value) return false;
  return editFormData.value.quantity > editSelectedStock.value.quantity;
});

// Quantity input should be disabled until stock is selected in edit modal
const isEditQuantityDisabled = computed(() => {
  return !editFormData.value.stock_item_id;
});

const filteredJobs = computed(() => {
  let result = jobsStore.jobs;

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (j) =>
        j.job_name.toLowerCase().includes(query) ||
        j.job_number.toLowerCase().includes(query)
    );
  }

  if (filterStatus.value) {
    result = result.filter((j) => j.status === filterStatus.value);
  }

  if (filterPriority.value) {
    result = result.filter((j) => j.priority === filterPriority.value);
  }

  return result;
});

onMounted(async () => {
  await Promise.all([
    jobsStore.fetchJobs(true),
    machinesStore.fetchMachines(),
    customersStore.fetchCustomers(),
    usersStore.fetchUsers(),
    stockItemsStore.fetchStockItems(),
  ]);
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const goToCreateJob = () => {
  router.push({ name: "job_create" });
};

const openEditModal = async (job: ProductionJob) => {
  selectedJob.value = job;
  formError.value = "";
  editLoading.value = true;
  
  // Fetch fresh job data
  const { data, error } = await supabase
    .from("production_jobs")
    .select("*")
    .eq("id", job.id)
    .single();
  
  if (error || !data) {
    formError.value = "Failed to load job data";
    editLoading.value = false;
    return;
  }
  
  editFormData.value = {
    job_name: data.job_name,
    customer_id: data.customer_id || "",
    priority: data.priority,
    status: data.status,
    machine_id: data.machine_id || "",
    assigned_to: data.assigned_to || "",
    stock_item_id: data.stock_item_id || "",
    quantity: data.quantity,
    completed_qty: data.completed_qty,
    start_date: data.start_date || "",
    due_date: data.due_date || "",
    notes: data.notes || "",
  };
  
  editLoading.value = false;
  showEditModal.value = true;
};

const handleEditJob = async () => {
  if (!selectedJob.value) return;
  formError.value = "";
  
  if (!editFormData.value.job_name) {
    formError.value = "Job name is required";
    return;
  }
  
  // Validate stock quantity
  if (editFormData.value.stock_item_id && editQuantityExceedsStock.value) {
    formError.value = `Quantity (${editFormData.value.quantity}) exceeds available stock (${editSelectedStock.value?.quantity} ${editSelectedStock.value?.unit})`;
    return;
  }
  
  editLoading.value = true;
  
  const { error } = await jobsStore.updateJob(selectedJob.value.id, {
    job_name: editFormData.value.job_name,
    customer_id: editFormData.value.customer_id || null,
    priority: editFormData.value.priority,
    status: editFormData.value.status,
    machine_id: editFormData.value.machine_id || null,
    assigned_to: editFormData.value.assigned_to || null,
    stock_item_id: editFormData.value.stock_item_id || null,
    quantity: editFormData.value.quantity,
    start_date: editFormData.value.start_date || null,
    due_date: editFormData.value.due_date || null,
    notes: editFormData.value.notes || undefined,
  });
  
  editLoading.value = false;
  
  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "Job updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
    await jobsStore.fetchJobs(true);
  }
};

const openDeleteModal = (job: ProductionJob) => {
  selectedJob.value = job;
  showDeleteModal.value = true;
};

const handleDeleteJob = async () => {
  if (!selectedJob.value) return;

  const { error } = await jobsStore.deleteJob(selectedJob.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Job deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const updateJobStatus = async (job: ProductionJob, newStatus: JobStatus) => {
  const { error } = await jobsStore.updateJobStatus(job.id, newStatus);
  if (error) {
    formError.value = error;
    setTimeout(() => (formError.value = ""), 3000);
  }
};

const getStatusConfig = (status: JobStatus) => {
  return jobsStore.statuses.find((s) => s.value === status) || jobsStore.statuses[0];
};

const getPriorityConfig = (priority: JobPriority) => {
  return jobsStore.priorities.find((p) => p.value === priority) || jobsStore.priorities[1];
};

const getMachineName = (machineId: string | null) => {
  if (!machineId) return "-";
  const machine = machinesStore.machines.find((m) => m.id === machineId);
  return machine?.machine_name || "-";
};

const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Job List</h2>
      <div class="w-full sm:w-auto flex mt-4 sm:mt-0">
        <Button variant="primary" class="shadow-md" @click="goToCreateJob">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add Job
        </Button>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-5">
      <div class="box p-4">
        <div class="text-slate-500 text-sm">Pending</div>
        <div class="text-xl font-bold mt-1">{{ jobsStore.jobStats.pending }}</div>
      </div>
      <div class="box p-4">
        <div class="text-slate-500 text-sm">In Queue</div>
        <div class="text-xl font-bold mt-1">{{ jobsStore.jobStats.inQueue }}</div>
      </div>
      <div class="box p-4">
        <div class="text-slate-500 text-sm">In Progress</div>
        <div class="text-xl font-bold mt-1 text-yellow-600">{{ jobsStore.jobStats.inProgress }}</div>
      </div>
      <div class="box p-4">
        <div class="text-slate-500 text-sm">On Hold</div>
        <div class="text-xl font-bold mt-1 text-orange-600">{{ jobsStore.jobStats.onHold }}</div>
      </div>
      <div class="box p-4">
        <div class="text-slate-500 text-sm">Completed</div>
        <div class="text-xl font-bold mt-1 text-green-600">{{ jobsStore.jobStats.completed }}</div>
      </div>
      <div class="box p-4">
        <div class="text-slate-500 text-sm">Cancelled</div>
        <div class="text-xl font-bold mt-1 text-red-600">{{ jobsStore.jobStats.cancelled }}</div>
      </div>
    </div>

    <!-- Alerts -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>
    <Alert v-if="formError" variant="soft-danger" class="mt-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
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
              @click.stop="toggleDropdown(statusDropdownId, showStatusDropdown)"
            >
              <span class="truncate">{{ selectedStatusLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showStatusDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === '' }"
                @click="filterStatus = ''; closeDropdown(statusDropdownId)"
              >
                All Status
              </div>
              <div 
                v-for="status in jobsStore.statuses" 
                :key="status.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === status.value }"
                @click="filterStatus = status.value; closeDropdown(statusDropdownId)"
              >
                {{ status.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Priority -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Priority</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(priorityDropdownId, showPriorityDropdown)"
            >
              <span class="truncate">{{ selectedPriorityLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showPriorityDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterPriority === '' }"
                @click="filterPriority = ''; closeDropdown(priorityDropdownId)"
              >
                All Priority
              </div>
              <div 
                v-for="priority in jobsStore.priorities" 
                :key="priority.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterPriority === priority.value }"
                @click="filterPriority = priority.value; closeDropdown(priorityDropdownId)"
              >
                {{ priority.label }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Jobs Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Job Number</th>
            <th class="px-5 py-3 font-medium">Job Name</th>
            <th class="px-5 py-3 font-medium">Priority</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium">Machine</th>
            <th class="px-5 py-3 font-medium">Due Date</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="job in filteredJobs"
            :key="job.id"
            class="border-b border-slate-200 dark:border-darkmode-400"
          >
            <td class="px-5 py-4">
              <span class="font-mono text-sm">{{ job.job_number }}</span>
            </td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ job.job_name }}</div>
              <div v-if="job.customer" class="text-slate-500 text-xs">
                {{ job.customer.company_name }}
              </div>
            </td>
            <td class="px-5 py-4">
              <span :class="['font-medium', getPriorityConfig(job.priority).color]">
                {{ getPriorityConfig(job.priority).label }}
              </span>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusConfig(job.status).color
                ]"
              >
                {{ getStatusConfig(job.status).label }}
              </span>
            </td>
            <td class="px-5 py-4">{{ getMachineName(job.machine_id) }}</td>
            <td class="px-5 py-4">
              <span :class="{ 'text-danger font-medium': job.due_date && new Date(job.due_date) < new Date() }">
                {{ formatDate(job.due_date) }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(job)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="openDeleteModal(job)"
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
        v-if="filteredJobs.length === 0"
        class="p-10 text-center"
      >
        <Lucide icon="ClipboardList" class="w-12 h-12 mx-auto text-slate-300" />
        <div class="mt-4 text-slate-500">No jobs found</div>
        <Button variant="primary" class="mt-4" @click="goToCreateJob">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add First Job
        </Button>
      </div>
    </div>

    <!-- Edit Job Modal -->
    <Dialog :open="showEditModal" @close="showEditModal = false">
      <Dialog.Panel class="w-full max-w-2xl">
        <Dialog.Title class="text-lg font-medium">Edit Job</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div v-if="editLoading" class="text-center py-8">
            <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
            <p class="mt-2 text-slate-500">Loading job data...</p>
          </div>

          <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="md:col-span-2">
              <FormLabel>Job Name *</FormLabel>
              <FormInput v-model="editFormData.job_name" placeholder="Enter job name" />
            </div>

            <div>
              <FormLabel>Customer</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editCustomerDropdownId, showEditCustomerDropdown)"
                >
                  <span class="truncate">{{ editSelectedCustomerLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditCustomerDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-48 overflow-y-auto"
                >
                  <div 
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': !editFormData.customer_id }"
                    @click="editFormData.customer_id = ''; closeDropdown(editCustomerDropdownId)"
                  >
                    No Customer
                  </div>
                  <div 
                    v-for="customer in customersStore.customers" 
                    :key="customer.id"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': editFormData.customer_id === customer.id }"
                    @click="editFormData.customer_id = customer.id; closeDropdown(editCustomerDropdownId)"
                  >
                    {{ customer.company_name }}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <FormLabel>Priority</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editPriorityDropdownId, showEditPriorityDropdown)"
                >
                  <span class="truncate">{{ editSelectedPriorityLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditPriorityDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-48 overflow-y-auto"
                >
                  <div 
                    v-for="priority in jobsStore.priorities" 
                    :key="priority.value"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': editFormData.priority === priority.value }"
                    @click="editFormData.priority = priority.value as JobPriority; closeDropdown(editPriorityDropdownId)"
                  >
                    {{ priority.label }}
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
                  <span class="truncate">{{ editSelectedStatusLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditStatusDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-48 overflow-y-auto"
                >
                  <div 
                    v-for="status in jobsStore.statuses" 
                    :key="status.value"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': editFormData.status === status.value }"
                    @click="editFormData.status = status.value as JobStatus; closeDropdown(editStatusDropdownId)"
                  >
                    {{ status.label }}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <FormLabel>Machine</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editMachineDropdownId, showEditMachineDropdown)"
                >
                  <span class="truncate">{{ editSelectedMachineLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditMachineDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-48 overflow-y-auto"
                >
                  <div 
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': !editFormData.machine_id }"
                    @click="editFormData.machine_id = ''; closeDropdown(editMachineDropdownId)"
                  >
                    No Machine
                  </div>
                  <div 
                    v-for="machine in machinesStore.activeMachines" 
                    :key="machine.id"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': editFormData.machine_id === machine.id }"
                    @click="editFormData.machine_id = machine.id; closeDropdown(editMachineDropdownId)"
                  >
                    {{ machine.machine_name }} ({{ machine.machine_code }})
                  </div>
                </div>
              </div>
            </div>

            <div>
              <FormLabel>Assigned To</FormLabel>
              <div class="relative" data-dropdown>
                <button 
                  type="button"
                  class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
                  style="border: 1px solid #cbd5e1 !important;"
                  @click.stop="toggleDropdown(editAssignedDropdownId, showEditAssignedDropdown)"
                >
                  <span class="truncate">{{ editSelectedAssignedLabel }}</span>
                  <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </button>
                <div 
                  v-if="showEditAssignedDropdown" 
                  class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-48 overflow-y-auto"
                >
                  <div 
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': !editFormData.assigned_to }"
                    @click="editFormData.assigned_to = ''; closeDropdown(editAssignedDropdownId)"
                  >
                    Unassigned
                  </div>
                  <div 
                    v-for="user in usersStore.users" 
                    :key="user.id"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                    :class="{ 'bg-primary/10 text-primary': editFormData.assigned_to === user.id }"
                    @click="editFormData.assigned_to = user.id; closeDropdown(editAssignedDropdownId)"
                  >
                    {{ user.first_name }} {{ user.last_name }}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <FormLabel>Quantity</FormLabel>
              <FormInput 
                v-model.number="editFormData.quantity" 
                type="number" 
                min="0"
                :disabled="isEditQuantityDisabled"
                :class="{ 'border-danger': editQuantityExceedsStock }"
              />
              <p v-if="!editFormData.stock_item_id" class="mt-1 text-xs text-slate-500">
                Select a stock item first to enter quantity
              </p>
              <p v-else-if="editQuantityExceedsStock" class="mt-1 text-xs text-danger font-medium">
                Quantity exceeds available stock ({{ editSelectedStock?.quantity }} {{ editSelectedStock?.unit }} available)
              </p>
            </div>

            <div>
              <FormLabel>Start Date</FormLabel>
              <FormInput v-model="editFormData.start_date" type="date" />
            </div>

            <div>
              <FormLabel>Due Date</FormLabel>
              <FormInput v-model="editFormData.due_date" type="date" />
            </div>

            <div class="md:col-span-2">
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="editFormData.notes" rows="2" placeholder="Optional notes..." />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-3 mt-6">
          <Button variant="outline-secondary" @click="showEditModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleEditJob" :disabled="editLoading">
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
          <Dialog.Title class="text-lg font-medium mt-4">Delete Job?</Dialog.Title>
          <Dialog.Description class="text-slate-500 mt-2">
            Are you sure you want to delete "{{ selectedJob?.job_name }}"? This action cannot be undone.
          </Dialog.Description>
          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showDeleteModal = false">
              Cancel
            </Button>
            <Button variant="danger" @click="handleDeleteJob" :disabled="jobsStore.loading">
              Delete
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
