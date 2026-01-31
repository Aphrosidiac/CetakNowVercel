<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useCreditNotesStore, type CreditNote } from "@/stores/creditNotes";
import { useCustomersStore } from "@/stores/customers";
import { useSuppliersStore } from "@/stores/suppliers";
import { useAuthStore } from "@/stores/auth";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const creditNotesStore = useCreditNotesStore();
const customersStore = useCustomersStore();
const suppliersStore = useSuppliersStore();
const authStore = useAuthStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showModal = ref(false);
const showMarkReceivedModal = ref(false);
const selectedCreditNote = ref<CreditNote | null>(null);
const filterType = ref("");
const filterStatus = ref("");
const formError = ref("");
const formSuccess = ref("");

const paymentData = ref({
  bank_account_id: "",
});

const formData = ref({
  credit_type: "customer" as "customer" | "supplier",
  customer_id: "",
  supplier_id: "",
  original_document_type: "",
  original_document_id: "",
  amount: 0,
  reason: "",
  notes: "",
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "applied", label: "Applied" },
  { value: "cancelled", label: "Cancelled" },
];

const typeOptions = [
  { value: "", label: "All Types" },
  { value: "customer", label: "Customer" },
  { value: "supplier", label: "Supplier" },
];

const customerOptions = computed(() =>
  customersStore.customers.map((c) => ({ value: c.id, label: c.company_name }))
);

const supplierOptions = computed(() =>
  suppliersStore.activeSuppliers.map((s) => ({ value: s.id, label: s.supplier_name }))
);

