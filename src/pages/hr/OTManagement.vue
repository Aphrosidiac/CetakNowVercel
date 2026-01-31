<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useOvertimeStore, type OTRequest } from "@/stores/overtime";
import { useUsersStore } from "@/stores/users";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const otStore = useOvertimeStore();
const usersStore = useUsersStore();

const loading = ref(true);
const showDetailModal = ref(false);
const showApproveConfirm = ref(false);
const showRejectModal = ref(false);
const showPayConfirm = ref(false);
const showSettingsModal = ref(false);
const selectedRequest = ref<OTRequest | null>(null);
const rejectReason = ref("");
const formError = ref("");
const formSuccess = ref("");
const statusFilter = ref("pending");
const activeTab = ref<"requests" | "history">("requests");

// History tab filters
const historyStatusFilter = ref("all");
const historyStaffFilter = ref("all");
const historyDateFrom = ref("");
const historyDateTo = ref("");
const historySortBy = ref("date_desc");

const settingsData = ref({
  hourly_rate: 10,
  weekday_multiplier: 1.5,
  weekend_multiplier: 2.0,
  holiday_multiplier: 2.0,
});

const statusOptions = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "paid", label: "Paid" },
];

const filteredRequests = computed(() => {
  if (statusFilter.value === "all") return otStore.allOTRequests;
  return otStore.allOTRequests.filter((r) => r.status === statusFilter.value);
});

