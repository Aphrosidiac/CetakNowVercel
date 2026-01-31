<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useSuppliersStore, type Supplier } from "@/stores/suppliers";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const suppliersStore = useSuppliersStore();

const searchQuery = ref("");
const showAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const selectedSupplier = ref<Supplier | null>(null);

const formData = ref({
  supplier_code: "",
  supplier_name: "",
  contact_person: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  notes: "",
});

const formError = ref("");
const formSuccess = ref("");

const filteredSuppliers = computed(() => {
  if (!searchQuery.value) return suppliersStore.suppliers;

  const query = searchQuery.value.toLowerCase();
  return suppliersStore.suppliers.filter(
    (s) =>
      s.supplier_name.toLowerCase().includes(query) ||
      s.supplier_code.toLowerCase().includes(query) ||
      s.contact_person?.toLowerCase().includes(query)
  );
});

onMounted(async () => {
  await suppliersStore.fetchSuppliers();
});

const resetForm = () => {
  formData.value = {
    supplier_code: "",
    supplier_name: "",
    contact_person: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    notes: "",
  };
  formError.value = "";
};

const openAddModal = async () => {
  resetForm();
  formData.value.supplier_code = await suppliersStore.generateSupplierCode();
  showAddModal.value = true;
};

const openEditModal = (supplier: Supplier) => {
  selectedSupplier.value = supplier;
  formData.value = {
    supplier_code: supplier.supplier_code,
    supplier_name: supplier.supplier_name,
    contact_person: supplier.contact_person || "",
    phone: supplier.phone || "",
    email: supplier.email || "",
    address: supplier.address || "",
    city: supplier.city || "",
    state: supplier.state || "",
    postal_code: supplier.postal_code || "",
    country: supplier.country || "Malaysia",
    notes: supplier.notes || "",
  };
  formError.value = "";
  showEditModal.value = true;
};

const openDeleteModal = (supplier: Supplier) => {
  selectedSupplier.value = supplier;
  showDeleteModal.value = true;
};

