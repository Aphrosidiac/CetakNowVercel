<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useStaffClaimsStore, type StaffClaim } from "@/stores/staffClaims";
import { useUsersStore } from "@/stores/users";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const staffClaimsStore = useStaffClaimsStore();
const usersStore = useUsersStore();
const bankAccountsStore = useBankAccountsStore();
const authStore = useAuthStore();

const loading = ref(true);
const showModal = ref(false);
const showPayModal = ref(false);
const showRejectModal = ref(false);
const selectedClaim = ref<StaffClaim | null>(null);
const filterStatus = ref("");
const formError = ref("");
const formSuccess = ref("");
const rejectReason = ref("");

const formData = ref({
  user_id: "",
  claim_type_id: "",
  description: "",
  amount: 0,
  expense_date: new Date().toISOString().split("T")[0],
  receipt_url: "",
  notes: "",
});

const paymentData = ref({
  payment_method: "bank_transfer",
  bank_account_id: "",
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "paid", label: "Paid" },
];

// Dropdown options
const userOptions = computed(() =>
  usersStore.users.map((u) => ({ value: u.id, label: `${u.first_name} ${u.last_name}` }))
);

const claimTypeOptions = computed(() =>
  staffClaimsStore.activeClaimTypes.map((t) => ({ value: t.id, label: t.name }))
);

const paymentMethodOptions = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
];