onMounted(async () => {
  try {
    await Promise.all([
      otStore.fetchSettings(),
      otStore.fetchAllRequests(),
      usersStore.fetchUsers(),
    ]);
    if (otStore.settings) {
      settingsData.value = {
        hourly_rate: otStore.settings.hourly_rate,
        weekday_multiplier: otStore.settings.weekday_multiplier,
        weekend_multiplier: otStore.settings.weekend_multiplier,
        holiday_multiplier: otStore.settings.holiday_multiplier,
      };
    }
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

const openDetailModal = (request: OTRequest) => {
  selectedRequest.value = request;
  showDetailModal.value = true;
};

const openApproveConfirm = (request: OTRequest) => {
  selectedRequest.value = request;
  showApproveConfirm.value = true;
};

const openPayConfirm = (request: OTRequest) => {
  selectedRequest.value = request;
  showPayConfirm.value = true;
};

const openRejectModal = (request: OTRequest) => {
  selectedRequest.value = request;
  rejectReason.value = "";
  showRejectModal.value = true;
};

const handleApprove = async () => {
  if (!selectedRequest.value) return;
  const { error } = await otStore.approveRequest(selectedRequest.value.id);
  if (error) {
    formError.value = error;
  } else {
    showApproveConfirm.value = false;
    formSuccess.value = `OT request ${selectedRequest.value.request_number} approved`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleReject = async () => {
  if (!selectedRequest.value) return;
  if (!rejectReason.value.trim()) {
    formError.value = "Please provide a rejection reason";
    return;
  }

  const { error } = await otStore.rejectRequest(selectedRequest.value.id, rejectReason.value);
  if (error) {
    formError.value = error;
  } else {
    showRejectModal.value = false;
    formSuccess.value = `OT request ${selectedRequest.value.request_number} rejected`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleMarkPaid = async () => {
  if (!selectedRequest.value) return;
  const { error } = await otStore.markAsPaid(selectedRequest.value.id);
  if (error) {
    formError.value = error;
  } else {
    showPayConfirm.value = false;
    formSuccess.value = `OT request ${selectedRequest.value.request_number} marked as paid`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleSaveSettings = async () => {
  const { error } = await otStore.updateSettings(settingsData.value);
  if (error) {
    formError.value = error;
  } else {
    showSettingsModal.value = false;
    formSuccess.value = "OT settings updated successfully";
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

const formatTime = (time: string) => {
  const [hours, minutes] = time.split(":");
  const h = parseInt(hours);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${minutes} ${ampm}`;
};

const pendingCount = computed(() => otStore.allOTRequests.filter((r) => r.status === "pending").length);
const totalPendingAmount = computed(() => 
  otStore.allOTRequests
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + Number(r.total_amount), 0)
);
const totalApprovedAmount = computed(() => 
  otStore.allOTRequests
    .filter((r) => r.status === "approved")
    .reduce((sum, r) => sum + Number(r.total_amount), 0)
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

const sortOptions = [
  { value: "date_desc", label: "Date (Newest First)" },
  { value: "date_asc", label: "Date (Oldest First)" },
  { value: "staff_asc", label: "Staff (A-Z)" },
  { value: "staff_desc", label: "Staff (Z-A)" },
  { value: "hours_desc", label: "Hours (Most First)" },
  { value: "hours_asc", label: "Hours (Least First)" },
  { value: "amount_desc", label: "Amount (Highest First)" },
  { value: "amount_asc", label: "Amount (Lowest First)" },
];

const historyRequests = computed(() => {
  let requests = [...otStore.allOTRequests];

  // Filter by status
  if (historyStatusFilter.value !== "all") {
    requests = requests.filter(r => r.status === historyStatusFilter.value);
  }

  // Filter by staff
  if (historyStaffFilter.value !== "all") {
    requests = requests.filter(r => r.user_id === historyStaffFilter.value);
  }

  // Filter by date range
  if (historyDateFrom.value) {
    const fromDate = new Date(historyDateFrom.value);
    requests = requests.filter(r => new Date(r.ot_date) >= fromDate);
  }
  if (historyDateTo.value) {
    const toDate = new Date(historyDateTo.value);
    requests = requests.filter(r => new Date(r.ot_date) <= toDate);
  }

  // Sort
  switch (historySortBy.value) {
    case "date_desc":
      requests.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case "date_asc":
      requests.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      break;
    case "staff_asc":
      requests.sort((a, b) => getUserName(a.user_id).localeCompare(getUserName(b.user_id)));
      break;
    case "staff_desc":
      requests.sort((a, b) => getUserName(b.user_id).localeCompare(getUserName(a.user_id)));
      break;
    case "hours_desc":
      requests.sort((a, b) => Number(b.total_hours) - Number(a.total_hours));
      break;
    case "hours_asc":
      requests.sort((a, b) => Number(a.total_hours) - Number(b.total_hours));
      break;
    case "amount_desc":
      requests.sort((a, b) => Number(b.total_amount) - Number(a.total_amount));
      break;
    case "amount_asc":
      requests.sort((a, b) => Number(a.total_amount) - Number(b.total_amount));
      break;
  }

  return requests;
});

const historyTotalHours = computed(() => 
  historyRequests.value.reduce((sum, r) => sum + Number(r.total_hours), 0)
);

const historyTotalAmount = computed(() => 
  historyRequests.value.reduce((sum, r) => sum + Number(r.total_amount), 0)
);

const clearHistoryFilters = () => {
  historyStatusFilter.value = "all";
  historyStaffFilter.value = "all";
  historyDateFrom.value = "";
  historyDateTo.value = "";
  historySortBy.value = "date_desc";
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">OT Management</h2>
      <div class="flex items-center gap-3">
        <Button variant="outline-secondary" @click="showSettingsModal = true">
          <Lucide icon="Settings" class="w-4 h-4 mr-2" />
          OT Settings
        </Button>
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
        :variant="activeTab === 'requests' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'requests'"
      >
        <Lucide icon="ClipboardList" class="w-4 h-4 mr-2" />
        Requests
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
    <div v-if="activeTab === 'requests'" class="grid grid-cols-1 md:grid-cols-4 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-slate-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Current Rate</div>
            <div class="text-xl font-bold">{{ formatCurrency(otStore.settings?.hourly_rate || 10) }}/hr</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="AlertCircle" class="w-6 h-6 text-yellow-600" />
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
            <Lucide icon="Calculator" class="w-6 h-6 text-purple-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Multipliers</div>
            <div class="text-sm">
              <span class="text-slate-600">WD:</span> {{ otStore.settings?.weekday_multiplier || 1.5 }}x |
              <span class="text-slate-600">WE:</span> {{ otStore.settings?.weekend_multiplier || 2 }}x
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Requests Tab -->
    <div v-else-if="activeTab === 'requests'" class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-3 font-medium">Request #</th>
            <th class="px-5 py-3 font-medium">Staff</th>
            <th class="px-5 py-3 font-medium">Date</th>
            <th class="px-5 py-3 font-medium">Time</th>
            <th class="px-5 py-3 font-medium">Hours</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Amount</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="request in filteredRequests"
            :key="request.id"
            class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
            @click="openDetailModal(request)"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ request.request_number }}</td>
            <td class="px-5 py-3">{{ getUserName(request.user_id) }}</td>
            <td class="px-5 py-3">{{ formatDate(request.ot_date) }}</td>
            <td class="px-5 py-3 text-sm">
              {{ formatTime(request.start_time) }} - {{ formatTime(request.end_time) }}
            </td>
            <td class="px-5 py-3">{{ request.total_hours }}h</td>
            <td class="px-5 py-3 capitalize">{{ request.day_type }}</td>
            <td class="px-5 py-3 font-medium">{{ formatCurrency(request.total_amount) }}</td>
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
            <td class="px-5 py-3" @click.stop>
              <div class="flex items-center gap-2">
                <template v-if="request.status === 'pending'">
                  <Button
                    variant="soft-success"
                    size="sm"
                    @click="openApproveConfirm(request)"
                    :disabled="otStore.loading"
                  >
                    <Lucide icon="Check" class="w-4 h-4" />
                  </Button>
                  <Button
                    variant="soft-danger"
                    size="sm"
                    @click="openRejectModal(request)"
                  >
                    <Lucide icon="X" class="w-4 h-4" />
                  </Button>
                </template>
                <template v-else-if="request.status === 'approved'">
                  <Button
                    variant="soft-success"
                    size="sm"
                    @click="openPayConfirm(request)"
                    :disabled="otStore.loading"
                  >
                    <Lucide icon="Banknote" class="w-4 h-4 mr-1" />
                    Pay
                  </Button>
                </template>
                <span v-else class="text-slate-400">-</span>
              </div>
            </td>
          </tr>
          <tr v-if="filteredRequests.length === 0">
            <td colspan="9" class="px-5 py-10 text-center text-slate-500">
              No OT requests found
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
        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-end">
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Status</FormLabel>
            <CustomDropdown v-model="historyStatusFilter" :options="statusOptions" />
          </div>
          <div class="space-y-1">
            <FormLabel class="text-xs text-slate-500">Staff</FormLabel>
            <CustomDropdown v-model="historyStaffFilter" :options="staffOptions" />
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
          <h3 class="font-medium">OT Request History</h3>
          <div class="flex items-center gap-4">
            <span class="text-sm text-slate-500">{{ historyRequests.length }} records</span>
            <span class="text-sm text-slate-500">{{ historyTotalHours.toFixed(1) }} hrs</span>
            <span class="text-sm font-medium text-primary">Total: {{ formatCurrency(historyTotalAmount) }}</span>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Request #</th>
                <th class="px-5 py-3 font-medium">Staff</th>
                <th class="px-5 py-3 font-medium">Date</th>
                <th class="px-5 py-3 font-medium">Time</th>
                <th class="px-5 py-3 font-medium">Hours</th>
                <th class="px-5 py-3 font-medium">Type</th>
                <th class="px-5 py-3 font-medium">Amount</th>
                <th class="px-5 py-3 font-medium">Status</th>
                <th class="px-5 py-3 font-medium">Submitted</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="request in historyRequests"
                :key="request.id"
                class="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                @click="openDetailModal(request)"
              >
                <td class="px-5 py-3 font-mono text-sm">{{ request.request_number }}</td>
                <td class="px-5 py-3">{{ getUserName(request.user_id) }}</td>
                <td class="px-5 py-3">{{ formatDate(request.ot_date) }}</td>
                <td class="px-5 py-3 text-sm">{{ formatTime(request.start_time) }} - {{ formatTime(request.end_time) }}</td>
                <td class="px-5 py-3">{{ request.total_hours }}</td>
                <td class="px-5 py-3 capitalize">{{ request.day_type }}</td>
                <td class="px-5 py-3 font-medium">{{ formatCurrency(request.total_amount) }}</td>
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
                <td class="px-5 py-3 text-sm text-slate-500">{{ formatDate(request.created_at) }}</td>
              </tr>
              <tr v-if="historyRequests.length === 0">
                <td colspan="9" class="px-5 py-10 text-center text-slate-500">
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
      <Dialog.Panel v-if="selectedRequest">
        <Dialog.Title>
          <h2 class="text-base font-medium">OT Request Details</h2>
        </Dialog.Title>
        <Dialog.Description class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-slate-500">Request Number</div>
              <div class="font-mono font-medium">{{ selectedRequest.request_number }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Status</div>
              <div>
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    getStatusBadge(selectedRequest.status).bg,
                    getStatusBadge(selectedRequest.status).text,
                  ]"
                >
                  {{ getStatusBadge(selectedRequest.status).label }}
                </span>
              </div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Staff</div>
              <div class="font-medium">{{ getUserName(selectedRequest.user_id) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">OT Date</div>
              <div>{{ formatDate(selectedRequest.ot_date) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Start Time</div>
              <div>{{ formatTime(selectedRequest.start_time) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">End Time</div>
              <div>{{ formatTime(selectedRequest.end_time) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Total Hours</div>
              <div class="font-bold text-primary text-lg">{{ selectedRequest.total_hours }} hours</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Day Type</div>
              <div class="capitalize">{{ selectedRequest.day_type }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Total Amount</div>
              <div class="font-bold text-primary text-lg">{{ formatCurrency(selectedRequest.total_amount) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Submitted</div>
              <div>{{ formatDate(selectedRequest.created_at) }}</div>
            </div>
          </div>
          <div v-if="selectedRequest.reason">
            <div class="text-sm text-slate-500 mb-2">Reason</div>
            <div class="p-3 bg-slate-50 rounded-lg text-sm whitespace-pre-wrap">{{ selectedRequest.reason }}</div>
          </div>
          <div v-if="selectedRequest.rejection_reason">
            <div class="text-sm text-slate-500 mb-2">Rejection Reason</div>
            <div class="p-3 bg-red-50 rounded-lg text-sm text-red-700">{{ selectedRequest.rejection_reason }}</div>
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
          <h2 class="text-base font-medium">Approve OT Request</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Are you sure you want to approve OT request <strong>{{ selectedRequest?.request_number }}</strong> for 
            <strong>{{ selectedRequest ? getUserName(selectedRequest.user_id) : '' }}</strong>?
          </p>
          <div class="p-4 bg-blue-50 rounded-lg">
            <div class="grid grid-cols-2 gap-2 text-sm">
              <div class="text-slate-600">Date:</div>
              <div>{{ selectedRequest ? formatDate(selectedRequest.ot_date) : '' }}</div>
              <div class="text-slate-600">Hours:</div>
              <div class="font-bold">{{ selectedRequest?.total_hours }} hours</div>
              <div class="text-slate-600">Amount:</div>
              <div class="font-bold text-primary text-lg">{{ formatCurrency(selectedRequest?.total_amount || 0) }}</div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showApproveConfirm = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="success" @click="handleApprove" :disabled="otStore.loading">
            <Lucide icon="Check" class="w-4 h-4 mr-2" />
            Yes, Approve
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Pay Confirmation Modal -->
    <Dialog :open="showPayConfirm" @close="showPayConfirm = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Mark OT as Paid</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Are you sure you want to mark OT request <strong>{{ selectedRequest?.request_number }}</strong> as paid?
          </p>
          <div class="p-4 bg-green-50 rounded-lg">
            <div class="grid grid-cols-2 gap-2 text-sm">
              <div class="text-slate-600">Staff:</div>
              <div class="font-medium">{{ selectedRequest ? getUserName(selectedRequest.user_id) : '' }}</div>
              <div class="text-slate-600">Amount to pay:</div>
              <div class="font-bold text-primary text-xl">{{ formatCurrency(selectedRequest?.total_amount || 0) }}</div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showPayConfirm = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="success" @click="handleMarkPaid" :disabled="otStore.loading">
            <Lucide icon="Banknote" class="w-4 h-4 mr-2" />
            Yes, Mark as Paid
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- OT Settings Modal -->
    <Dialog :open="showSettingsModal" @close="showSettingsModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">OT Settings</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Hourly Rate (RM)</FormLabel>
            <FormInput v-model.number="settingsData.hourly_rate" type="number" step="0.50" />
            <p class="text-xs text-slate-500 mt-1">Base rate per hour before multipliers</p>
          </div>
          <div class="col-span-12">
            <FormLabel>Weekday Multiplier</FormLabel>
            <FormInput v-model.number="settingsData.weekday_multiplier" type="number" step="0.1" />
          </div>
          <div class="col-span-12">
            <FormLabel>Weekend Multiplier</FormLabel>
            <FormInput v-model.number="settingsData.weekend_multiplier" type="number" step="0.1" />
          </div>
          <div class="col-span-12">
            <FormLabel>Holiday Multiplier</FormLabel>
            <FormInput v-model.number="settingsData.holiday_multiplier" type="number" step="0.1" />
          </div>
          <div class="col-span-12 p-3 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-600">
              <strong>Example Calculation:</strong><br>
              2 hours on weekend = 2 × RM{{ settingsData.hourly_rate }} × {{ settingsData.weekend_multiplier }} = 
              <strong>RM{{ (2 * settingsData.hourly_rate * settingsData.weekend_multiplier).toFixed(2) }}</strong>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showSettingsModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="primary" @click="handleSaveSettings" :disabled="otStore.loading">
            Save Settings
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Reject Modal -->
    <Dialog :open="showRejectModal" @close="showRejectModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Reject OT Request</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Rejecting OT request <strong>{{ selectedRequest?.request_number }}</strong> for 
            <strong>{{ selectedRequest ? getUserName(selectedRequest.user_id) : '' }}</strong>
          </p>
          <FormLabel>Rejection Reason</FormLabel>
          <FormTextarea v-model="rejectReason" rows="3" placeholder="Please provide a reason for rejection" />
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showRejectModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="danger" @click="handleReject" :disabled="otStore.loading">
            Reject Request
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
