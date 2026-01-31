<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useStaffClaimsStore, type StaffClaim } from "@/stores/staffClaims";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const staffClaimsStore = useStaffClaimsStore();
const authStore = useAuthStore();

const loading = ref(true);
const showClaimModal = ref(false);
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  claim_type_id: "",
  description: "",
  amount: 0,
  expense_date: new Date().toISOString().split("T")[0],
  receipt_url: "",
  notes: "",
});

const claimTypeOptions = computed(() =>
  staffClaimsStore.activeClaimTypes.map((t) => ({ value: t.id, label: t.name }))
);

// Filter claims for current user only
const myClaims = computed(() => {
  if (!authStore.profile?.id) return [];
  return staffClaimsStore.claims.filter((c) => c.user_id === authStore.profile?.id);
});

const myPendingClaims = computed(() => myClaims.value.filter((c) => c.status === "pending"));
const myApprovedClaims = computed(() => myClaims.value.filter((c) => c.status === "approved"));
const myPaidClaims = computed(() => myClaims.value.filter((c) => c.status === "paid"));

onMounted(async () => {
  try {
    await Promise.all([
      staffClaimsStore.fetchClaimTypes(),
      staffClaimsStore.fetchClaims({ userId: authStore.profile?.id }),
    ]);
  } catch (err) {
    console.error("Error loading claims data:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    claim_type_id: "",
    description: "",
    amount: 0,
    expense_date: new Date().toISOString().split("T")[0],
    receipt_url: "",
    notes: "",
  };
  formError.value = "";
};

const openClaimModal = () => {
  resetForm();
  showClaimModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.description) {
    formError.value = "Description is required";
    return;
  }
  if (formData.value.amount <= 0) {
    formError.value = "Amount must be greater than 0";
    return;
  }

  formError.value = "";

  const { error } = await staffClaimsStore.createClaim({
    user_id: authStore.profile?.id || "",
    claim_type_id: formData.value.claim_type_id || undefined,
    description: formData.value.description,
    amount: formData.value.amount,
    expense_date: formData.value.expense_date,
    receipt_url: formData.value.receipt_url || undefined,
    notes: formData.value.notes || undefined,
  });

  if (error) {
    formError.value = error;
  } else {
    showClaimModal.value = false;
    formSuccess.value = "Claim submitted successfully";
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

const getClaimTypeName = (claimTypeId: string | null) => {
  if (!claimTypeId) return "General";
  const claimType = staffClaimsStore.claimTypes.find((t) => t.id === claimTypeId);
  return claimType?.name || "General";
};

// Calculate totals
const totalPending = computed(() => myPendingClaims.value.reduce((sum, c) => sum + Number(c.amount), 0));
const totalApproved = computed(() => myApprovedClaims.value.reduce((sum, c) => sum + Number(c.amount), 0));
const totalPaid = computed(() => myPaidClaims.value.reduce((sum, c) => sum + Number(c.amount), 0));
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My Claims</h2>
      <Button variant="primary" @click="openClaimModal">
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
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending</div>
            <div class="text-xl font-bold">{{ formatCurrency(totalPending) }}</div>
            <div class="text-xs text-slate-400">{{ myPendingClaims.length }} claims</div>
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
            <div class="text-xl font-bold">{{ formatCurrency(totalApproved) }}</div>
            <div class="text-xs text-slate-400">{{ myApprovedClaims.length }} claims</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="Banknote" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Paid</div>
            <div class="text-xl font-bold">{{ formatCurrency(totalPaid) }}</div>
            <div class="text-xs text-slate-400">{{ myPaidClaims.length }} claims</div>
          </div>
        </div>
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
            <th class="px-5 py-3 font-medium">Claim #</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Description</th>
            <th class="px-5 py-3 font-medium">Date</th>
            <th class="px-5 py-3 font-medium">Amount</th>
            <th class="px-5 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="claim in myClaims"
            :key="claim.id"
            class="border-b border-slate-100"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ claim.claim_number }}</td>
            <td class="px-5 py-3">{{ getClaimTypeName(claim.claim_type_id) }}</td>
            <td class="px-5 py-3">{{ claim.description }}</td>
            <td class="px-5 py-3">{{ formatDate(claim.expense_date) }}</td>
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
          </tr>
          <tr v-if="myClaims.length === 0">
            <td colspan="6" class="px-5 py-10 text-center text-slate-500">
              No claims found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Submit Claim Modal -->
    <Dialog :open="showClaimModal" @close="showClaimModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Submit Expense Claim</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Claim Type (Optional)</FormLabel>
            <CustomDropdown
              v-model="formData.claim_type_id"
              :options="claimTypeOptions"
              placeholder="Select claim type"
            />
          </div>
          <div class="col-span-12">
            <FormLabel>Description</FormLabel>
            <FormTextarea v-model="formData.description" rows="2" placeholder="e.g., Parking for client meeting" />
          </div>
          <div class="col-span-6">
            <FormLabel>Amount (RM)</FormLabel>
            <FormInput v-model.number="formData.amount" type="number" step="0.01" />
          </div>
          <div class="col-span-6">
            <FormLabel>Expense Date</FormLabel>
            <FormInput v-model="formData.expense_date" type="date" />
          </div>
          <div class="col-span-12">
            <FormLabel>Receipt URL (Optional)</FormLabel>
            <FormInput v-model="formData.receipt_url" type="url" placeholder="https://..." />
          </div>
          <div class="col-span-12">
            <FormLabel>Notes (Optional)</FormLabel>
            <FormTextarea v-model="formData.notes" rows="2" />
          </div>
          <div v-if="formError" class="col-span-12">
            <Alert variant="soft-danger">{{ formError }}</Alert>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            @click="showClaimModal = false"
            class="w-20 mr-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            @click="handleSubmit"
            :disabled="staffClaimsStore.loading"
          >
            <Lucide v-if="staffClaimsStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Submit
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
