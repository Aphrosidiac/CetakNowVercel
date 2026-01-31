<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { supabase } from "@/lib/supabase";
import { useProductionJobsStore, type JobPriority, type JobStatus } from "@/stores/productionJobs";
import { useMachinesStore } from "@/stores/machines";
import { useCustomersStore } from "@/stores/customers";
import { useUsersStore } from "@/stores/users";
import { useStockItemsStore } from "@/stores/stockItems";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const router = useRouter();
const route = useRoute();
const jobsStore = useProductionJobsStore();
const machinesStore = useMachinesStore();
const customersStore = useCustomersStore();
const usersStore = useUsersStore();
const stockItemsStore = useStockItemsStore();

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();
const customerDropdownId = "jobform-customer";
const priorityDropdownId = "jobform-priority";
const statusDropdownId = "jobform-status";
const machineDropdownId = "jobform-machine";
const assignedToDropdownId = "jobform-assigned";
const stockDropdownId = "jobform-stock";

const showCustomerDropdown = computed(() => isDropdownOpen(customerDropdownId));
const showPriorityDropdown = computed(() => isDropdownOpen(priorityDropdownId));
const showStatusDropdown = computed(() => isDropdownOpen(statusDropdownId));
const showMachineDropdown = computed(() => isDropdownOpen(machineDropdownId));
const showAssignedToDropdown = computed(() => isDropdownOpen(assignedToDropdownId));
const showStockDropdown = computed(() => isDropdownOpen(stockDropdownId));

const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

// Selected labels
const selectedCustomerLabel = computed(() => {
  if (!formData.value.customer_id) return "No Customer";
  const found = customersStore.customers.find(c => c.id === formData.value.customer_id);
  return found?.company_name || "No Customer";
});

const selectedPriorityLabel = computed(() => {
  const found = jobsStore.priorities.find(p => p.value === formData.value.priority);
  return found?.label || "Normal";
});

const selectedStatusLabel = computed(() => {
  const found = jobsStore.statuses.find(s => s.value === formData.value.status);
  return found?.label || "Pending";
});

const selectedMachineLabel = computed(() => {
  if (!formData.value.machine_id) return "No Machine";
  const found = machinesStore.activeMachines.find(m => m.id === formData.value.machine_id);
  return found ? `${found.machine_name} (${found.machine_code})` : "No Machine";
});

const selectedAssignedToLabel = computed(() => {
  if (!formData.value.assigned_to) return "Unassigned";
  const found = usersStore.users.find(u => u.id === formData.value.assigned_to);
  return found ? `${found.first_name} ${found.last_name}` : "Unassigned";
});

const selectedStockLabel = computed(() => {
  if (!formData.value.stock_item_id) return "No Stock Selected";
  const found = stockItemsStore.availableStock.find(s => s.id === formData.value.stock_item_id);
  return found ? `${found.item_name} (${found.quantity} ${found.unit} available)` : "No Stock Selected";
});

// Get selected stock item for validation
const selectedStock = computed(() => {
  if (!formData.value.stock_item_id) return null;
  return stockItemsStore.availableStock.find(s => s.id === formData.value.stock_item_id) || null;
});

// Check if quantity exceeds available stock
const quantityExceedsStock = computed(() => {
  if (!selectedStock.value) return false;
  return formData.value.quantity > selectedStock.value.quantity;
});

// Quantity input should be disabled until stock is selected
const isQuantityDisabled = computed(() => {
  return !formData.value.stock_item_id;
});

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const isEditMode = computed(() => !!route.params.id);
const jobId = computed(() => route.params.id as string);

const loading = ref(false);
const formError = ref("");

