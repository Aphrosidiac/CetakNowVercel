<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useBenefitsStore, type BenefitClaim } from "@/stores/benefits";
import { useUsersStore } from "@/stores/users";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const benefitsStore = useBenefitsStore();
const usersStore = useUsersStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showDetailModal = ref(false);
const showApproveConfirm = ref(false);
const showRejectModal = ref(false);
const showPayModal = ref(false);
const selectedClaim = ref<BenefitClaim | null>(null);
const rejectReason = ref("");
const paymentMethod = ref("cash");
const selectedBankAccount = ref("");
const formError = ref("");
const formSuccess = ref("");
const statusFilter = ref("pending");
const activeTab = ref<"claims" | "history">("claims");

// History tab filters
const historyStatusFilter = ref("all");
const historyStaffFilter = ref("all");
const historyBenefitTypeFilter = ref("all");
const historyDateFrom = ref("");
const historyDateTo = ref("");
const historySortBy = ref("date_desc");

const statusOptions = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "paid", label: "Paid" },
];

const paymentMethodOptions = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
];

const bankAccountOptions = computed(() =>
  bankAccountsStore.accounts.map((a) => ({ value: a.id, label: `${a.bank_name} - ${a.account_number}` }))
);

const filteredClaims = computed(() => {
  if (statusFilter.value === "all") return benefitsStore.allBenefitClaims;
  return benefitsStore.allBenefitClaims.filter((c) => c.status === statusFilter.value);
});

