<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { usePaymentFollowupsStore, type PaymentFollowup } from "@/stores/paymentFollowups";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const paymentFollowupsStore = usePaymentFollowupsStore();

const loading = ref(true);
const showModal = ref(false);
const showFollowupModal = ref(false);
const selectedFollowup = ref<PaymentFollowup | null>(null);
const filterStatus = ref("");
const filterPartyType = ref("");
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  reference_type: "invoice",
  reference_id: "",
  reference_number: "",
  party_type: "customer" as "customer" | "supplier",
  party_name: "",
  due_date: "",
  amount_due: 0,
  notes: "",
});

const followupData = ref({
  notes: "",
  next_followup_date: "",
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "reminded", label: "Reminded" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
];

const partyTypeFilterOptions = [
  { value: "", label: "All Parties" },
  { value: "customer", label: "Customer" },
  { value: "supplier", label: "Supplier" },
];

const partyTypeOptions = [
  { value: "customer", label: "Customer" },
  { value: "supplier", label: "Supplier" },
];

const referenceTypeOptions = [
  { value: "invoice", label: "Invoice" },
  { value: "purchase_order", label: "Purchase Order" },
  { value: "other", label: "Other" },
];

const filteredFollowups = computed(() => {
  let result = paymentFollowupsStore.followups;
  
  if (filterStatus.value) {
    result = result.filter((f) => f.status === filterStatus.value);
  }
  
  if (filterPartyType.value) {
    result = result.filter((f) => f.party_type === filterPartyType.value);
  }
  
  return result;
});

onMounted(async () => {
  try {
    await paymentFollowupsStore.fetchFollowups();
  } catch (err) {
    console.error("Error loading payment followups:", err);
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
    reference_type: "invoice",
    reference_id: "",
    reference_number: "",
    party_type: "customer",
    party_name: "",
    due_date: "",
    amount_due: 0,
    notes: "",
  };
  formError.value = "";
};

const openCreateModal = () => {
  resetForm();
  showModal.value = true;
};

const openFollowupModal = (followup: PaymentFollowup) => {
  selectedFollowup.value = followup;
  followupData.value = {
    notes: "",
    next_followup_date: "",
  };
  showFollowupModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.party_name || !formData.value.due_date || formData.value.amount_due <= 0) {
    formError.value = "Party name, due date, and amount are required";
    return;
  }

  formError.value = "";

  const { error } = await paymentFollowupsStore.createFollowup(formData.value);
  if (error) {
    formError.value = error;
  } else {
    showModal.value = false;
    formSuccess.value = "Payment followup created";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleRecordFollowup = async () => {
  if (!selectedFollowup.value || !followupData.value.notes) return;

  const { error } = await paymentFollowupsStore.recordFollowup(
    selectedFollowup.value.id,
    followupData.value.notes,
    followupData.value.next_followup_date || undefined
  );

  if (error) {
    formError.value = error;
  } else {
    showFollowupModal.value = false;
    formSuccess.value = "Followup recorded";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleMarkPaid = async (followup: PaymentFollowup) => {
  const remaining = Number(followup.amount_due) - Number(followup.amount_paid);
  const { error } = await paymentFollowupsStore.markAsPaid(followup.id, remaining);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Marked as paid";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    case "reminded":
      return { bg: "bg-blue-100", text: "text-blue-700" };
    case "overdue":
      return { bg: "bg-red-100", text: "text-red-700" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700" };
  }
};

const getDaysOverdue = (dueDate: string) => {
  const due = new Date(dueDate);
  const today = new Date();
  const diff = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Payment Follow-up</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Followup
      </Button>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="AlertTriangle" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Overdue</div>
            <div class="text-xl font-bold text-danger">{{ formatCurrency(paymentFollowupsStore.totalOverdue) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending</div>
            <div class="text-xl font-bold">{{ paymentFollowupsStore.pendingFollowups.length }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="Users" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Customer</div>
            <div class="text-xl font-bold">{{ paymentFollowupsStore.customerFollowups.length }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
            <Lucide icon="Building2" class="w-6 h-6 text-purple-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Supplier</div>
            <div class="text-xl font-bold">{{ paymentFollowupsStore.supplierFollowups.length }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex items-center gap-4">
        <CustomDropdown
          v-model="filterStatus"
          :options="statusOptions"
          placeholder="All Status"
          width="160px"
        />
        <CustomDropdown
          v-model="filterPartyType"
          :options="partyTypeFilterOptions"
          placeholder="All Parties"
          width="160px"
        />
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Followups Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Party</th>
            <th class="px-5 py-4 font-medium">Reference</th>
            <th class="px-5 py-4 font-medium">Due Date</th>
            <th class="px-5 py-4 font-medium text-right">Amount Due</th>
            <th class="px-5 py-4 font-medium text-right">Paid</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium">Followups</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredFollowups.length === 0">
            <td colspan="8" class="px-5 py-10 text-center text-slate-500">
              No payment followups found
            </td>
          </tr>
          <tr
            v-for="followup in filteredFollowups"
            :key="followup.id"
            class="border-t border-slate-200 hover:bg-slate-50"
            :class="{ 'bg-red-50': followup.status === 'overdue' }"
          >
            <td class="px-5 py-4">
              <div class="font-medium">{{ followup.party_name }}</div>
              <span
                :class="[
                  'text-xs px-1.5 py-0.5 rounded capitalize',
                  followup.party_type === 'customer' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                ]"
              >
                {{ followup.party_type }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="text-sm">{{ followup.reference_type }}</div>
              <div class="font-mono text-xs">{{ followup.reference_number || "-" }}</div>
            </td>
            <td class="px-5 py-4">
              <div>{{ followup.due_date }}</div>
              <div v-if="followup.status === 'overdue'" class="text-xs text-danger">
                {{ getDaysOverdue(followup.due_date) }} days overdue
              </div>
            </td>
            <td class="px-5 py-4 text-right font-medium">{{ formatCurrency(followup.amount_due) }}</td>
            <td class="px-5 py-4 text-right text-success">{{ formatCurrency(followup.amount_paid) }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getStatusBadge(followup.status).bg,
                  getStatusBadge(followup.status).text
                ]"
              >
                {{ followup.status }}
              </span>
            </td>
            <td class="px-5 py-4 text-center">
              <span class="text-sm">{{ followup.followup_count }}</span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="followup.status !== 'paid'"
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Record Followup"
                  @click="openFollowupModal(followup)"
                >
                  <Lucide icon="Phone" class="w-4 h-4" />
                </button>
                <button
                  v-if="followup.status !== 'paid'"
                  type="button"
                  class="text-success hover:text-success/80"
                  title="Mark as Paid"
                  @click="handleMarkPaid(followup)"
                >
                  <Lucide icon="Check" class="w-4 h-4" />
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
        <Dialog.Title class="text-lg font-medium">Add Payment Followup</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Party Type</FormLabel>
                <CustomDropdown
                  v-model="formData.party_type"
                  :options="partyTypeOptions"
                  placeholder="Select type"
                  width="100%"
                />
              </div>
              <div>
                <FormLabel>Reference Type</FormLabel>
                <CustomDropdown
                  v-model="formData.reference_type"
                  :options="referenceTypeOptions"
                  placeholder="Select type"
                  width="100%"
                />
              </div>
            </div>
            <div>
              <FormLabel>Party Name *</FormLabel>
              <FormInput v-model="formData.party_name" type="text" placeholder="Customer/Supplier name" />
            </div>
            <div>
              <FormLabel>Reference Number</FormLabel>
              <FormInput v-model="formData.reference_number" type="text" placeholder="Invoice/PO number" />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Due Date *</FormLabel>
                <FormInput v-model="formData.due_date" type="date" />
              </div>
              <div>
                <FormLabel>Amount Due *</FormLabel>
                <FormInput v-model.number="formData.amount_due" type="number" step="0.01" />
              </div>
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="paymentFollowupsStore.loading">
            Create
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Record Followup Modal -->
    <Dialog :open="showFollowupModal" @close="showFollowupModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Record Followup</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="mb-4 p-3 bg-slate-50 rounded-lg">
            <div class="font-medium">{{ selectedFollowup?.party_name }}</div>
            <div class="text-sm text-slate-500">{{ selectedFollowup?.reference_number }}</div>
            <div class="text-lg font-bold text-primary mt-1">
              {{ selectedFollowup ? formatCurrency(Number(selectedFollowup.amount_due) - Number(selectedFollowup.amount_paid)) : "" }}
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <FormLabel>Followup Notes *</FormLabel>
              <FormTextarea v-model="followupData.notes" placeholder="What was discussed?" rows="3" />
            </div>
            <div>
              <FormLabel>Next Followup Date</FormLabel>
              <FormInput v-model="followupData.next_followup_date" type="date" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showFollowupModal = false">Cancel</Button>
          <Button variant="primary" @click="handleRecordFollowup" :disabled="!followupData.notes">
            Save Followup
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