const formData = ref({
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

onMounted(async () => {
  console.log("JobForm mounted, fetching data...");
  await Promise.all([
    machinesStore.fetchMachines(),
    customersStore.fetchCustomers(),
    usersStore.fetchUsers(),
    stockItemsStore.fetchStockItems(),
  ]);
  console.log("Data fetched:", {
    machines: machinesStore.machines.length,
    customers: customersStore.customers.length,
    users: usersStore.users.length,
  });

  if (isEditMode.value) {
    await loadJob();
  }
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const loadJob = async () => {
  loading.value = true;
  
  try {
    const { data: job, error } = await supabase
      .from("production_jobs")
      .select("*")
      .eq("id", jobId.value)
      .single();
    
    console.log("Loading job for edit:", jobId.value, job, error);
    
    if (error) {
      formError.value = "Failed to load job: " + error.message;
      loading.value = false;
      return;
    }
    
    if (job) {
      formData.value = {
        job_name: job.job_name,
        customer_id: job.customer_id || "",
        priority: job.priority,
        status: job.status,
        machine_id: job.machine_id || "",
        assigned_to: job.assigned_to || "",
        stock_item_id: job.stock_item_id || "",
        quantity: job.quantity,
        completed_qty: job.completed_qty,
        start_date: job.start_date || "",
        due_date: job.due_date || "",
        notes: job.notes || "",
      };
    } else {
      formError.value = "Job not found";
    }
  } catch (err) {
    formError.value = "Error loading job";
    console.error(err);
  }
  
  loading.value = false;
};

const handleSubmit = async () => {
  formError.value = "";

  if (!formData.value.job_name) {
    formError.value = "Job name is required";
    return;
  }

  // Validate stock quantity
  if (formData.value.stock_item_id && quantityExceedsStock.value) {
    formError.value = `Quantity (${formData.value.quantity}) exceeds available stock (${selectedStock.value?.quantity} ${selectedStock.value?.unit})`;
    return;
  }

  loading.value = true;

  const jobInput = {
    job_name: formData.value.job_name,
    customer_id: formData.value.customer_id || null,
    priority: formData.value.priority,
    status: formData.value.status,
    machine_id: formData.value.machine_id || null,
    assigned_to: formData.value.assigned_to || null,
    stock_item_id: formData.value.stock_item_id || null,
    stock_quantity_used: formData.value.quantity, // Use same quantity for stock deduction
    quantity: formData.value.quantity,
    start_date: formData.value.start_date || null,
    due_date: formData.value.due_date || null,
    notes: formData.value.notes,
  };

  let result;
  if (isEditMode.value) {
    result = await jobsStore.updateJob(jobId.value, {
      ...jobInput,
      completed_qty: formData.value.completed_qty,
    } as Parameters<typeof jobsStore.updateJob>[1]);
  } else {
    console.log("Creating job with input:", jobInput);
    result = await jobsStore.createJob(jobInput);
    console.log("Create job result:", result);
  }

  loading.value = false;

  if (result.error) {
    formError.value = result.error;
    console.error("Job creation error:", result.error);
  } else {
    // Refresh stock data if we used stock
    if (formData.value.stock_item_id) {
      await stockItemsStore.fetchStockItems();
    }
    router.push({ name: "job_list" });
  }
};

const goBack = () => {
  router.push({ name: "job_list" });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex items-center">
      <button class="mr-4" @click="goBack">
        <Lucide icon="ArrowLeft" class="w-5 h-5" />
      </button>
      <h2 class="text-lg font-medium">
        {{ isEditMode ? "Edit Job" : "Create Job" }}
      </h2>
    </div>

    <!-- Form -->
    <div class="intro-y box p-5 mt-5">
      <Alert v-if="formError" variant="soft-danger" class="mb-5">
        {{ formError }}
      </Alert>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <!-- Job Name -->
        <div class="md:col-span-2">
          <FormLabel>Job Name *</FormLabel>
          <FormInput
            v-model="formData.job_name"
            placeholder="e.g., Business Cards for ABC Corp"
          />
        </div>

        <!-- Customer -->
        <div>
          <FormLabel>Customer</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(customerDropdownId, showCustomerDropdown)"
            >
              <span class="truncate">{{ selectedCustomerLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showCustomerDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.customer_id === '' }"
                @click="formData.customer_id = ''; closeDropdown(customerDropdownId)"
              >
                No Customer
              </div>
              <div 
                v-for="customer in customersStore.customers" 
                :key="customer.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.customer_id === customer.id }"
                @click="formData.customer_id = customer.id; closeDropdown(customerDropdownId)"
              >
                {{ customer.company_name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Priority -->
        <div>
          <FormLabel>Priority</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(priorityDropdownId, showPriorityDropdown)"
            >
              <span class="truncate">{{ selectedPriorityLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showPriorityDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                v-for="priority in jobsStore.priorities" 
                :key="priority.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.priority === priority.value }"
                @click="formData.priority = priority.value as JobPriority; closeDropdown(priorityDropdownId)"
              >
                {{ priority.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Status -->
        <div>
          <FormLabel>Status</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(statusDropdownId, showStatusDropdown)"
            >
              <span class="truncate">{{ selectedStatusLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showStatusDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                v-for="status in jobsStore.statuses" 
                :key="status.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.status === status.value }"
                @click="formData.status = status.value as JobStatus; closeDropdown(statusDropdownId)"
              >
                {{ status.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Machine -->
        <div>
          <FormLabel>Assign Machine</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(machineDropdownId, showMachineDropdown)"
            >
              <span class="truncate">{{ selectedMachineLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showMachineDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.machine_id === '' }"
                @click="formData.machine_id = ''; closeDropdown(machineDropdownId)"
              >
                No Machine
              </div>
              <div 
                v-for="machine in machinesStore.activeMachines" 
                :key="machine.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.machine_id === machine.id }"
                @click="formData.machine_id = machine.id; closeDropdown(machineDropdownId)"
              >
                {{ machine.machine_name }} ({{ machine.machine_code }})
              </div>
            </div>
          </div>
        </div>

        <!-- Assigned To -->
        <div>
          <FormLabel>Assign To</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(assignedToDropdownId, showAssignedToDropdown)"
            >
              <span class="truncate">{{ selectedAssignedToLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showAssignedToDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.assigned_to === '' }"
                @click="formData.assigned_to = ''; closeDropdown(assignedToDropdownId)"
              >
                Unassigned
              </div>
              <div 
                v-for="user in usersStore.users" 
                :key="user.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.assigned_to === user.id }"
                @click="formData.assigned_to = user.id; closeDropdown(assignedToDropdownId)"
              >
                {{ user.first_name }} {{ user.last_name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Stock Item -->
        <div>
          <FormLabel>Stock Item (Material)</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(stockDropdownId, showStockDropdown)"
            >
              <span class="truncate">{{ selectedStockLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showStockDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.stock_item_id === '' }"
                @click="formData.stock_item_id = ''; closeDropdown(stockDropdownId)"
              >
                No Stock Selected
              </div>
              <div 
                v-for="stock in stockItemsStore.availableStock" 
                :key="stock.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.stock_item_id === stock.id }"
                @click="formData.stock_item_id = stock.id; closeDropdown(stockDropdownId)"
              >
                {{ stock.item_name }} ({{ stock.quantity }} {{ stock.unit }} available)
              </div>
            </div>
          </div>
        </div>

        <!-- Quantity -->
        <div>
          <FormLabel>Quantity</FormLabel>
          <FormInput
            v-model.number="formData.quantity"
            type="number"
            min="0"
            placeholder="e.g., 100"
            :disabled="isQuantityDisabled"
            :class="{ 'border-danger': quantityExceedsStock }"
          />
          <p v-if="!formData.stock_item_id" class="mt-1 text-xs text-slate-500">
            Select a stock item first to enter quantity
          </p>
          <p v-else-if="quantityExceedsStock" class="mt-1 text-xs text-danger font-medium">
            Quantity exceeds available stock ({{ selectedStock?.quantity }} {{ selectedStock?.unit }} available)
          </p>
          <p v-else-if="formData.stock_item_id" class="mt-1 text-xs text-slate-500">
            This amount will be deducted from stock when job is created
          </p>
        </div>

        <!-- Completed Qty (Edit mode only) -->
        <div v-if="isEditMode">
          <FormLabel>Completed Quantity</FormLabel>
          <FormInput
            v-model.number="formData.completed_qty"
            type="number"
            min="0"
            :max="formData.quantity"
          />
        </div>

        <!-- Start Date -->
        <div>
          <FormLabel>Start Date</FormLabel>
          <FormInput v-model="formData.start_date" type="date" />
        </div>

        <!-- Due Date -->
        <div>
          <FormLabel>Due Date</FormLabel>
          <FormInput v-model="formData.due_date" type="date" />
        </div>

        <!-- Notes -->
        <div class="md:col-span-2">
          <FormLabel>Notes</FormLabel>
          <FormTextarea
            v-model="formData.notes"
            placeholder="Additional production notes..."
            rows="3"
          />
        </div>
      </div>

      <!-- Actions -->
      <div class="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-200 dark:border-darkmode-400">
        <Button variant="outline-secondary" @click="goBack">
          Cancel
        </Button>
        <Button variant="primary" @click="handleSubmit" :disabled="loading">
          <Lucide v-if="loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          {{ isEditMode ? "Save Changes" : "Create Job" }}
        </Button>
      </div>
    </div>
  </div>
</template>
