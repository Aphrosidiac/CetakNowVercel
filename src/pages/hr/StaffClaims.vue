<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useStaffClaimsStore, type StaffClaim } from "@/stores/staffClaims";
import { useUsersStore } from "@/stores/users";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const staffClaimsStore = useStaffClaimsStore();
const usersStore = useUsersStore();
const authStore = useAuthStore();

const loading = ref(true);
const showDetailModal = ref(false);
const showRejectModal = ref(false);
const showApproveModal = ref(false);
const selectedClaim = ref<StaffClaim | null>(null);
const approveLoading = ref(false);
const filterStatus = ref("");
const filterUser = ref("");
const searchQuery = ref("");
const formError = ref("");
const formSuccess = ref("");
const rejectReason = ref("");

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "paid", label: "Paid" },
];

const userOptions = computed(() => [
  { value: "", label: "All Employees" },
  ...usersStore.users.map((u) => ({ value: u.id, label: `${u.first_name} ${u.last_name}` }))
]);

const filteredClaims = computed(() => {
  let claims = staffClaimsStore.claims;
  
  if (filterStatus.value) {
    claims = claims.filter((c) => c.status === filterStatus.value);
  }
  
  if (filterUser.value) {
    claims = claims.filter((c) => c.user_id === filterUser.value);
  }
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    claims = claims.filter((c) => 
      c.description?.toLowerCase().includes(query) ||
      c.claim_number?.toLowerCase().includes(query) ||
      getUserName(c.user_id).toLowerCase().includes(query)
    );
  }
  
  return claims;
});

