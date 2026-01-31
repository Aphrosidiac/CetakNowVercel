<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useCustomersStore, type Customer, type CustomerFormData } from "@/stores/customers";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const customersStore = useCustomersStore();

const searchQuery = ref("");
const showModal = ref(false);
const showDeleteModal = ref(false);
const editingCustomer = ref<Customer | null>(null);
const deletingCustomer = ref<Customer | null>(null);

const formData = ref<CustomerFormData>({
  customer_code: "",
  company_name: "",
  contact_person: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  tax_id: "",
  birthday: "",
  notes: "",
  is_active: true,
});

const formError = ref("");
const formSuccess = ref("");

// Pagination
const currentPage = ref(1);
const pageSize = ref(10);

const filteredCustomers = computed(() => {
  let result = customersStore.customers;
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (c) =>
        c.company_name.toLowerCase().includes(query) ||
        c.contact_person?.toLowerCase().includes(query) ||
        c.email?.toLowerCase().includes(query) ||
        c.customer_code?.toLowerCase().includes(query)
    );
  }
  
  return result;
});

const paginatedCustomers = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredCustomers.value.slice(start, end);
});

const totalPages = computed(() => Math.ceil(filteredCustomers.value.length / pageSize.value));

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to tab to ensure fresh data
    await customersStore.fetchCustomers(true);
  }
};