const bankAccountOptions = computed(() =>
  bankAccountsStore.activeAccounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number}`,
  }))
);

const filteredCreditNotes = computed(() => {
  let result = creditNotesStore.creditNotes;
  
  if (filterType.value) {
    result = result.filter((cn) => cn.credit_type === filterType.value);
  }
  
  if (filterStatus.value) {
    result = result.filter((cn) => cn.status === filterStatus.value);
  }
  
  return result;
});

onMounted(async () => {
  try {
    await Promise.all([
      creditNotesStore.fetchCreditNotes(),
      customersStore.fetchCustomers(),
      suppliersStore.fetchSuppliers(),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading credit notes:", err);
  } finally {
    loading.value = false;
  }
});

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const resetForm = () => {
  formData.value = {
    credit_type: "customer",
    customer_id: "",
    supplier_id: "",
    original_document_type: "",
    original_document_id: "",
    amount: 0,
    reason: "",
    notes: "",
  };
  formError.value = "";
};

const openCreateModal = (type: "customer" | "supplier") => {
  resetForm();
  formData.value.credit_type = type;
  showModal.value = true;
};

const handleSubmit = async () => {
  if (formData.value.credit_type === "customer" && !formData.value.customer_id) {
    formError.value = "Please select a customer";
    return;
  }
  if (formData.value.credit_type === "supplier" && !formData.value.supplier_id) {
    formError.value = "Please select a supplier";
    return;
  }
  if (formData.value.amount <= 0) {
    formError.value = "Amount must be greater than 0";
    return;
  }
  if (!formData.value.reason) {
    formError.value = "Reason is required";
    return;
  }

  formError.value = "";

  const { error } = await creditNotesStore.createCreditNote({
    credit_type: formData.value.credit_type,
    customer_id: formData.value.credit_type === "customer" ? formData.value.customer_id : undefined,
    supplier_id: formData.value.credit_type === "supplier" ? formData.value.supplier_id : undefined,
    amount: formData.value.amount,
    reason: formData.value.reason,
    notes: formData.value.notes || undefined,
  });

  if (error) {
    formError.value = error;
  } else {
    showModal.value = false;
    formSuccess.value = "Credit note created successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleApprove = async (creditNote: CreditNote) => {
  const { error } = await creditNotesStore.approveCreditNote(creditNote.id, authStore.profile?.id || "");
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Credit note approved";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const openMarkReceivedModal = (creditNote: CreditNote) => {
  selectedCreditNote.value = creditNote;
  paymentData.value.bank_account_id = "";
  showMarkReceivedModal.value = true;
};

const handleMarkReceived = async () => {
  if (!selectedCreditNote.value) return;
  if (!paymentData.value.bank_account_id) {
    formError.value = "Please select a bank account";
    return;
  }

  formError.value = "";

  const { error } = await creditNotesStore.markAsReceived(
    selectedCreditNote.value.id,
    paymentData.value.bank_account_id
  );

  if (error) {
    formError.value = error;
  } else {
    showMarkReceivedModal.value = false;
    formSuccess.value = "Credit note marked as received";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleCancel = async (id: string) => {
  if (!confirm("Are you sure you want to cancel this credit note?")) return;

  const { error } = await creditNotesStore.cancelCreditNote(id);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Credit note cancelled";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    case "approved":
      return { bg: "bg-blue-100", text: "text-blue-700" };
    case "applied":
      return { bg: "bg-green-100", text: "text-green-700" };
    case "cancelled":
      return { bg: "bg-red-100", text: "text-red-700" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700" };
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Credit Notes / Refunds</h2>
      <div class="flex gap-2">
        <Button variant="outline-primary" @click="openCreateModal('customer')">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Customer Credit
        </Button>
        <Button variant="outline-primary" @click="openCreateModal('supplier')">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Supplier Credit
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="Users" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Customer Credits</div>
            <div class="text-xl font-bold">{{ formatCurrency(creditNotesStore.totalCustomerCredits) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
            <Lucide icon="Building2" class="w-6 h-6 text-purple-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Supplier Credits</div>
            <div class="text-xl font-bold">{{ formatCurrency(creditNotesStore.totalSupplierCredits) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending Approval</div>
            <div class="text-xl font-bold">{{ creditNotesStore.pendingCreditNotes.length }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex items-center gap-4">
        <CustomDropdown
          v-model="filterType"
          :options="typeOptions"
          placeholder="All Types"
          width="160px"
        />
        <CustomDropdown
          v-model="filterStatus"
          :options="statusOptions"
          placeholder="All Status"
          width="160px"
        />
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Credit Notes Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">CN Number</th>
            <th class="px-5 py-4 font-medium">Type</th>
            <th class="px-5 py-4 font-medium">Party</th>
            <th class="px-5 py-4 font-medium text-right">Amount</th>
            <th class="px-5 py-4 font-medium">Reason</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredCreditNotes.length === 0">
            <td colspan="7" class="px-5 py-10 text-center text-slate-500">
              No credit notes found
            </td>
          </tr>
          <tr
            v-for="cn in filteredCreditNotes"
            :key="cn.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4 font-mono text-sm">{{ cn.credit_note_number }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  cn.credit_type === 'customer' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                ]"
              >
                {{ cn.credit_type }}
              </span>
            </td>
            <td class="px-5 py-4">
              {{ cn.customer?.company_name || cn.supplier?.supplier_name || "-" }}
            </td>
            <td class="px-5 py-4 text-right font-medium">{{ formatCurrency(cn.amount) }}</td>
            <td class="px-5 py-4 text-sm">{{ cn.reason }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getStatusBadge(cn.status).bg,
                  getStatusBadge(cn.status).text
                ]"
              >
                {{ cn.status }}
              </span>
            </td>
            <td class="px-5 py-4 text-center">
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="cn.status === 'pending'"
                  type="button"
                  class="text-success hover:text-success/80"
                  title="Approve"
                  @click="handleApprove(cn)"
                >
                  <Lucide icon="Check" class="w-4 h-4" />
                </button>
                <button
                  v-if="cn.status === 'approved'"
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Mark as Received"
                  @click="openMarkReceivedModal(cn)"
                >
                  <Lucide icon="DollarSign" class="w-4 h-4" />
                </button>
                <button
                  v-if="cn.status === 'pending'"
                  type="button"
                  class="text-danger hover:text-danger/80"
                  title="Cancel"
                  @click="handleCancel(cn.id)"
                >
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">
          Create {{ formData.credit_type === "customer" ? "Customer" : "Supplier" }} Credit Note
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div v-if="formData.credit_type === 'customer'">
              <FormLabel>Customer *</FormLabel>
              <CustomDropdown
                v-model="formData.customer_id"
                :options="customerOptions"
                placeholder="Select customer"
                width="100%"
                searchable
              />
            </div>
            <div v-else>
              <FormLabel>Supplier *</FormLabel>
              <CustomDropdown
                v-model="formData.supplier_id"
                :options="supplierOptions"
                placeholder="Select supplier"
                width="100%"
                searchable
              />
            </div>
            <div>
              <FormLabel>Amount *</FormLabel>
              <FormInput v-model.number="formData.amount" type="number" step="0.01" />
            </div>
            <div>
              <FormLabel>Reason *</FormLabel>
              <FormTextarea v-model="formData.reason" placeholder="Reason for credit note" rows="2" />
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="creditNotesStore.loading">
            Create
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Mark as Received Modal -->
    <Dialog :open="showMarkReceivedModal" @close="showMarkReceivedModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium flex items-center">
          <Lucide icon="DollarSign" class="w-5 h-5 mr-2 text-success" />
          Mark Credit Note as Received
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div v-if="selectedCreditNote" class="mb-4 p-3 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-600">Credit Note</div>
            <div class="font-medium">{{ selectedCreditNote.credit_note_number }}</div>
            <div class="text-lg font-bold text-success mt-1">{{ formatCurrency(selectedCreditNote.amount) }}</div>
          </div>

          <div>
            <FormLabel>Deposit to Bank Account *</FormLabel>
            <CustomDropdown
              v-model="paymentData.bank_account_id"
              :options="bankAccountOptions"
              placeholder="Select bank account"
              width="100%"
            />
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showMarkReceivedModal = false">Cancel</Button>
          <Button variant="success" @click="handleMarkReceived" :disabled="creditNotesStore.loading">
            Mark as Received
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
