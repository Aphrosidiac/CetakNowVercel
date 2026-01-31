<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useLeaveStore, type LeaveRequest } from "@/stores/leave";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const leaveStore = useLeaveStore();
const authStore = useAuthStore();

const loading = ref(true);
const showApplyModal = ref(false);
const showCancelModal = ref(false);
const selectedRequest = ref<LeaveRequest | null>(null);
const formError = ref("");
const formSuccess = ref("");
const activeTab = ref<"balance" | "history">("balance");

const formData = ref({
  leave_type_id: "",
  start_date: "",
  end_date: "",
  total_days: 1,
  reason: "",
});

const leaveTypeOptions = computed(() =>
  leaveStore.activeLeaveTypes.map((t) => ({ value: t.id, label: t.name }))
);

onMounted(async () => {
  try {
    await Promise.all([
      leaveStore.fetchLeaveTypes(),
      leaveStore.fetchMyBalances(),
      leaveStore.fetchMyRequests(),
    ]);
  } catch (err) {
    console.error("Error loading leave data:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    leave_type_id: "",
    start_date: "",
    end_date: "",
    total_days: 1,
    reason: "",
  };
  formError.value = "";
};

const openApplyModal = () => {
  resetForm();
  showApplyModal.value = true;
};

const calculateDays = () => {
  if (formData.value.start_date && formData.value.end_date) {
    const start = new Date(formData.value.start_date);
    const end = new Date(formData.value.end_date);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    formData.value.total_days = diffDays;
  }
};

const handleSubmit = async () => {
  if (!formData.value.leave_type_id) {
    formError.value = "Please select leave type";
    return;
  }
  if (!formData.value.start_date || !formData.value.end_date) {
    formError.value = "Please select start and end dates";
    return;
  }

  formError.value = "";

  const { error } = await leaveStore.submitRequest({
    leave_type_id: formData.value.leave_type_id,
    start_date: formData.value.start_date,
    end_date: formData.value.end_date,
    total_days: formData.value.total_days,
    reason: formData.value.reason || undefined,
  });

  if (error) {
    formError.value = error;
  } else {
    showApplyModal.value = false;
    formSuccess.value = "Leave request submitted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
    await leaveStore.fetchMyBalances();
  }
};

const openCancelModal = (request: LeaveRequest) => {
  selectedRequest.value = request;
  showCancelModal.value = true;
};

const handleCancel = async () => {
  if (!selectedRequest.value) return;

  const { error } = await leaveStore.cancelRequest(selectedRequest.value.id);
  if (error) {
    formError.value = error;
  } else {
    showCancelModal.value = false;
    formSuccess.value = "Leave request cancelled";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700", label: "Pending" };
    case "approved":
      return { bg: "bg-green-100", text: "text-green-700", label: "Approved" };
    case "rejected":
      return { bg: "bg-red-100", text: "text-red-700", label: "Rejected" };
    case "cancelled":
      return { bg: "bg-slate-100", text: "text-slate-700", label: "Cancelled" };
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
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My Leave</h2>
      <Button variant="primary" @click="openApplyModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Apply Leave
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
        Leave Balance
      </Button>
      <Button
        :variant="activeTab === 'history' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'history'"
      >
        Leave History
      </Button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Balance Tab -->
    <div v-else-if="activeTab === 'balance'">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div
          v-for="balance in leaveStore.leaveBalances"
          :key="balance.id"
          class="intro-y box p-5"
        >
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-medium">{{ balance.leave_type?.name || "Leave" }}</h3>
            <Lucide icon="Calendar" class="w-5 h-5 text-slate-400" />
          </div>
          <div class="text-3xl font-bold text-primary mb-2">
            {{ (balance.entitled_days + balance.carried_forward - balance.used_days).toFixed(1) }}
            <span class="text-sm font-normal text-slate-500">days remaining</span>
          </div>
          <div class="text-sm text-slate-500">
            <div class="flex justify-between">
              <span>Entitled:</span>
              <span>{{ balance.entitled_days }} days</span>
            </div>
            <div v-if="balance.carried_forward > 0" class="flex justify-between">
              <span>Carried Forward:</span>
              <span>{{ balance.carried_forward }} days</span>
            </div>
            <div class="flex justify-between">
              <span>Used:</span>
              <span>{{ balance.used_days }} days</span>
            </div>
          </div>
        </div>

        <div v-if="leaveStore.leaveBalances.length === 0" class="col-span-full text-center py-10 text-slate-500">
          No leave balances found. Please contact HR to set up your leave entitlements.
        </div>
      </div>
    </div>

    <!-- History Tab -->
    <div v-else-if="activeTab === 'history'" class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-3 font-medium">Request #</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Dates</th>
            <th class="px-5 py-3 font-medium">Days</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="request in leaveStore.leaveRequests"
            :key="request.id"
            class="border-b border-slate-100"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ request.request_number }}</td>
            <td class="px-5 py-3">{{ request.leave_type?.name || "-" }}</td>
            <td class="px-5 py-3">
              {{ formatDate(request.start_date) }} - {{ formatDate(request.end_date) }}
            </td>
            <td class="px-5 py-3">{{ request.total_days }}</td>
            <td class="px-5 py-3">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusBadge(request.status).bg,
                  getStatusBadge(request.status).text,
                ]"
              >
                {{ getStatusBadge(request.status).label }}
              </span>
            </td>
            <td class="px-5 py-3">
              <Button
                v-if="request.status === 'pending'"
                variant="soft-danger"
                size="sm"
                @click="openCancelModal(request)"
              >
                Cancel
              </Button>
              <span v-else class="text-slate-400">-</span>
            </td>
          </tr>
          <tr v-if="leaveStore.leaveRequests.length === 0">
            <td colspan="6" class="px-5 py-10 text-center text-slate-500">
              No leave requests found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Apply Leave Modal -->
    <Dialog :open="showApplyModal" @close="showApplyModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Apply for Leave</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Leave Type</FormLabel>
            <CustomDropdown
              v-model="formData.leave_type_id"
              :options="leaveTypeOptions"
              placeholder="Select leave type"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>Start Date</FormLabel>
            <FormInput
              v-model="formData.start_date"
              type="date"
              @change="calculateDays"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>End Date</FormLabel>
            <FormInput
              v-model="formData.end_date"
              type="date"
              @change="calculateDays"
            />
          </div>
          <div class="col-span-12">
            <FormLabel>Total Days: {{ formData.total_days }}</FormLabel>
          </div>
          <div class="col-span-12">
            <FormLabel>Reason (Optional)</FormLabel>
            <FormTextarea v-model="formData.reason" rows="3" />
          </div>
          <div v-if="formError" class="col-span-12">
            <Alert variant="soft-danger">{{ formError }}</Alert>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            @click="showApplyModal = false"
            class="w-20 mr-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            @click="handleSubmit"
            :disabled="leaveStore.loading"
          >
            <Lucide v-if="leaveStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Submit
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Cancel Confirmation Modal -->
    <Dialog :open="showCancelModal" @close="showCancelModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Cancel Leave Request</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p>Are you sure you want to cancel this leave request?</p>
          <p class="mt-2 font-medium">{{ selectedRequest?.request_number }}</p>
        </Dialog.Description>
        <Dialog.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            @click="showCancelModal = false"
            class="w-20 mr-1"
          >
            No
          </Button>
          <Button type="button" variant="danger" @click="handleCancel">
            Yes, Cancel
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