onMounted(async () => {
  try {
    await Promise.all([
      staffClaimsStore.fetchClaims(),
      staffClaimsStore.fetchClaimTypes(),
      usersStore.fetchUsers(),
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

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

const openDetailModal = (claim: StaffClaim) => {
  selectedClaim.value = claim;
  showDetailModal.value = true;
};

const openRejectModal = (claim: StaffClaim) => {
  selectedClaim.value = claim;
  rejectReason.value = "";
  showRejectModal.value = true;
};

const openApproveModal = (claim: StaffClaim) => {
  selectedClaim.value = claim;
  showApproveModal.value = true;
};

const handleApprove = async () => {
  if (!selectedClaim.value) return;
  
  approveLoading.value = true;
  const { error } = await staffClaimsStore.approveClaim(selectedClaim.value.id, authStore.profile?.id || "");
  approveLoading.value = false;
  
  if (error) {
    formError.value = error;
    setTimeout(() => (formError.value = ""), 3000);
  } else {
    showApproveModal.value = false;
    showDetailModal.value = false;
    formSuccess.value = "Claim approved successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleReject = async () => {
  if (!selectedClaim.value || !rejectReason.value) return;

  const { error } = await staffClaimsStore.rejectClaim(selectedClaim.value.id, rejectReason.value);
  if (error) {
    formError.value = error;
    setTimeout(() => (formError.value = ""), 3000);
  } else {
    showRejectModal.value = false;
    showDetailModal.value = false;
    formSuccess.value = "Claim rejected";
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

const pendingCount = computed(() => staffClaimsStore.claims.filter(c => c.status === 'pending').length);
const approvedCount = computed(() => staffClaimsStore.claims.filter(c => c.status === 'approved').length);
const rejectedCount = computed(() => staffClaimsStore.claims.filter(c => c.status === 'rejected').length);
const paidCount = computed(() => staffClaimsStore.claims.filter(c => c.status === 'paid').length);
</script>

<template>
  <div class="p-5">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-2xl font-bold">Staff Claims</h2>
        <p class="text-slate-500 mt-1">Review and approve staff expense claims</p>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-5 mb-6">
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending Review</div>
            <div class="text-xl font-bold">{{ pendingCount }}</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Approved</div>
            <div class="text-xl font-bold">{{ approvedCount }}</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="XCircle" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Rejected</div>
            <div class="text-xl font-bold">{{ rejectedCount }}</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="Wallet" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Paid</div>
            <div class="text-xl font-bold">{{ paidCount }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="box p-5 mb-6">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex-1 min-w-[200px]">
          <FormInput
            v-model="searchQuery"
            type="text"
            placeholder="Search by description, claim # or employee..."
          />
        </div>
        <CustomDropdown
          v-model="filterStatus"
          :options="statusOptions"
          placeholder="All Status"
          width="160px"
        />
        <CustomDropdown
          v-model="filterUser"
          :options="userOptions"
          placeholder="All Employees"
          width="200px"
          searchable
        />
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Claims Table -->
    <div v-else class="box overflow-hidden">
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
            class="border-t border-slate-200 hover:bg-slate-50 cursor-pointer"
            @click="openDetailModal(claim)"
          >
            <td class="px-5 py-4 font-mono text-sm">{{ claim.claim_number }}</td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ getUserName(claim.user_id) }}</div>
            </td>
            <td class="px-5 py-4 text-sm">{{ getClaimTypeName(claim.claim_type_id) }}</td>
            <td class="px-5 py-4">
              <div class="truncate max-w-[200px]">{{ claim.description }}</div>
            </td>
            <td class="px-5 py-4 text-sm">{{ formatDate(claim.expense_date) }}</td>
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
            <td class="px-5 py-4" @click.stop>
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="claim.status === 'pending'"
                  type="button"
                  class="text-success hover:text-success/80"
                  title="Approve"
                  @click="openApproveModal(claim)"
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
                  type="button"
                  class="text-slate-500 hover:text-slate-700"
                  title="View Details"
                  @click="openDetailModal(claim)"
                >
                  <Lucide icon="Eye" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Detail Modal -->
    <Dialog :open="showDetailModal" @close="showDetailModal = false" size="lg">
      <Dialog.Panel class="p-6">
        <Dialog.Title class="flex items-center justify-between mb-6">
          <span class="text-lg font-medium">Claim Details</span>
          <button @click="showDetailModal = false" class="text-slate-400 hover:text-slate-600">
            <Lucide icon="X" class="w-5 h-5" />
          </button>
        </Dialog.Title>

        <template v-if="selectedClaim">
          <div class="space-y-6">
            <!-- Claim Info -->
            <div class="flex items-start justify-between">
              <div>
                <div class="text-sm text-slate-500">Claim Number</div>
                <div class="font-mono font-medium">{{ selectedClaim.claim_number }}</div>
              </div>
              <span
                :class="[
                  'px-3 py-1 rounded-full text-sm font-medium capitalize',
                  getStatusBadge(selectedClaim.status).bg,
                  getStatusBadge(selectedClaim.status).text
                ]"
              >
                {{ selectedClaim.status }}
              </span>
            </div>

            <!-- Employee -->
            <div class="p-4 bg-slate-50 rounded-lg">
              <div class="text-sm text-slate-500 mb-1">Employee</div>
              <div class="font-medium">{{ getUserName(selectedClaim.user_id) }}</div>
            </div>

            <!-- Details Grid -->
            <div class="grid grid-cols-2 gap-4">
              <div>
                <div class="text-sm text-slate-500">Claim Type</div>
                <div class="font-medium">{{ getClaimTypeName(selectedClaim.claim_type_id) || '-' }}</div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Expense Date</div>
                <div class="font-medium">{{ formatDate(selectedClaim.expense_date) }}</div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Amount</div>
                <div class="text-xl font-bold text-primary">{{ formatCurrency(selectedClaim.amount) }}</div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Submitted</div>
                <div class="font-medium">{{ formatDate(selectedClaim.created_at) }}</div>
              </div>
            </div>

            <!-- Description -->
            <div>
              <div class="text-sm text-slate-500 mb-1">Description</div>
              <div class="p-3 bg-slate-50 rounded-lg">{{ selectedClaim.description }}</div>
            </div>

            <!-- Notes -->
            <div v-if="selectedClaim.notes">
              <div class="text-sm text-slate-500 mb-1">Notes</div>
              <div class="p-3 bg-slate-50 rounded-lg">{{ selectedClaim.notes }}</div>
            </div>

            <!-- Receipt -->
            <div v-if="selectedClaim.receipt_url">
              <div class="text-sm text-slate-500 mb-1">Receipt</div>
              <a
                :href="selectedClaim.receipt_url"
                target="_blank"
                class="text-primary hover:underline flex items-center gap-1"
              >
                <Lucide icon="ExternalLink" class="w-4 h-4" />
                View Receipt
              </a>
            </div>

            <!-- Rejection Reason -->
            <div v-if="selectedClaim.status === 'rejected' && selectedClaim.rejection_reason">
              <div class="text-sm text-slate-500 mb-1">Rejection Reason</div>
              <div class="p-3 bg-red-50 text-red-700 rounded-lg">{{ selectedClaim.rejection_reason }}</div>
            </div>

            <!-- Actions -->
            <div v-if="selectedClaim.status === 'pending'" class="flex gap-3 pt-4 border-t">
              <Button variant="success" @click="openApproveModal(selectedClaim)">
                <Lucide icon="Check" class="w-4 h-4 mr-2" />
                Approve
              </Button>
              <Button variant="danger" @click="openRejectModal(selectedClaim)">
                <Lucide icon="X" class="w-4 h-4 mr-2" />
                Reject
              </Button>
              <Button variant="outline-secondary" @click="showDetailModal = false">
                Close
              </Button>
            </div>
            <div v-else class="flex gap-3 pt-4 border-t">
              <Button variant="outline-secondary" @click="showDetailModal = false">
                Close
              </Button>
            </div>
          </div>
        </template>
      </Dialog.Panel>
    </Dialog>

    <!-- Approve Confirmation Modal -->
    <Dialog :open="showApproveModal" @close="showApproveModal = false">
      <Dialog.Panel class="p-6">
        <Dialog.Title class="text-lg font-medium mb-4">Approve Staff Claim</Dialog.Title>
        <template v-if="selectedClaim">
          <p class="text-slate-600 mb-4">
            Are you sure you want to approve claim <strong>{{ selectedClaim.claim_number }}</strong> for <strong>{{ getUserName(selectedClaim.user_id) }}</strong>?
          </p>
          <div class="p-4 bg-slate-50 rounded-lg mb-4">
            <div class="text-sm text-slate-500">Amount to approve:</div>
            <div class="text-xl font-bold text-primary">{{ formatCurrency(selectedClaim.amount) }}</div>
          </div>
        </template>
        <div class="flex justify-end gap-2">
          <Button variant="outline-secondary" @click="showApproveModal = false">Cancel</Button>
          <Button variant="success" @click="handleApprove" :loading="approveLoading">
            <Lucide icon="Check" class="w-4 h-4 mr-2" />
            Yes, Approve
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Reject Modal -->
    <Dialog :open="showRejectModal" @close="showRejectModal = false">
      <Dialog.Panel class="p-6">
        <Dialog.Title class="text-lg font-medium mb-4">Reject Claim</Dialog.Title>
        <div class="mb-4">
          <FormLabel>Reason for Rejection *</FormLabel>
          <FormTextarea v-model="rejectReason" placeholder="Enter reason for rejection" rows="3" />
        </div>
        <div class="flex justify-end gap-2">
          <Button variant="outline-secondary" @click="showRejectModal = false">Cancel</Button>
          <Button variant="danger" @click="handleReject" :disabled="!rejectReason">
            Reject Claim
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