const handleAddSupplier = async () => {
  formError.value = "";

  if (!formData.value.supplier_code || !formData.value.supplier_name) {
    formError.value = "Supplier code and name are required";
    return;
  }

  const { error } = await suppliersStore.createSupplier({
    supplier_code: formData.value.supplier_code,
    supplier_name: formData.value.supplier_name,
    contact_person: formData.value.contact_person,
    phone: formData.value.phone,
    email: formData.value.email,
    address: formData.value.address,
    city: formData.value.city,
    state: formData.value.state,
    postal_code: formData.value.postal_code,
    country: formData.value.country,
    notes: formData.value.notes,
  });

  if (error) {
    formError.value = error;
  } else {
    showAddModal.value = false;
    formSuccess.value = "Supplier added successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleEditSupplier = async () => {
  if (!selectedSupplier.value) return;
  formError.value = "";

  const { error } = await suppliersStore.updateSupplier(selectedSupplier.value.id, {
    supplier_code: formData.value.supplier_code,
    supplier_name: formData.value.supplier_name,
    contact_person: formData.value.contact_person,
    phone: formData.value.phone,
    email: formData.value.email,
    address: formData.value.address,
    city: formData.value.city,
    state: formData.value.state,
    postal_code: formData.value.postal_code,
    country: formData.value.country,
    notes: formData.value.notes,
  });

  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "Supplier updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDeleteSupplier = async () => {
  if (!selectedSupplier.value) return;

  const { error } = await suppliersStore.deleteSupplier(selectedSupplier.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Supplier deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Suppliers</h2>
      <div class="w-full sm:w-auto flex mt-4 sm:mt-0">
        <Button variant="primary" class="shadow-md" @click="openAddModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add Supplier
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
              placeholder="Search suppliers..."
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Suppliers Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Code</th>
            <th class="px-5 py-3 font-medium">Supplier Name</th>
            <th class="px-5 py-3 font-medium">Contact Person</th>
            <th class="px-5 py-3 font-medium">Phone</th>
            <th class="px-5 py-3 font-medium">Email</th>
            <th class="px-5 py-3 font-medium">Location</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="supplier in filteredSuppliers"
            :key="supplier.id"
            class="border-b border-slate-200 dark:border-darkmode-400"
          >
            <td class="px-5 py-4">
              <span class="font-mono text-sm bg-slate-100 dark:bg-darkmode-400 px-2 py-1 rounded">
                {{ supplier.supplier_code }}
              </span>
            </td>
            <td class="px-5 py-4 font-medium">{{ supplier.supplier_name }}</td>
            <td class="px-5 py-4 text-slate-500">{{ supplier.contact_person || "-" }}</td>
            <td class="px-5 py-4">{{ supplier.phone || "-" }}</td>
            <td class="px-5 py-4">{{ supplier.email || "-" }}</td>
            <td class="px-5 py-4 text-slate-500">
              {{ supplier.city ? `${supplier.city}, ${supplier.state || ""}` : "-" }}
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  supplier.is_active
                    ? 'bg-success/20 text-success'
                    : 'bg-danger/20 text-danger',
                ]"
              >
                {{ supplier.is_active ? "Active" : "Inactive" }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(supplier)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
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

      <!-- Empty State -->
      <div
        v-if="filteredSuppliers.length === 0"
        class="p-10 text-center"
      >
        <Lucide icon="Building2" class="w-12 h-12 mx-auto text-slate-300" />
        <div class="mt-4 text-slate-500">No suppliers found</div>
        <Button variant="primary" class="mt-4" @click="openAddModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add First Supplier
        </Button>
      </div>
    </div>

    <!-- Add Supplier Modal -->
    <Dialog
      :open="showAddModal"
      @close="showAddModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Add Supplier</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showAddModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <FormLabel>Supplier Code *</FormLabel>
              <FormInput v-model="formData.supplier_code" placeholder="e.g., SUP-0001" />
            </div>
            <div>
              <FormLabel>Supplier Name *</FormLabel>
              <FormInput v-model="formData.supplier_name" placeholder="Company name" />
            </div>
            <div>
              <FormLabel>Contact Person</FormLabel>
              <FormInput v-model="formData.contact_person" placeholder="Contact name" />
            </div>
            <div>
              <FormLabel>Phone</FormLabel>
              <FormInput v-model="formData.phone" placeholder="Phone number" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Email</FormLabel>
              <FormInput v-model="formData.email" type="email" placeholder="Email address" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Address</FormLabel>
              <FormTextarea v-model="formData.address" placeholder="Street address" rows="2" />
            </div>
            <div>
              <FormLabel>City</FormLabel>
              <FormInput v-model="formData.city" placeholder="City" />
            </div>
            <div>
              <FormLabel>State</FormLabel>
              <FormInput v-model="formData.state" placeholder="State" />
            </div>
            <div>
              <FormLabel>Postal Code</FormLabel>
              <FormInput v-model="formData.postal_code" placeholder="Postal code" />
            </div>
            <div>
              <FormLabel>Country</FormLabel>
              <FormInput v-model="formData.country" placeholder="Country" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes..." rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showAddModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleAddSupplier" :disabled="suppliersStore.loading">
            Add Supplier
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Supplier Modal -->
    <Dialog
      :open="showEditModal"
      @close="showEditModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Edit Supplier</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showEditModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <FormLabel>Supplier Code *</FormLabel>
              <FormInput v-model="formData.supplier_code" placeholder="e.g., SUP-0001" />
            </div>
            <div>
              <FormLabel>Supplier Name *</FormLabel>
              <FormInput v-model="formData.supplier_name" placeholder="Company name" />
            </div>
            <div>
              <FormLabel>Contact Person</FormLabel>
              <FormInput v-model="formData.contact_person" placeholder="Contact name" />
            </div>
            <div>
              <FormLabel>Phone</FormLabel>
              <FormInput v-model="formData.phone" placeholder="Phone number" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Email</FormLabel>
              <FormInput v-model="formData.email" type="email" placeholder="Email address" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Address</FormLabel>
              <FormTextarea v-model="formData.address" placeholder="Street address" rows="2" />
            </div>
            <div>
              <FormLabel>City</FormLabel>
              <FormInput v-model="formData.city" placeholder="City" />
            </div>
            <div>
              <FormLabel>State</FormLabel>
              <FormInput v-model="formData.state" placeholder="State" />
            </div>
            <div>
              <FormLabel>Postal Code</FormLabel>
              <FormInput v-model="formData.postal_code" placeholder="Postal code" />
            </div>
            <div>
              <FormLabel>Country</FormLabel>
              <FormInput v-model="formData.country" placeholder="Country" />
            </div>
            <div class="md:col-span-2">
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes..." rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showEditModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleEditSupplier" :disabled="suppliersStore.loading">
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
          <div class="mt-5 text-3xl">Delete Supplier?</div>
          <div class="mt-2 text-slate-500">
            Are you sure you want to delete "{{ selectedSupplier?.supplier_name }}"?<br />
            This action cannot be undone.
          </div>
        </div>
        <div class="px-5 pb-8 text-center">
          <Button variant="outline-secondary" class="mr-2 w-24" @click="showDeleteModal = false">
            Cancel
          </Button>
          <Button variant="danger" class="w-24" @click="handleDeleteSupplier" :disabled="suppliersStore.loading">
            Delete
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