onMounted(async () => {
  await customersStore.fetchCustomers();
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  // Clean up event listener
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

const resetForm = () => {
  formData.value = {
    customer_code: "",
    company_name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    tax_id: "",
    birthday: "",
    notes: "",
    is_active: true,
  };
  formError.value = "";
};

const openAddModal = () => {
  editingCustomer.value = null;
  resetForm();
  showModal.value = true;
};

const openEditModal = (customer: Customer) => {
  editingCustomer.value = customer;
  formData.value = {
    customer_code: customer.customer_code || "",
    company_name: customer.company_name,
    contact_person: customer.contact_person || "",
    email: customer.email || "",
    phone: customer.phone || "",
    address: customer.address || "",
    city: customer.city || "",
    state: customer.state || "",
    postal_code: customer.postal_code || "",
    country: customer.country || "Malaysia",
    tax_id: customer.tax_id || "",
    birthday: customer.birthday || "",
    notes: customer.notes || "",
    is_active: customer.is_active,
  };
  formError.value = "";
  showModal.value = true;
};

const openDeleteModal = (customer: Customer) => {
  deletingCustomer.value = customer;
  showDeleteModal.value = true;
};

const handleSave = async () => {
  formError.value = "";
  
  if (!formData.value.company_name) {
    formError.value = "Company name is required";
    return;
  }

  if (editingCustomer.value) {
    const { error } = await customersStore.updateCustomer(editingCustomer.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Customer updated successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await customersStore.createCustomer(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Customer created successfully!";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleDelete = async () => {
  if (!deletingCustomer.value) return;

  const { error } = await customersStore.deleteCustomer(deletingCustomer.value.id);
  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Customer deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const goToPage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
  }
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Customers</h2>
      <Button variant="primary" @click="openAddModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Customer
      </Button>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Search & Stats -->
    <div class="grid grid-cols-12 gap-6 mt-5">
      <div class="col-span-12 lg:col-span-3">
        <div class="box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <Lucide icon="Users" class="w-6 h-6 text-primary" />
            </div>
            <div class="ml-4">
              <div class="text-2xl font-bold">{{ customersStore.customers.length }}</div>
              <div class="text-slate-500 text-sm">Total Customers</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 lg:col-span-3">
        <div class="box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center">
              <Lucide icon="UserCheck" class="w-6 h-6 text-success" />
            </div>
            <div class="ml-4">
              <div class="text-2xl font-bold">
                {{ customersStore.customers.filter(c => c.is_active).length }}
              </div>
              <div class="text-slate-500 text-sm">Active</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="box mt-5">
      <div class="p-5 border-b border-slate-200 dark:border-darkmode-400">
        <div class="flex flex-col sm:flex-row gap-3">
          <div class="flex-1 relative">
            <Lucide icon="Search" class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500" />
            <FormInput
              v-model="searchQuery"
              type="text"
              class="pl-10"
              placeholder="Search customers..."
            />
          </div>
          <select
            v-model="pageSize"
            class="px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
          >
            <option :value="10">10 per page</option>
            <option :value="25">25 per page</option>
            <option :value="50">50 per page</option>
          </select>
        </div>
      </div>

      <div class="overflow-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="bg-slate-100 dark:bg-darkmode-400">
              <th class="px-5 py-3 font-medium">Code</th>
              <th class="px-5 py-3 font-medium">Company</th>
              <th class="px-5 py-3 font-medium">Contact</th>
              <th class="px-5 py-3 font-medium">Email</th>
              <th class="px-5 py-3 font-medium">Phone</th>
              <th class="px-5 py-3 font-medium">Status</th>
              <th class="px-5 py-3 font-medium text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="customer in paginatedCustomers"
              :key="customer.id"
              class="border-b border-slate-200 dark:border-darkmode-400 hover:bg-slate-50 dark:hover:bg-darkmode-400"
            >
              <td class="px-5 py-4 font-medium">{{ customer.customer_code || '-' }}</td>
              <td class="px-5 py-4">
                <div class="font-medium">{{ customer.company_name }}</div>
                <div class="text-xs text-slate-500">{{ customer.city }}, {{ customer.country }}</div>
              </td>
              <td class="px-5 py-4">{{ customer.contact_person || '-' }}</td>
              <td class="px-5 py-4 text-slate-500">{{ customer.email || '-' }}</td>
              <td class="px-5 py-4 text-slate-500">{{ customer.phone || '-' }}</td>
              <td class="px-5 py-4">
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    customer.is_active ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger',
                  ]"
                >
                  {{ customer.is_active ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td class="px-5 py-4">
                <div class="flex items-center justify-center gap-2">
                  <button class="text-primary hover:text-primary/80" @click="openEditModal(customer)">
                    <Lucide icon="Pencil" class="w-4 h-4" />
                  </button>
                  <button class="text-danger hover:text-danger/80" @click="openDeleteModal(customer)">
                    <Lucide icon="Trash2" class="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="customersStore.loading && paginatedCustomers.length === 0">
              <td colspan="7" class="px-5 py-10 text-center text-slate-500">
                <Lucide icon="Loader2" class="w-12 h-12 mx-auto mb-3 text-primary animate-spin" />
                <p>Loading customers...</p>
              </td>
            </tr>
            <tr v-else-if="paginatedCustomers.length === 0">
              <td colspan="7" class="px-5 py-10 text-center text-slate-500">
                <Lucide icon="Users" class="w-12 h-12 mx-auto mb-3 text-slate-300" />
                <p>No customers found</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="text-slate-500 text-sm">
          Showing {{ (currentPage - 1) * pageSize + 1 }} to {{ Math.min(currentPage * pageSize, filteredCustomers.length) }} of {{ filteredCustomers.length }} entries
        </div>
        <div class="flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            :disabled="currentPage === 1"
            @click="goToPage(currentPage - 1)"
          >
            <Lucide icon="ChevronLeft" class="w-4 h-4" />
          </Button>
          <template v-for="page in totalPages" :key="page">
            <Button
              v-if="page === 1 || page === totalPages || (page >= currentPage - 1 && page <= currentPage + 1)"
              :variant="page === currentPage ? 'primary' : 'outline-secondary'"
              size="sm"
              @click="goToPage(page)"
            >
              {{ page }}
            </Button>
          </template>
          <Button
            variant="outline-secondary"
            size="sm"
            :disabled="currentPage === totalPages"
            @click="goToPage(currentPage + 1)"
          >
            <Lucide icon="ChevronRight" class="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>

    <!-- Add/Edit Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
          <div class="fixed inset-0 bg-black/60" @click="showModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-2xl p-6 z-10 animate-modal-in max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingCustomer ? 'Edit' : 'Add' }} Customer</h3>
              <button @click="showModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <Alert v-if="formError" variant="soft-danger" class="mb-5">{{ formError }}</Alert>

            <form @submit.prevent="handleSave">
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>Customer Code</FormLabel>
                  <FormInput v-model="formData.customer_code" type="text" placeholder="e.g. CUST001" />
                </div>
                <div>
                  <FormLabel>Company Name *</FormLabel>
                  <FormInput v-model="formData.company_name" type="text" placeholder="Company name" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Contact Person</FormLabel>
                  <FormInput v-model="formData.contact_person" type="text" placeholder="Contact person" />
                </div>
                <div>
                  <FormLabel>Birthday</FormLabel>
                  <FormInput v-model="formData.birthday" type="date" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Tax ID / SST No.</FormLabel>
                  <FormInput v-model="formData.tax_id" type="text" placeholder="Tax ID" />
                </div>
                <div>
                  <!-- Empty for alignment -->
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Email</FormLabel>
                  <FormInput v-model="formData.email" type="email" placeholder="Email address" />
                </div>
                <div>
                  <FormLabel>Phone</FormLabel>
                  <FormInput v-model="formData.phone" type="tel" placeholder="Phone number" />
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Address</FormLabel>
                <FormTextarea v-model="formData.address" placeholder="Street address" rows="2" />
              </div>

              <div class="grid grid-cols-3 gap-4 mt-3">
                <div>
                  <FormLabel>City</FormLabel>
                  <FormInput v-model="formData.city" type="text" placeholder="City" />
                </div>
                <div>
                  <FormLabel>State</FormLabel>
                  <FormInput v-model="formData.state" type="text" placeholder="State" />
                </div>
                <div>
                  <FormLabel>Postal Code</FormLabel>
                  <FormInput v-model="formData.postal_code" type="text" placeholder="Postal code" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Country</FormLabel>
                  <FormInput v-model="formData.country" type="text" placeholder="Country" />
                </div>
                <div>
                  <FormLabel>Status</FormLabel>
                  <div class="flex items-center gap-4 mt-2">
                    <label class="flex items-center cursor-pointer">
                      <input type="radio" v-model="formData.is_active" :value="true" class="w-4 h-4" />
                      <span class="ml-2 text-sm">Active</span>
                    </label>
                    <label class="flex items-center cursor-pointer">
                      <input type="radio" v-model="formData.is_active" :value="false" class="w-4 h-4" />
                      <span class="ml-2 text-sm">Inactive</span>
                    </label>
                  </div>
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Notes</FormLabel>
                <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
              </div>

              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="customersStore.loading">
                  {{ customersStore.loading ? 'Saving...' : 'Save' }}
                </Button>
              </div>
            </form>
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
        leave-to-class="opacity-0"
      >
        <div v-if="showDeleteModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeleteModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete Customer?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete <strong>{{ deletingCustomer?.company_name }}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
              <Button variant="danger" :disabled="customersStore.loading" @click="handleDelete">
                {{ customersStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
