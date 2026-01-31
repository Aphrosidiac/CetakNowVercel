<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useLeaveStore, type LeaveRequest } from "@/stores/leave";
import { useUsersStore } from "@/stores/users";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const leaveStore = useLeaveStore();
const usersStore = useUsersStore();

const loading = ref(true);
const showDetailModal = ref(false);
const showApproveConfirm = ref(false);
const showRejectModal = ref(false);
const selectedRequest = ref<LeaveRequest | null>(null);
const rejectReason = ref("");
const formError = ref("");
const formSuccess = ref("");
const statusFilter = ref("pending");
const activeTab = ref<"requests" | "history">("requests");

// History tab filters
const historyStatusFilter = ref("all");
const historyStaffFilter = ref("all");
const historyLeaveTypeFilter = ref("all");
const historyDateFrom = ref("");
const historyDateTo = ref("");
const historySortBy = ref("date_desc");

const statusOptions = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

const filteredRequests = computed(() => {
  if (statusFilter.value === "all") return leaveStore.allLeaveRequests;
  return leaveStore.allLeaveRequests.filter((r) => r.status === statusFilter.value);
});

onMounted(async () => {
  try {
    await Promise.all([
      leaveStore.fetchLeaveTypes(),
      leaveStore.fetchAllRequests(),
      usersStore.fetchUsers(),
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

const openDetailModal = (request: LeaveRequest) => {
  selectedRequest.value = request;
  showDetailModal.value = true;
};

const openApproveConfirm = (request: LeaveRequest) => {
  selectedRequest.value = request;
  showApproveConfirm.value = true;
};

const openRejectModal = (request: LeaveRequest) => {
  selectedRequest.value = request;
  rejectReason.value = "";
  showRejectModal.value = true;
};

const handleApprove = async () => {
  if (!selectedRequest.value) return;
  const { error } = await leaveStore.approveRequest(selectedRequest.value.id);
  if (error) {
    formError.value = error;
  } else {
    showApproveConfirm.value = false;
    formSuccess.value = `Leave request ${selectedRequest.value.request_number} approved`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleReject = async () => {
  if (!selectedRequest.value) return;
  if (!rejectReason.value.trim()) {
    formError.value = "Please provide a rejection reason";
    return;
  }

  const { error } = await leaveStore.rejectRequest(selectedRequest.value.id, rejectReason.value);
  if (error) {
    formError.value = error;
  } else {
    showRejectModal.value = false;
    formSuccess.value = `Leave request ${selectedRequest.value.request_number} rejected`;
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

const pendingCount = computed(() => leaveStore.allLeaveRequests.filter((r) => r.status === "pending").length);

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

const leaveTypeOptions = computed(() => [
  { value: "all", label: "All Leave Types" },
  ...leaveStore.leaveTypes.map(lt => ({
    value: lt.id,
    label: lt.name,
  }))
]);

const sortOptions = [
  { value: "date_desc", label: "Date (Newest First)" },
  { value: "date_asc", label: "Date (Oldest First)" },
  { value: "staff_asc", label: "Staff (A-Z)" },
  { value: "staff_desc", label: "Staff (Z-A)" },
  { value: "days_desc", label: "Days (Most First)" },
  { value: "days_asc", label: "Days (Least First)" },
];

const historyRequests = computed(() => {
  let requests = [...leaveStore.allLeaveRequests];

  // Filter by status
  if (historyStatusFilter.value !== "all") {
    requests = requests.filter(r => r.status === historyStatusFilter.value);
  }

  // Filter by staff
  if (historyStaffFilter.value !== "all") {
    requests = requests.filter(r => r.user_id === historyStaffFilter.value);
  }

  // Filter by leave type
  if (historyLeaveTypeFilter.value !== "all") {
    requests = requests.filter(r => r.leave_type_id === historyLeaveTypeFilter.value);
  }

  // Filter by date range
  if (historyDateFrom.value) {
    const fromDate = new Date(historyDateFrom.value);
    requests = requests.filter(r => new Date(r.start_date) >= fromDate);
  }
  if (historyDateTo.value) {
    const toDate = new Date(historyDateTo.value);
    requests = requests.filter(r => new Date(r.start_date) <= toDate);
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
    case "days_desc":
      requests.sort((a, b) => b.total_days - a.total_days);
      break;
    case "days_asc":
      requests.sort((a, b) => a.total_days - b.total_days);
      break;
  }

  return requests;
});

const clearHistoryFilters = () => {
  historyStatusFilter.value = "all";
  historyStaffFilter.value = "all";
  historyLeaveTypeFilter.value = "all";
  historyDateFrom.value = "";
  historyDateTo.value = "";
  historySortBy.value = "date_desc";
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Leave Management</h2>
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
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Dates</th>
            <th class="px-5 py-3 font-medium">Days</th>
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
            <td class="px-5 py-3">{{ request.leave_type?.name || "-" }}</td>
            <td class="px-5 py-3 text-sm">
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
            <td class="px-5 py-3" @click.stop>
              <div class="flex items-center gap-2">
                <template v-if="request.status === 'pending'">
                  <Button
                    variant="soft-success"
                    size="sm"
                    @click="openApproveConfirm(request)"
                    :disabled="leaveStore.loading"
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
                <span v-else class="text-slate-400">-</span>
              </div>
            </td>
          </tr>
          <tr v-if="filteredRequests.length === 0">
            <td colspan="7" class="px-5 py-10 text-center text-slate-500">
              No leave requests found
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
            <FormLabel class="text-xs text-slate-500">Leave Type</FormLabel>
            <CustomDropdown v-model="historyLeaveTypeFilter" :options="leaveTypeOptions" />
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
          <h3 class="font-medium">Leave Request History</h3>
          <span class="text-sm text-slate-500">{{ historyRequests.length }} records</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Request #</th>
                <th class="px-5 py-3 font-medium">Staff</th>
                <th class="px-5 py-3 font-medium">Type</th>
                <th class="px-5 py-3 font-medium">Dates</th>
                <th class="px-5 py-3 font-medium">Days</th>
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
                <td class="px-5 py-3">{{ request.leave_type?.name || "-" }}</td>
                <td class="px-5 py-3 text-sm">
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
                <td class="px-5 py-3 text-sm text-slate-500">{{ formatDate(request.created_at) }}</td>
              </tr>
              <tr v-if="historyRequests.length === 0">
                <td colspan="7" class="px-5 py-10 text-center text-slate-500">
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
          <h2 class="text-base font-medium">Leave Request Details</h2>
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
              <div class="text-sm text-slate-500">Leave Type</div>
              <div class="font-medium">{{ selectedRequest.leave_type?.name || "-" }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Start Date</div>
              <div>{{ formatDate(selectedRequest.start_date) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">End Date</div>
              <div>{{ formatDate(selectedRequest.end_date) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Total Days</div>
              <div class="font-bold text-primary text-lg">{{ selectedRequest.total_days }} days</div>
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
          <div v-if="selectedRequest.attachment_url">
            <div class="text-sm text-slate-500 mb-2">Attachment</div>
            <a :href="selectedRequest.attachment_url" target="_blank" class="text-primary hover:underline flex items-center gap-2">
              <Lucide icon="FileText" class="w-4 h-4" />
              View Attachment
            </a>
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
          <h2 class="text-base font-medium">Approve Leave Request</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Are you sure you want to approve leave request <strong>{{ selectedRequest?.request_number }}</strong> for 
            <strong>{{ selectedRequest ? getUserName(selectedRequest.user_id) : '' }}</strong>?
          </p>
          <div class="p-4 bg-blue-50 rounded-lg">
            <div class="grid grid-cols-2 gap-2 text-sm">
              <div class="text-slate-600">Leave Type:</div>
              <div class="font-medium">{{ selectedRequest?.leave_type?.name }}</div>
              <div class="text-slate-600">Duration:</div>
              <div class="font-bold text-primary">{{ selectedRequest?.total_days }} days</div>
              <div class="text-slate-600">Dates:</div>
              <div>{{ selectedRequest ? formatDate(selectedRequest.start_date) : '' }} - {{ selectedRequest ? formatDate(selectedRequest.end_date) : '' }}</div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showApproveConfirm = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="success" @click="handleApprove" :disabled="leaveStore.loading">
            <Lucide icon="Check" class="w-4 h-4 mr-2" />
            Yes, Approve
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Reject Confirmation Modal -->
    <Dialog :open="showRejectModal" @close="showRejectModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Reject Leave Request</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p class="mb-4">
            Rejecting leave request <strong>{{ selectedRequest?.request_number }}</strong> for 
            <strong>{{ selectedRequest ? getUserName(selectedRequest.user_id) : '' }}</strong>
          </p>
          <FormLabel>Rejection Reason</FormLabel>
          <FormTextarea v-model="rejectReason" rows="3" placeholder="Please provide a reason for rejection" />
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showRejectModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="danger" @click="handleReject" :disabled="leaveStore.loading">
            Reject Request
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