onMounted(async () => {
  try {
    await Promise.all([
      benefitsStore.fetchBenefitTypes(),
      benefitsStore.fetchAllClaims(),
      usersStore.fetchUsers(),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading data:", err);
  } finally {
    loading.value = false;
  }
});

const getUserName = (userId: string) => {
  const user = usersStore.users.find((u) => u.id === userId);
  if (!user) return "Unknown";
  return `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email;
};

const openDetailModal = (claim: BenefitClaim) => {
  selectedClaim.value = claim;
  showDetailModal.value = true;
};

const openApproveConfirm = (claim: BenefitClaim) => {
  selectedClaim.value = claim;
  showApproveConfirm.value = true;
};

const openRejectModal = (claim: BenefitClaim) => {
  selectedClaim.value = claim;
  rejectReason.value = "";
  showRejectModal.value = true;
};

const openPayModal = (claim: BenefitClaim) => {
  selectedClaim.value = claim;
  paymentMethod.value = "cash";
  selectedBankAccount.value = "";
  showPayModal.value = true;
};

const handleApprove = async () => {
  if (!selectedClaim.value) return;
  const { error } = await benefitsStore.approveClaim(selectedClaim.value.id);
  if (error) {
    formError.value = error;
  } else {
    showApproveConfirm.value = false;
    formSuccess.value = `Benefit claim ${selectedClaim.value.claim_number} approved`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleReject = async () => {
  if (!selectedClaim.value) return;
  if (!rejectReason.value.trim()) {
    formError.value = "Please provide a rejection reason";
    return;
  }

  const { error } = await benefitsStore.rejectClaim(selectedClaim.value.id, rejectReason.value);
  if (error) {
    formError.value = error;
  } else {
    showRejectModal.value = false;
    formSuccess.value = `Benefit claim ${selectedClaim.value.claim_number} rejected`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handlePay = async () => {
  if (!selectedClaim.value) return;
  if (paymentMethod.value === "bank_transfer" && !selectedBankAccount.value) {
    formError.value = "Please select a bank account";
    return;
  }

  const { error } = await benefitsStore.markAsPaid(
    selectedClaim.value.id,
    paymentMethod.value,
    paymentMethod.value === "bank_transfer" ? selectedBankAccount.value : undefined
  );

  if (error) {
    formError.value = error;
  } else {
    showPayModal.value = false;
    formSuccess.value = `Benefit claim ${selectedClaim.value.claim_number} marked as paid`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700", label: "Pending" };
    case "approved":
      return { bg: "bg-blue-100", text: "text-blue-700", label: "Approved" };
    case "rejected":
      return { bg: "bg-red-100", text: "text-red-700", label: "Rejected" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700", label: "Paid" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700", label: status };
  }
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const pendingCount = computed(() => benefitsStore.allBenefitClaims.filter((c) => c.status === "pending").length);
const totalPendingAmount = computed(() => 
  benefitsStore.allBenefitClaims
    .filter((c) => c.status === "pending")
    .reduce((sum, c) => sum + Number(c.amount), 0)
);
const totalApprovedAmount = computed(() => 
  benefitsStore.allBenefitClaims
    .filter((c) => c.status === "approved")
    .reduce((sum, c) => sum + Number(c.amount), 0)
);

// History tab options
const staffOptions = computed(() => [
  { value: "all", label: "All Staff" },
  ...usersStore.users
    .filter(u => u.is_active)
    .map(u => ({
      value: u.id,
      label: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email,
    }))
]);

const benefitTypeOptions = computed(() => [
  { value: "all", label: "All Benefit Types" },
  ...benefitsStore.benefitTypes.map(bt => ({
    value: bt.id,
    label: bt.name,
  }))
]);

const sortOptions = [
  { value: "date_desc", label: "Date (Newest First)" },
  { value: "date_asc", label: "Date (Oldest First)" },
  { value: "staff_asc", label: "Staff (A-Z)" },
  { value: "staff_desc", label: "Staff (Z-A)" },
  { value: "amount_desc", label: "Amount (Highest First)" },
  { value: "amount_asc", label: "Amount (Lowest First)" },
];

const historyClaims = computed(() => {
  let claims = [...benefitsStore.allBenefitClaims];

  // Filter by status
  if (historyStatusFilter.value !== "all") {
    claims = claims.filter(c => c.status === historyStatusFilter.value);
  }

  // Filter by staff
  if (historyStaffFilter.value !== "all") {
    claims = claims.filter(c => c.user_id === historyStaffFilter.value);
  }

  // Filter by benefit type
  if (historyBenefitTypeFilter.value !== "all") {
    claims = claims.filter(c => c.benefit_type_id === historyBenefitTypeFilter.value);
  }

  // Filter by date range
  if (historyDateFrom.value) {
    const fromDate = new Date(historyDateFrom.value);
    claims = claims.filter(c => new Date(c.claim_date) >= fromDate);
  }
  if (historyDateTo.value) {
    const toDate = new Date(historyDateTo.value);
    claims = claims.filter(c => new Date(c.claim_date) <= toDate);
  }

  // Sort
  switch (historySortBy.value) {
    case "date_desc":
      claims.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case "date_asc":
      claims.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      break;
    case "staff_asc":
      claims.sort((a, b) => getUserName(a.user_id).localeCompare(getUserName(b.user_id)));
      break;
    case "staff_desc":
      claims.sort((a, b) => getUserName(b.user_id).localeCompare(getUserName(a.user_id)));
      break;
    case "amount_desc":
      claims.sort((a, b) => Number(b.amount) - Number(a.amount));
      break;
    case "amount_asc":
      claims.sort((a, b) => Number(a.amount) - Number(b.amount));
      break;
  }

  return claims;
});

const historyTotalAmount = computed(() => 
  historyClaims.value.reduce((sum, c) => sum + Number(c.amount), 0)
);

const clearHistoryFilters = () => {
  historyStatusFilter.value = "all";
  historyStaffFilter.value = "all";
  historyBenefitTypeFilter.value = "all";
  historyDateFrom.value = "";
  historyDateTo.value = "";
  historySortBy.value = "date_desc";
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Benefits Management</h2>
      <div class="flex items-center gap-3">
        <div v-if="pendingCount > 0" class="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-sm font-medium">
          {{ pendingCount }} Pending
        </div>
        <CustomDropdown
          v-model="statusFilter"
          :options="statusOptions"
          class="w-40"
        />
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
      <button @click="formError = ''" class="ml-2 font-bold">×</button>
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Tabs -->
    <div class="flex gap-2 mb-5">
      <Button
        :variant="activeTab === 'claims' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'claims'"
      >
        <Lucide icon="ClipboardList" class="w-4 h-4 mr-2" />
        Claims
        <span v-if="pendingCount > 0" class="ml-2 px-2 py-0.5 bg-white/20 rounded-full text-xs">{{ pendingCount }}</span>
      </Button>
      <Button
        :variant="activeTab === 'history' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'history'"
      >
        <Lucide icon="History" class="w-4 h-4 mr-2" />
        History
      </Button>
    </div>

    <!-- Summary Cards -->
    <div v-if="activeTab === 'claims'" class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending ({{ pendingCount }})</div>
            <div class="text-xl font-bold">{{ formatCurrency(totalPendingAmount) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Approved (Unpaid)</div>
            <div class="text-xl font-bold">{{ formatCurrency(totalApprovedAmount) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-purple-100 flex items-center justify-center">
            <Lucide icon="Heart" class="w-6 h-6 text-purple-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Benefit Types</div>
            <div class="text-xl font-bold">{{ benefitsStore.activeBenefitTypes.length }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Claims Tab -->
    <div v-else-if="activeTab === 'claims'" class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-3 font-medium">Claim #</th>
            <th class="px-5 py-3 font-medium">Staff</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Description</th>
            <th class="px-5 py-3 font-medium">Date</th>
            <th class="px-5 py-3 font-medium">Amount</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="claim in filteredClaims"
            :key="claim.id"
            class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
            @click="openDetailModal(claim)"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ claim.claim_number }}</td>
            <td class="px-5 py-3">{{ getUserName(claim.user_id) }}</td>
            <td class="px-5 py-3">{{ claim.benefit_type?.name || "-" }}</td>
            <td class="px-5 py-3 max-w-[200px] truncate">{{ claim.description || "-" }}</td>
            <td class="px-5 py-3">{{ formatDate(claim.claim_date) }}</td>
            <td class="px-5 py-3 font-medium">{{ formatCurrency(claim.amount) }}</td>
            <td class="px-5 py-3">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusBadge(claim.status).bg,
                  getStatusBadge(claim.status).text,
                ]"
              >
                {{ getStatusBadge(claim.status).label }}
              </span>
            </td>
            <td class="px-5 py-3" @click.stop>
              <div class="flex items-center gap-2">
                <template v-if="claim.status === 'pending'">
                  <Button
                    variant="soft-success"
                    size="sm"
                    @click="openApproveConfirm(claim)"
                    :disabled="benefitsStore.loading"
                  >
                    <Lucide icon="Check" class="w-4 h-4" />
                  </Button>
                  <Button
                    variant="soft-danger"
                    size="sm"
                    @click="openRejectModal(claim)"
                  >
                    <Lucide icon="X" class="w-4 h-4" />
                  </Button>
                </template>
                <template v-else-if="claim.status === 'approved'">
                  <Button
                    variant="soft-success"
                    size="sm"
                    @click="openPayModal(claim)"
                    :disabled="benefitsStore.loading"
                  >
                    <Lucide icon="Banknote" class="w-4 h-4 mr-1" />
                    Pay
                  </Button>
                </template>
                <span v-else class="text-slate-400">-</span>
              </div>
            </td>
          </tr>
          <tr v-if="filteredClaims.length === 0">
            <td colspan="8" class="px-5 py-10 text-center text-slate-500">
              No benefit claims found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- History Tab -->
    <div v-else-if="activeTab === 'history'" class="space-y-5">
      <!-- Filters -->
      <div class="intro-y box p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-medium flex items-center gap-2">
            <Lucide icon="Filter" class="w-4 h-4" />
            Filters & Sorting
          </h3>
          <Button variant="outline-secondary" size="sm" @click="clearHistoryFilters">
            <Lucide icon="RotateCcw" class="w-4 h-4 mr-1" />
            Clear Filters
          </Button>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 items-end">
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Status</FormLabel>
            <CustomDropdown v-model="historyStatusFilter" :options="statusOptions" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Staff</FormLabel>
            <CustomDropdown v-model="historyStaffFilter" :options="staffOptions" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Benefit Type</FormLabel>
            <CustomDropdown v-model="historyBenefitTypeFilter" :options="benefitTypeOptions" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">From Date</FormLabel>
            <FormInput v-model="historyDateFrom" type="date" class="w-full" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">To Date</FormLabel>
            <FormInput v-model="historyDateTo" type="date" class="w-full" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Sort By</FormLabel>
            <CustomDropdown v-model="historySortBy" :options="sortOptions" />
          </div>
        </div>
      </div>

      <!-- History Table -->
      <div class="intro-y box overflow-hidden">
        <div class="p-5 border-b flex items-center justify-between">
          <h3 class="font-medium">Benefit Claims History</h3>
          <div class="flex items-center gap-4">
            <span class="text-sm text-slate-500">{{ historyClaims.length }} records</span>
            <span class="text-sm font-medium text-primary">Total: {{ formatCurrency(historyTotalAmount) }}</span>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Claim #</th>
                <th class="px-5 py-3 font-medium">Staff</th>
                <th class="px-5 py-3 font-medium">Type</th>
                <th class="px-5 py-3 font-medium">Description</th>
                <th class="px-5 py-3 font-medium">Date</th>
                <th class="px-5 py-3 font-medium">Amount</th>
                <th class="px-5 py-3 font-medium">Status</th>
                <th class="px-5 py-3 font-medium">Submitted</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="claim in historyClaims"
                :key="claim.id"
                class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                @click="openDetailModal(claim)"
              >
                <td class="px-5 py-3 font-mono text-sm">{{ claim.claim_number }}</td>
                <td class="px-5 py-3">{{ getUserName(claim.user_id) }}</td>
                <td class="px-5 py-3">{{ claim.benefit_type?.name || "-" }}</td>
                <td class="px-5 py-3 max-w-[200px] truncate">{{ claim.description || "-" }}</td>
                <td class="px-5 py-3">{{ formatDate(claim.claim_date) }}</td>
                <td class="px-5 py-3 font-medium">{{ formatCurrency(claim.amount) }}</td>
                <td class="px-5 py-3">
                  <span
                    :class="[
                      'px-2 py-1 rounded-full text-xs font-medium',
                      getStatusBadge(claim.status).bg,
                      getStatusBadge(claim.status).text,
                    ]"
                  >
                    {{ getStatusBadge(claim.status).label }}
                  </span>
                </td>
                <td class="px-5 py-3 text-sm text-slate-500">{{ formatDate(claim.created_at) }}</td>
              </tr>
              <tr v-if="historyClaims.length === 0">
                <td colspan="8" class="px-5 py-10 text-center text-slate-500">
                  No records found matching your filters
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Detail Modal -->
    <Dialog :open="showDetailModal" @close="showDetailModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Benefit Claim Details</h2>
        </Dialog.Title>
        <Dialog.Description class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-slate-500">Claim Number</div>
              <div class="font-mono font-medium">{{ selectedClaim?.claim_number }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Status</div>
              <div>
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    getStatusBadge(selectedClaim?.status || '').bg,
                    getStatusBadge(selectedClaim?.status || '').text,
                  ]"
                >
                  {{ getStatusBadge(selectedClaim?.status || '').label }}
                </span>
              </div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Staff</div>
              <div class="font-medium">{{ selectedClaim ? getUserName(selectedClaim.user_id) : '' }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Benefit Type</div>
              <div class="font-medium">{{ selectedClaim?.benefit_type?.name || '-' }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Claim Date</div>
              <div>{{ selectedClaim ? formatDate(selectedClaim.claim_date) : '' }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Amount</div>
              <div class="font-bold text-primary text-lg">{{ formatCurrency(selectedClaim?.amount || 0) }}</div>
            </div>
          </div>
          <div v-if="selectedClaim?.description">
            <div class="text-sm text-slate-500 mb-2">Description</div>
            <div class="p-3 bg-slate-50 rounded-lg text-sm whitespace-pre-wrap">{{ selectedClaim.description }}</div>
          </div>
          <div v-if="selectedClaim?.receipt_url">
            <div class="text-sm text-slate-500 mb-2">Receipt</div>
            <a :href="selectedClaim.receipt_url" target="_blank" class="text-primary hover:underline flex items-center gap-2">
              <Lucide icon="FileText" class="w-4 h-4" />
              View Receipt
            </a>
          </div>
          <div v-if="selectedClaim?.rejection_reason">
            <div class="text-sm text-slate-500 mb-2">Rejection Reason</div>
            <div class="p-3 bg-red-50 rounded-lg text-sm text-red-700">{{ selectedClaim.rejection_reason }}</div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showDetailModal = false">
            Close
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Approve Confirmation Modal -->
    <Dialog :open="showApproveConfirm" @close="showApproveConfirm = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Approve Benefit Claim</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Are you sure you want to approve claim <strong>{{ selectedClaim?.claim_number }}</strong> for 
            <strong>{{ selectedClaim ? getUserName(selectedClaim.user_id) : '' }}</strong>?
          </p>
          <div class="p-4 bg-blue-50 rounded-lg">
            <div class="text-sm text-slate-600 mb-1">Amount to approve:</div>
            <div class="font-bold text-primary text-xl">{{ formatCurrency(selectedClaim?.amount || 0) }}</div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showApproveConfirm = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="success" @click="handleApprove" :disabled="benefitsStore.loading">
            <Lucide icon="Check" class="w-4 h-4 mr-2" />
            Yes, Approve
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Reject Modal -->
    <Dialog :open="showRejectModal" @close="showRejectModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Reject Benefit Claim</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Rejecting claim <strong>{{ selectedClaim?.claim_number }}</strong> for 
            <strong>{{ selectedClaim ? getUserName(selectedClaim.user_id) : '' }}</strong>
          </p>
          <FormLabel>Rejection Reason</FormLabel>
          <FormTextarea v-model="rejectReason" rows="3" placeholder="Please provide a reason for rejection" />
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showRejectModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="danger" @click="handleReject" :disabled="benefitsStore.loading">
            Reject Claim
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Pay Modal -->
    <Dialog :open="showPayModal" @close="showPayModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Process Payment</h2>
        </Dialog.Title>
        <Dialog.Description class="space-y-4">
          <div class="p-4 bg-slate-50 rounded-lg">
            <div class="grid grid-cols-2 gap-2 text-sm">
              <div class="text-slate-500">Claim #:</div>
              <div class="font-mono">{{ selectedClaim?.claim_number }}</div>
              <div class="text-slate-500">Staff:</div>
              <div>{{ selectedClaim ? getUserName(selectedClaim.user_id) : '' }}</div>
              <div class="text-slate-500">Amount:</div>
              <div class="font-bold text-primary">{{ formatCurrency(selectedClaim?.amount || 0) }}</div>
            </div>
          </div>
          <div>
            <FormLabel>Payment Method</FormLabel>
            <CustomDropdown v-model="paymentMethod" :options="paymentMethodOptions" />
          </div>
          <div v-if="paymentMethod === 'bank_transfer'">
            <FormLabel>Bank Account</FormLabel>
            <CustomDropdown 
              v-model="selectedBankAccount" 
              :options="bankAccountOptions"
              placeholder="Select bank account"
            />
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showPayModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="success" @click="handlePay" :disabled="benefitsStore.loading">
            <Lucide icon="Banknote" class="w-4 h-4 mr-2" />
            Process Payment
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