const bankAccountOptions = computed(() =>
  bankAccountsStore.activeAccounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number}`,
  }))
);

const filteredClaims = computed(() => {
  if (!filterStatus.value) return staffClaimsStore.claims;
  return staffClaimsStore.claims.filter((c) => c.status === filterStatus.value);
});

onMounted(async () => {
  try {
    await Promise.all([
      staffClaimsStore.fetchClaims(),
      staffClaimsStore.fetchClaimTypes(),
      usersStore.fetchUsers(),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading staff claims:", err);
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

const getUserName = (userId: string | null) => {
  if (!userId) return "-";
  const user = usersStore.users.find((u) => u.id === userId);
  return user ? `${user.first_name} ${user.last_name}` : "-";
};

const getClaimTypeName = (claimTypeId: string | null) => {
  if (!claimTypeId) return "-";
  const claimType = staffClaimsStore.claimTypes.find((t) => t.id === claimTypeId);
  return claimType?.name || "-";
};

const resetForm = () => {
  formData.value = {
    user_id: authStore.profile?.id || "",
    claim_type_id: "",
    description: "",
    amount: 0,
    expense_date: new Date().toISOString().split("T")[0],
    receipt_url: "",
    notes: "",
  };
  formError.value = "";
};

const openCreateModal = () => {
  resetForm();
  showModal.value = true;
};

const openPayModal = (claim: StaffClaim) => {
  selectedClaim.value = claim;
  paymentData.value = {
    payment_method: "bank_transfer",
    bank_account_id: "",
  };
  showPayModal.value = true;
};

const openRejectModal = (claim: StaffClaim) => {
  selectedClaim.value = claim;
  rejectReason.value = "";
  showRejectModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.user_id) {
    formError.value = "Please select an employee";
    return;
  }
  if (!formData.value.description) {
    formError.value = "Description is required";
    return;
  }
  if (formData.value.amount <= 0) {
    formError.value = "Amount must be greater than 0";
    return;
  }

  formError.value = "";

  const { error } = await staffClaimsStore.createClaim(formData.value);
  if (error) {
    formError.value = error;
  } else {
    showModal.value = false;
    formSuccess.value = "Claim submitted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleApprove = async (claim: StaffClaim) => {
  const { error } = await staffClaimsStore.approveClaim(claim.id, authStore.profile?.id || "");
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Claim approved";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleReject = async () => {
  if (!selectedClaim.value || !rejectReason.value) return;

  const { error } = await staffClaimsStore.rejectClaim(selectedClaim.value.id, rejectReason.value);
  if (error) {
    formError.value = error;
  } else {
    showRejectModal.value = false;
    formSuccess.value = "Claim rejected";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handlePay = async () => {
  if (!selectedClaim.value) return;

  const { error } = await staffClaimsStore.markAsPaid(
    selectedClaim.value.id,
    paymentData.value.payment_method,
    paymentData.value.bank_account_id || undefined
  );

  if (error) {
    formError.value = error;
  } else {
    showPayModal.value = false;
    formSuccess.value = "Claim marked as paid";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    case "approved":
      return { bg: "bg-blue-100", text: "text-blue-700" };
    case "rejected":
      return { bg: "bg-red-100", text: "text-red-700" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700" };
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Staff Claims</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Submit Claim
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
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending</div>
            <div class="text-xl font-bold">{{ formatCurrency(staffClaimsStore.totalPending) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Approved</div>
            <div class="text-xl font-bold">{{ formatCurrency(staffClaimsStore.totalApproved) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="Wallet" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Paid Claims</div>
            <div class="text-xl font-bold">{{ staffClaimsStore.paidClaims.length }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
            <Lucide icon="FileText" class="w-6 h-6 text-primary" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Claims</div>
            <div class="text-xl font-bold">{{ staffClaimsStore.claims.length }}</div>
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
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Claims Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Claim #</th>
            <th class="px-5 py-4 font-medium">Employee</th>
            <th class="px-5 py-4 font-medium">Type</th>
            <th class="px-5 py-4 font-medium">Description</th>
            <th class="px-5 py-4 font-medium">Date</th>
            <th class="px-5 py-4 font-medium text-right">Amount</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredClaims.length === 0">
            <td colspan="8" class="px-5 py-10 text-center text-slate-500">
              No claims found
            </td>
          </tr>
          <tr
            v-for="claim in filteredClaims"
            :key="claim.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4 font-mono text-sm">{{ claim.claim_number }}</td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ getUserName(claim.user_id) }}</div>
            </td>
            <td class="px-5 py-4 text-sm">{{ getClaimTypeName(claim.claim_type_id) }}</td>
            <td class="px-5 py-4">
              <div>{{ claim.description }}</div>
              <a
                v-if="claim.receipt_url"
                :href="claim.receipt_url"
                target="_blank"
                class="text-primary text-xs hover:underline"
              >
                View Receipt
              </a>
            </td>
            <td class="px-5 py-4 text-sm">{{ claim.expense_date }}</td>
            <td class="px-5 py-4 text-right font-medium">{{ formatCurrency(claim.amount) }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getStatusBadge(claim.status).bg,
                  getStatusBadge(claim.status).text
                ]"
              >
                {{ claim.status }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="claim.status === 'pending'"
                  type="button"
                  class="text-success hover:text-success/80"
                  title="Approve"
                  @click="handleApprove(claim)"
                >
                  <Lucide icon="Check" class="w-4 h-4" />
                </button>
                <button
                  v-if="claim.status === 'pending'"
                  type="button"
                  class="text-danger hover:text-danger/80"
                  title="Reject"
                  @click="openRejectModal(claim)"
                >
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
                <button
                  v-if="claim.status === 'approved'"
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Mark as Paid"
                  @click="openPayModal(claim)"
                >
                  <Lucide icon="CreditCard" class="w-4 h-4" />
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
        <Dialog.Title class="text-lg font-medium">Submit Claim</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Employee *</FormLabel>
              <CustomDropdown
                v-model="formData.user_id"
                :options="userOptions"
                placeholder="Select employee"
                width="100%"
                searchable
              />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Claim Type</FormLabel>
                <CustomDropdown
                  v-model="formData.claim_type_id"
                  :options="claimTypeOptions"
                  placeholder="Select type"
                  width="100%"
                />
              </div>
              <div>
                <FormLabel>Expense Date *</FormLabel>
                <FormInput v-model="formData.expense_date" type="date" />
              </div>
            </div>
            <div>
              <FormLabel>Description *</FormLabel>
              <FormInput v-model="formData.description" type="text" placeholder="Describe the expense" />
            </div>
            <div>
              <FormLabel>Amount *</FormLabel>
              <FormInput v-model.number="formData.amount" type="number" step="0.01" />
            </div>
            <div>
              <FormLabel>Receipt URL</FormLabel>
              <FormInput v-model="formData.receipt_url" type="text" placeholder="Link to receipt image" />
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="staffClaimsStore.loading">
            Submit Claim
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Pay Modal -->
    <Dialog :open="showPayModal" @close="showPayModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Process Payment</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="text-center mb-4">
            <div class="text-2xl font-bold text-primary">
              {{ selectedClaim ? formatCurrency(selectedClaim.amount) : "" }}
            </div>
            <div class="text-slate-500">
              {{ selectedClaim?.user?.first_name }} {{ selectedClaim?.user?.last_name }}
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <FormLabel>Payment Method</FormLabel>
              <CustomDropdown
                v-model="paymentData.payment_method"
                :options="paymentMethodOptions"
                placeholder="Select method"
                width="100%"
              />
            </div>
            <div>
              <FormLabel>From Bank Account</FormLabel>
              <CustomDropdown
                v-model="paymentData.bank_account_id"
                :options="bankAccountOptions"
                placeholder="Select account"
                width="100%"
              />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showPayModal = false">Cancel</Button>
          <Button variant="primary" @click="handlePay">Confirm Payment</Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Reject Modal -->
    <Dialog :open="showRejectModal" @close="showRejectModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Reject Claim</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="mb-4">
            <FormLabel>Reason for Rejection *</FormLabel>
            <FormTextarea v-model="rejectReason" placeholder="Enter reason" rows="3" />
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showRejectModal = false">Cancel</Button>
          <Button variant="danger" @click="handleReject" :disabled="!rejectReason">
            Reject Claim
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
