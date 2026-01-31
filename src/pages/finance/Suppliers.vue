<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useSuppliersStore, type Supplier } from "@/stores/suppliers";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const suppliersStore = useSuppliersStore();

const loading = ref(true);
const searchQuery = ref("");
const showModal = ref(false);
const showDeleteModal = ref(false);
const isEditing = ref(false);
const selectedSupplier = ref<Supplier | null>(null);
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  supplier_code: "",
  supplier_name: "",
  contact_person: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  tax_id: "",
  payment_terms: "",
  bank_name: "",
  bank_account: "",
  notes: "",
  is_active: true,
});

const filteredSuppliers = computed(() => {
  if (!searchQuery.value) return suppliersStore.suppliers;
  const query = searchQuery.value.toLowerCase();
  return suppliersStore.suppliers.filter(
    (s) =>
      s.supplier_name.toLowerCase().includes(query) ||
      s.supplier_code?.toLowerCase().includes(query) ||
      s.contact_person?.toLowerCase().includes(query) ||
      s.email?.toLowerCase().includes(query)
  );
});

onMounted(async () => {
  try {
    await suppliersStore.fetchSuppliers();
  } catch (err) {
    console.error("Error loading suppliers:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    supplier_code: "",
    supplier_name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    tax_id: "",
    payment_terms: "",
    bank_name: "",
    bank_account: "",
    notes: "",
    is_active: true,
  };
  formError.value = "";
};

const openCreateModal = async () => {
  resetForm();
  formData.value.supplier_code = await suppliersStore.generateSupplierCode();
  isEditing.value = false;
  showModal.value = true;
};

const openEditModal = (supplier: Supplier) => {
  formData.value = {
    supplier_code: supplier.supplier_code || "",
    supplier_name: supplier.supplier_name,
    contact_person: supplier.contact_person || "",
    email: supplier.email || "",
    phone: supplier.phone || "",
    address: supplier.address || "",
    city: supplier.city || "",
    state: supplier.state || "",
    postal_code: supplier.postal_code || "",
    country: supplier.country || "Malaysia",
    tax_id: supplier.tax_id || "",
    payment_terms: supplier.payment_terms || "",
    bank_name: supplier.bank_name || "",
    bank_account: supplier.bank_account || "",
    notes: supplier.notes || "",
    is_active: supplier.is_active,
  };
  selectedSupplier.value = supplier;
  isEditing.value = true;
  showModal.value = true;
};

const openDeleteModal = (supplier: Supplier) => {
  selectedSupplier.value = supplier;
  showDeleteModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.supplier_name) {
    formError.value = "Supplier name is required";
    return;
  }

  formError.value = "";

  if (isEditing.value && selectedSupplier.value) {
    const { error } = await suppliersStore.updateSupplier(selectedSupplier.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Supplier updated successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await suppliersStore.createSupplier(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Supplier created successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleDelete = async () => {
  if (!selectedSupplier.value) return;

  const { error } = await suppliersStore.deleteSupplier(selectedSupplier.value.id);
  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Supplier deleted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Suppliers</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Supplier
      </Button>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Search -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex items-center gap-4">
        <div class="relative flex-1">
          <Lucide icon="Search" class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <FormInput
            v-model="searchQuery"
            type="text"
            placeholder="Search suppliers..."
            class="pl-10"
          />
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Suppliers Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Code</th>
            <th class="px-5 py-4 font-medium">Supplier Name</th>
            <th class="px-5 py-4 font-medium">Contact Person</th>
            <th class="px-5 py-4 font-medium">Phone</th>
            <th class="px-5 py-4 font-medium">Email</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredSuppliers.length === 0">
            <td colspan="7" class="px-5 py-10 text-center text-slate-500">
              No suppliers found
            </td>
          </tr>
          <tr
            v-for="supplier in filteredSuppliers"
            :key="supplier.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4 font-mono text-sm">{{ supplier.supplier_code }}</td>
            <td class="px-5 py-4 font-medium">{{ supplier.supplier_name }}</td>
            <td class="px-5 py-4">{{ supplier.contact_person || "-" }}</td>
            <td class="px-5 py-4">{{ supplier.phone || "-" }}</td>
            <td class="px-5 py-4">{{ supplier.email || "-" }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  supplier.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                ]"
              >
                {{ supplier.is_active ? "Active" : "Inactive" }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(supplier)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="openDeleteModal(supplier)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create/Edit Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-2xl">
        <Dialog.Title class="text-lg font-medium">
          {{ isEditing ? "Edit Supplier" : "Add Supplier" }}
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <FormLabel>Supplier Code</FormLabel>
              <FormInput v-model="formData.supplier_code" type="text" disabled />
            </div>
            <div>
              <FormLabel>Supplier Name *</FormLabel>
              <FormInput v-model="formData.supplier_name" type="text" placeholder="Enter supplier name" />
            </div>
            <div>
              <FormLabel>Contact Person</FormLabel>
              <FormInput v-model="formData.contact_person" type="text" placeholder="Contact person name" />
            </div>
            <div>
              <FormLabel>Phone</FormLabel>
              <FormInput v-model="formData.phone" type="text" placeholder="Phone number" />
            </div>
            <div>
              <FormLabel>Email</FormLabel>
              <FormInput v-model="formData.email" type="email" placeholder="Email address" />
            </div>
            <div>
              <FormLabel>Tax ID</FormLabel>
              <FormInput v-model="formData.tax_id" type="text" placeholder="Tax ID / SST No." />
            </div>
            <div class="col-span-2">
              <FormLabel>Address</FormLabel>
              <FormInput v-model="formData.address" type="text" placeholder="Street address" />
            </div>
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
            <div>
              <FormLabel>Country</FormLabel>
              <FormInput v-model="formData.country" type="text" placeholder="Country" />
            </div>
            <div>
              <FormLabel>Payment Terms</FormLabel>
              <FormInput v-model="formData.payment_terms" type="text" placeholder="e.g., Net 30" />
            </div>
            <div>
              <FormLabel>Bank Name</FormLabel>
              <FormInput v-model="formData.bank_name" type="text" placeholder="Bank name" />
            </div>
            <div class="col-span-2">
              <FormLabel>Bank Account</FormLabel>
              <FormInput v-model="formData.bank_account" type="text" placeholder="Bank account number" />
            </div>
            <div class="col-span-2">
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
            <div class="col-span-2">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" v-model="formData.is_active" class="form-checkbox" />
                <span>Active</span>
              </label>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleSubmit" :disabled="suppliersStore.loading">
            {{ isEditing ? "Update" : "Create" }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Modal -->
    <Dialog :open="showDeleteModal" @close="showDeleteModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <div class="text-center">
          <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
          <Dialog.Title class="text-lg font-medium mt-4">Delete Supplier?</Dialog.Title>
          <Dialog.Description class="mt-2 text-slate-500">
            Are you sure you want to delete "{{ selectedSupplier?.supplier_name }}"? This action cannot be undone.
          </Dialog.Description>
          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showDeleteModal = false">
              Cancel
            </Button>
            <Button variant="danger" @click="handleDelete">
              Delete
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
