<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useBenefitsStore, type BenefitClaim } from "@/stores/benefits";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const benefitsStore = useBenefitsStore();
const authStore = useAuthStore();

const loading = ref(true);
const showClaimModal = ref(false);
const formError = ref("");
const formSuccess = ref("");
const activeTab = ref<"balance" | "history">("balance");

const formData = ref({
  benefit_type_id: "",
  amount: 0,
  description: "",
  claim_date: new Date().toISOString().split("T")[0],
  receipt_url: "",
});

const benefitTypeOptions = computed(() =>
  benefitsStore.activeBenefitTypes.map((t) => ({ value: t.id, label: t.name }))
);

onMounted(async () => {
  try {
    await Promise.all([
      benefitsStore.fetchBenefitTypes(),
      benefitsStore.fetchMyBalances(),
      benefitsStore.fetchMyClaims(),
    ]);
  } catch (err) {
    console.error("Error loading benefits data:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    benefit_type_id: "",
    amount: 0,
    description: "",
    claim_date: new Date().toISOString().split("T")[0],
    receipt_url: "",
  };
  formError.value = "";
};

const openClaimModal = () => {
  resetForm();
  showClaimModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.benefit_type_id) {
    formError.value = "Please select benefit type";
    return;
  }
  if (formData.value.amount <= 0) {
    formError.value = "Amount must be greater than 0";
    return;
  }
  if (!formData.value.description) {
    formError.value = "Description is required";
    return;
  }

  formError.value = "";

  const { error } = await benefitsStore.submitClaim({
    benefit_type_id: formData.value.benefit_type_id,
    amount: formData.value.amount,
    description: formData.value.description,
    claim_date: formData.value.claim_date,
    receipt_url: formData.value.receipt_url || undefined,
  });

  if (error) {
    formError.value = error;
  } else {
    showClaimModal.value = false;
    formSuccess.value = "Benefit claim submitted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
    await benefitsStore.fetchMyBalances();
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

const getUsagePercentage = (used: number, limit: number) => {
  if (limit === 0) return 0;
  return Math.min(100, (used / limit) * 100);
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My Benefits</h2>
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

    <!-- Tabs -->
    <div class="flex gap-2 mb-5">
      <Button
        :variant="activeTab === 'balance' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'balance'"
      >
        Benefit Balance
      </Button>
      <Button
        :variant="activeTab === 'history' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'history'"
      >
        Claim History
      </Button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Balance Tab -->
    <div v-else-if="activeTab === 'balance'">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div
          v-for="balance in benefitsStore.benefitBalances"
          :key="balance.id"
          class="intro-y box p-5"
        >
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-medium">{{ balance.benefit_type?.name || "Benefit" }}</h3>
            <Lucide icon="Heart" class="w-5 h-5 text-slate-400" />
          </div>
          
          <!-- Progress Bar -->
          <div class="mb-3">
            <div class="flex justify-between text-sm mb-1">
              <span class="text-slate-500">Used</span>
              <span class="font-medium">
                {{ formatCurrency(balance.used_amount) }} / {{ formatCurrency(balance.limit_amount) }}
              </span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2">
              <div
                class="h-2 rounded-full transition-all"
                :class="getUsagePercentage(balance.used_amount, balance.limit_amount) > 80 ? 'bg-red-500' : 'bg-primary'"
                :style="{ width: `${getUsagePercentage(balance.used_amount, balance.limit_amount)}%` }"
              ></div>
            </div>
          </div>

          <div class="text-2xl font-bold text-primary">
            {{ formatCurrency(balance.limit_amount - balance.used_amount) }}
            <span class="text-sm font-normal text-slate-500">remaining</span>
          </div>
        </div>

        <div v-if="benefitsStore.benefitBalances.length === 0" class="col-span-full text-center py-10 text-slate-500">
          No benefit balances found. Please contact HR to set up your benefit entitlements.
        </div>
      </div>
    </div>

    <!-- History Tab -->
    <div v-else-if="activeTab === 'history'" class="intro-y box overflow-hidden">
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
            v-for="claim in benefitsStore.benefitClaims"
            :key="claim.id"
            class="border-b border-slate-100"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ claim.claim_number }}</td>
            <td class="px-5 py-3">{{ claim.benefit_type?.name || "-" }}</td>
            <td class="px-5 py-3">{{ claim.description || "-" }}</td>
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
          </tr>
          <tr v-if="benefitsStore.benefitClaims.length === 0">
            <td colspan="6" class="px-5 py-10 text-center text-slate-500">
              No benefit claims found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Submit Claim Modal -->
    <Dialog :open="showClaimModal" @close="showClaimModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Submit Benefit Claim</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Benefit Type</FormLabel>
            <CustomDropdown
              v-model="formData.benefit_type_id"
              :options="benefitTypeOptions"
              placeholder="Select benefit type"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>Amount (RM)</FormLabel>
            <FormInput v-model.number="formData.amount" type="number" step="0.01" />
          </div>
          <div class="col-span-6">
            <FormLabel>Claim Date</FormLabel>
            <FormInput v-model="formData.claim_date" type="date" />
          </div>
          <div class="col-span-12">
            <FormLabel>Description</FormLabel>
            <FormTextarea v-model="formData.description" rows="2" placeholder="e.g., Medical checkup at Clinic XYZ" />
          </div>
          <div class="col-span-12">
            <FormLabel>Receipt URL (Optional)</FormLabel>
            <FormInput v-model="formData.receipt_url" type="url" placeholder="https://..." />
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
            :disabled="benefitsStore.loading"
          >
            <Lucide v-if="benefitsStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Submit
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
