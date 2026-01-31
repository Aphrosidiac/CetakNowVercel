<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import Lucide from "@/components/Base/Lucide/Lucide.vue";
import Button from "@/components/Base/Button";
import { FormInput, FormSelect } from "@/components/Base/Form";
import { Dialog } from "@/components/Base/Headless";
import { useAuthStore } from "@/stores/auth";
import { useAttendanceStore, type AttendanceRecord } from "@/stores/attendance";
import { useUsersStore } from "@/stores/users";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";

const authStore = useAuthStore();
const attendanceStore = useAttendanceStore();
const usersStore = useUsersStore();

const loading = ref(false);
const activeTab = ref<"records" | "settings">("records");

// Filters
const filters = ref({
  startDate: format(startOfMonth(new Date()), "yyyy-MM-dd"),
  endDate: format(endOfMonth(new Date()), "yyyy-MM-dd"),
  userId: "",
  status: "all", // all, late, on_time, suspicious
  search: "",
});

// Sorting
const sortBy = ref<"date" | "name" | "clock_in">("date");
const sortOrder = ref<"asc" | "desc">("desc");

// Detail modal
const showDetailModal = ref(false);
const selectedRecord = ref<AttendanceRecord | null>(null);
const detailLoading = ref(false);

// Flag modal
const showFlagModal = ref(false);
const flagReason = ref("");
const flagLoading = ref(false);

// Delete
const deleteLoading = ref(false);
const showDeleteModal = ref(false);

// Settings
const settingsForm = ref({
  clock_in_time: "09:00",
  clock_out_time: "18:00",
  grace_period_minutes: 0,
  require_selfie: true,
  allow_gallery_upload: true,
});
const settingsLoading = ref(false);
const settingsSuccess = ref(false);

onMounted(async () => {
  loading.value = true;
  await Promise.all([
    attendanceStore.fetchSettings(),
    attendanceStore.fetchAllRecords({
      startDate: filters.value.startDate,
      endDate: filters.value.endDate,
    }),
    usersStore.fetchUsers(),
  ]);

  // Populate settings form
  if (attendanceStore.settings) {
    settingsForm.value = {
      clock_in_time: attendanceStore.settings.clock_in_time?.slice(0, 5) || "09:00",
      clock_out_time: attendanceStore.settings.clock_out_time?.slice(0, 5) || "18:00",
      grace_period_minutes: attendanceStore.settings.grace_period_minutes || 0,
      require_selfie: attendanceStore.settings.require_selfie ?? true,
      allow_gallery_upload: attendanceStore.settings.allow_gallery_upload ?? true,
    };
  }

  loading.value = false;
});

// Apply filters
const applyFilters = async () => {
  loading.value = true;
  await attendanceStore.fetchAllRecords({
    startDate: filters.value.startDate,
    endDate: filters.value.endDate,
    userId: filters.value.userId || undefined,
    isLate: filters.value.status === "late" ? true : undefined,
    isSuspicious: filters.value.status === "suspicious" ? true : undefined,
  });
  loading.value = false;
};

// Watch filter changes
watch(
  () => [filters.value.startDate, filters.value.endDate, filters.value.userId, filters.value.status],
  () => {
    applyFilters();
  }
);

// Filtered and sorted records
const filteredRecords = computed(() => {
  let records = [...attendanceStore.records];

  // Search filter
  if (filters.value.search) {
    const search = filters.value.search.toLowerCase();
    records = records.filter(
      (r) =>
        r.user?.first_name?.toLowerCase().includes(search) ||
        r.user?.last_name?.toLowerCase().includes(search) ||
        r.user?.staff_code?.toLowerCase().includes(search) ||
        r.user?.email?.toLowerCase().includes(search)
    );
  }

  // Status filter (on_time needs client-side filtering)
  if (filters.value.status === "on_time") {
    records = records.filter((r) => !r.is_late);
  }

  // Sort
  records.sort((a, b) => {
    let comparison = 0;
    switch (sortBy.value) {
      case "date":
        comparison = new Date(a.attendance_date).getTime() - new Date(b.attendance_date).getTime();
        break;
      case "name":
        comparison = `${a.user?.first_name} ${a.user?.last_name}`.localeCompare(
          `${b.user?.first_name} ${b.user?.last_name}`
        );
        break;
      case "clock_in":
        comparison =
          new Date(a.clock_in_time || 0).getTime() - new Date(b.clock_in_time || 0).getTime();
        break;
    }
    return sortOrder.value === "asc" ? comparison : -comparison;
  });

  return records;
});

// Open detail modal
const openDetail = async (record: AttendanceRecord) => {
  detailLoading.value = true;
  showDetailModal.value = true;
  selectedRecord.value = record;

  // Fetch full record with relations
  const fullRecord = await attendanceStore.getRecordById(record.id);
  if (fullRecord) {
    selectedRecord.value = fullRecord;
  }
  detailLoading.value = false;
};

// Open flag modal
const openFlagModal = () => {
  flagReason.value = selectedRecord.value?.suspicious_reason || "";
  showFlagModal.value = true;
};

// Submit flag
const submitFlag = async () => {
  if (!selectedRecord.value || !authStore.user?.id) return;

  flagLoading.value = true;
  try {
    await attendanceStore.flagAsSuspicious(
      selectedRecord.value.id,
      authStore.user.id,
      flagReason.value
    );
    selectedRecord.value.is_suspicious = true;
    selectedRecord.value.suspicious_reason = flagReason.value;
    showFlagModal.value = false;
  } catch (err) {
    console.error("Error flagging attendance:", err);
  } finally {
    flagLoading.value = false;
  }
};

// Clear flag
const clearFlag = async () => {
  if (!selectedRecord.value) return;

  flagLoading.value = true;
  try {
    await attendanceStore.clearSuspiciousFlag(selectedRecord.value.id);
    selectedRecord.value.is_suspicious = false;
    selectedRecord.value.suspicious_reason = null;
  } catch (err) {
    console.error("Error clearing flag:", err);
  } finally {
    flagLoading.value = false;
  }
};

// Delete attendance record
const confirmDelete = () => {
  showDeleteModal.value = true;
};

const executeDelete = async () => {
  if (!selectedRecord.value) return;

  deleteLoading.value = true;
  try {
    await attendanceStore.deleteRecord(selectedRecord.value);
    showDeleteModal.value = false;
    showDetailModal.value = false;
    selectedRecord.value = null;
  } catch (err) {
    console.error("Error deleting attendance:", err);
  } finally {
    deleteLoading.value = false;
  }
};

// Save settings
const saveSettings = async () => {
  settingsLoading.value = true;
  settingsSuccess.value = false;

  try {
    await attendanceStore.updateSettings({
      clock_in_time: settingsForm.value.clock_in_time + ":00",
      clock_out_time: settingsForm.value.clock_out_time + ":00",
      grace_period_minutes: settingsForm.value.grace_period_minutes,
      require_selfie: settingsForm.value.require_selfie,
      allow_gallery_upload: settingsForm.value.allow_gallery_upload,
    });
    settingsSuccess.value = true;
    setTimeout(() => {
      settingsSuccess.value = false;
    }, 3000);
  } catch (err) {
    console.error("Error saving settings:", err);
  } finally {
    settingsLoading.value = false;
  }
};

// Quick date filters
const setDateRange = (range: "today" | "week" | "month" | "last_month") => {
  const today = new Date();
  switch (range) {
    case "today":
      filters.value.startDate = format(today, "yyyy-MM-dd");
      filters.value.endDate = format(today, "yyyy-MM-dd");
      break;
    case "week":
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay());
      filters.value.startDate = format(weekStart, "yyyy-MM-dd");
      filters.value.endDate = format(today, "yyyy-MM-dd");
      break;
    case "month":
      filters.value.startDate = format(startOfMonth(today), "yyyy-MM-dd");
      filters.value.endDate = format(endOfMonth(today), "yyyy-MM-dd");
      break;
    case "last_month":
      const lastMonth = subMonths(today, 1);
      filters.value.startDate = format(startOfMonth(lastMonth), "yyyy-MM-dd");
      filters.value.endDate = format(endOfMonth(lastMonth), "yyyy-MM-dd");
      break;
  }
};

// Format helpers
const formatTime = (dateString: string | null) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "hh:mm a");
};

const formatDate = (dateString: string) => {
  return format(new Date(dateString), "EEE, d MMM yyyy");
};

const formatDateTime = (dateString: string | null) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "d MMM yyyy, hh:mm a");
};

const formatWorkHours = (minutes: number | null) => {
  if (!minutes) return "-";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
};

// Format late minutes as hours and minutes
const formatLateTime = (minutes: number) => {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${mins}m`;
};
</script>

<template>
  <div class="p-5">
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-2xl font-bold">Attendance Management</h2>
        <p class="text-slate-500 mt-1">View and manage staff attendance records</p>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex gap-2 mb-6">
      <Button
        :variant="activeTab === 'records' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'records'"
      >
        <Lucide icon="ClipboardList" class="w-4 h-4 mr-2" />
        Attendance Records
      </Button>
      <Button
        :variant="activeTab === 'settings' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'settings'"
      >
        <Lucide icon="Settings" class="w-4 h-4 mr-2" />
        Settings
      </Button>
    </div>

    <!-- Records Tab -->
    <template v-if="activeTab === 'records'">
      <!-- Stats -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div class="box p-4">
          <div class="flex items-center gap-3">
            <div class="p-3 bg-blue-100 rounded-lg">
              <Lucide icon="Users" class="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ attendanceStore.stats.total }}</div>
              <div class="text-sm text-slate-500">Total Records</div>
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center gap-3">
            <div class="p-3 bg-green-100 rounded-lg">
              <Lucide icon="CheckCircle" class="w-6 h-6 text-green-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ attendanceStore.stats.onTime }}</div>
              <div class="text-sm text-slate-500">On Time</div>
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center gap-3">
            <div class="p-3 bg-red-100 rounded-lg">
              <Lucide icon="Clock" class="w-6 h-6 text-red-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ attendanceStore.stats.late }}</div>
              <div class="text-sm text-slate-500">Late ({{ attendanceStore.stats.latePercentage }}%)</div>
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center gap-3">
            <div class="p-3 bg-yellow-100 rounded-lg">
              <Lucide icon="AlertTriangle" class="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <div class="text-2xl font-bold">{{ attendanceStore.stats.suspicious }}</div>
              <div class="text-sm text-slate-500">Flagged</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Filters -->
      <div class="box p-4 mb-6">
        <div class="flex flex-wrap items-end gap-4">
          <!-- Quick Date Filters -->
          <div class="flex gap-2">
            <Button size="sm" variant="outline-secondary" @click="setDateRange('today')">Today</Button>
            <Button size="sm" variant="outline-secondary" @click="setDateRange('week')">This Week</Button>
            <Button size="sm" variant="outline-secondary" @click="setDateRange('month')">This Month</Button>
            <Button size="sm" variant="outline-secondary" @click="setDateRange('last_month')">Last Month</Button>
          </div>

          <div class="flex-1"></div>

          <!-- Date Range -->
          <div>
            <label class="text-xs text-slate-500 mb-1 block">From</label>
            <FormInput v-model="filters.startDate" type="date" class="w-40" />
          </div>
          <div>
            <label class="text-xs text-slate-500 mb-1 block">To</label>
            <FormInput v-model="filters.endDate" type="date" class="w-40" />
          </div>

          <!-- Staff Filter -->
          <div>
            <label class="text-xs text-slate-500 mb-1 block">Staff</label>
            <FormSelect v-model="filters.userId" class="w-48">
              <option value="">All Staff</option>
              <option v-for="user in usersStore.users" :key="user.id" :value="user.id">
                {{ user.first_name }} {{ user.last_name }}
              </option>
            </FormSelect>
          </div>

          <!-- Status Filter -->
          <div>
            <label class="text-xs text-slate-500 mb-1 block">Status</label>
            <FormSelect v-model="filters.status" class="w-36">
              <option value="all">All</option>
              <option value="on_time">On Time</option>
              <option value="late">Late</option>
              <option value="suspicious">Flagged</option>
            </FormSelect>
          </div>

          <!-- Search -->
          <div>
            <label class="text-xs text-slate-500 mb-1 block">Search</label>
            <div class="relative">
              <Lucide icon="Search" class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <FormInput
                v-model="filters.search"
                type="text"
                placeholder="Name, staff code..."
                class="pl-10 w-48"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Records Table -->
      <div class="box overflow-hidden">
        <div v-if="loading" class="p-8 text-center">
          <div class="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p class="mt-4 text-slate-500">Loading records...</p>
        </div>

        <div v-else-if="filteredRecords.length === 0" class="p-8 text-center text-slate-500">
          No attendance records found for the selected filters.
        </div>

        <table v-else class="w-full">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600 cursor-pointer" @click="sortBy = 'date'; sortOrder = sortOrder === 'asc' ? 'desc' : 'asc'">
                Date
                <Lucide v-if="sortBy === 'date'" :icon="sortOrder === 'asc' ? 'ChevronUp' : 'ChevronDown'" class="w-4 h-4 inline ml-1" />
              </th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600 cursor-pointer" @click="sortBy = 'name'; sortOrder = sortOrder === 'asc' ? 'desc' : 'asc'">
                Staff
                <Lucide v-if="sortBy === 'name'" :icon="sortOrder === 'asc' ? 'ChevronUp' : 'ChevronDown'" class="w-4 h-4 inline ml-1" />
              </th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600">Department</th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600 cursor-pointer" @click="sortBy = 'clock_in'; sortOrder = sortOrder === 'asc' ? 'desc' : 'asc'">
                Clock In
                <Lucide v-if="sortBy === 'clock_in'" :icon="sortOrder === 'asc' ? 'ChevronUp' : 'ChevronDown'" class="w-4 h-4 inline ml-1" />
              </th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600">Clock Out</th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600">Hours</th>
              <th class="px-4 py-3 text-left text-sm font-semibold text-slate-600">Status</th>
              <th class="px-4 py-3 text-center text-sm font-semibold text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="record in filteredRecords"
              :key="record.id"
              class="border-t hover:bg-slate-50 cursor-pointer"
              @click="openDetail(record)"
            >
              <td class="px-4 py-3 text-sm">{{ formatDate(record.attendance_date) }}</td>
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div class="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden">
                    <img
                      v-if="record.user?.avatar_url"
                      :src="record.user.avatar_url"
                      class="w-full h-full object-cover"
                    />
                    <Lucide v-else icon="User" class="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <div class="font-medium">{{ record.user?.first_name }} {{ record.user?.last_name }}</div>
                    <div class="text-xs text-slate-500">{{ record.user?.staff_code || record.user?.email }}</div>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-sm text-slate-600">
                {{ record.user?.department?.name || "-" }}
              </td>
              <td class="px-4 py-3 text-sm">
                <div class="flex items-center gap-2">
                  <Lucide v-if="record.clock_in_photo_url" icon="Camera" class="w-4 h-4 text-green-500" />
                  {{ formatTime(record.clock_in_time) }}
                </div>
              </td>
              <td class="px-4 py-3 text-sm">
                <div class="flex items-center gap-2">
                  <Lucide v-if="record.clock_out_photo_url" icon="Camera" class="w-4 h-4 text-green-500" />
                  {{ formatTime(record.clock_out_time) }}
                </div>
              </td>
              <td class="px-4 py-3 text-sm">{{ formatWorkHours(record.total_work_minutes) }}</td>
              <td class="px-4 py-3">
                <div class="flex flex-wrap gap-1">
                  <span
                    v-if="record.is_late"
                    class="px-2 py-0.5 text-xs font-medium bg-red-100 text-red-600 rounded-full"
                  >
                    Late {{ formatLateTime(record.late_minutes) }}
                  </span>
                  <span
                    v-else-if="record.clock_in_time"
                    class="px-2 py-0.5 text-xs font-medium bg-green-100 text-green-600 rounded-full"
                  >
                    On Time
                  </span>
                  <span
                    v-if="record.is_suspicious"
                    class="px-2 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-600 rounded-full"
                  >
                    Flagged
                  </span>
                </div>
              </td>
              <td class="px-4 py-3 text-center" @click.stop>
                <Button size="sm" variant="outline-secondary" @click="openDetail(record)">
                  <Lucide icon="Eye" class="w-4 h-4" />
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Settings Tab -->
    <template v-if="activeTab === 'settings'">
      <div class="box p-6 max-w-2xl">
        <h3 class="text-lg font-semibold mb-6">Attendance Settings</h3>

        <div
          v-if="settingsSuccess"
          class="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-green-600"
        >
          Settings saved successfully!
        </div>

        <div class="space-y-6">
          <!-- Clock In Time -->
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-2">
              Latest Clock In Time
            </label>
            <FormInput v-model="settingsForm.clock_in_time" type="time" class="w-48" />
            <p class="text-xs text-slate-500 mt-1">
              Staff clocking in after this time will be marked as late
            </p>
          </div>

          <!-- Clock Out Time -->
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-2">
              Standard Clock Out Time
            </label>
            <FormInput v-model="settingsForm.clock_out_time" type="time" class="w-48" />
            <p class="text-xs text-slate-500 mt-1">
              Standard end of work time for reference
            </p>
          </div>

          <!-- Grace Period -->
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-2">
              Grace Period (minutes)
            </label>
            <FormInput
              v-model.number="settingsForm.grace_period_minutes"
              type="number"
              min="0"
              max="60"
              class="w-32"
            />
            <p class="text-xs text-slate-500 mt-1">
              Minutes after clock-in time before marking as late (0 = no grace period)
            </p>
          </div>

          <!-- Require Selfie -->
          <div class="flex items-center gap-3">
            <input
              v-model="settingsForm.require_selfie"
              type="checkbox"
              id="require_selfie"
              class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <label for="require_selfie" class="text-sm font-medium text-slate-700">
              Require selfie for attendance
            </label>
          </div>

          <!-- Allow Gallery Upload -->
          <div class="flex items-center gap-3">
            <input
              v-model="settingsForm.allow_gallery_upload"
              type="checkbox"
              id="allow_gallery"
              class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary"
            />
            <label for="allow_gallery" class="text-sm font-medium text-slate-700">
              Allow photo upload from gallery
            </label>
          </div>

          <!-- Save Button -->
          <div class="pt-4">
            <Button variant="primary" :loading="settingsLoading" @click="saveSettings">
              <Lucide icon="Save" class="w-4 h-4 mr-2" />
              Save Settings
            </Button>
          </div>
        </div>
      </div>
    </template>

    <!-- Detail Modal -->
    <Dialog :open="showDetailModal" @close="showDetailModal = false" size="xl">
      <Dialog.Panel class="p-6 max-h-[90vh] overflow-y-auto">
        <Dialog.Title class="flex items-center justify-between mb-6">
          <span>Attendance Details</span>
          <button @click="showDetailModal = false" class="text-slate-400 hover:text-slate-600">
            <Lucide icon="X" class="w-5 h-5" />
          </button>
        </Dialog.Title>

        <div v-if="detailLoading" class="py-8 text-center">
          <div class="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>

        <template v-else-if="selectedRecord">
          <!-- Staff Info -->
          <div class="flex items-center gap-4 mb-6 pb-6 border-b">
            <div class="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden">
              <img
                v-if="selectedRecord.user?.avatar_url"
                :src="selectedRecord.user.avatar_url"
                class="w-full h-full object-cover"
              />
              <Lucide v-else icon="User" class="w-8 h-8 text-slate-500" />
            </div>
            <div>
              <div class="text-xl font-semibold">
                {{ selectedRecord.user?.first_name }} {{ selectedRecord.user?.last_name }}
              </div>
              <div class="text-sm text-slate-500">
                {{ selectedRecord.user?.staff_code || selectedRecord.user?.email }}
              </div>
              <div class="text-sm text-slate-500">
                {{ selectedRecord.user?.department?.name }} • {{ selectedRecord.user?.position?.name }}
              </div>
            </div>
          </div>

          <!-- Date & Status -->
          <div class="mb-6">
            <div class="text-lg font-medium mb-2">{{ formatDate(selectedRecord.attendance_date) }}</div>
            <div class="flex gap-2">
              <span
                v-if="selectedRecord.is_late"
                class="px-3 py-1 text-sm font-medium bg-red-100 text-red-600 rounded-full"
              >
                Late by {{ formatLateTime(selectedRecord.late_minutes) }}
              </span>
              <span
                v-else
                class="px-3 py-1 text-sm font-medium bg-green-100 text-green-600 rounded-full"
              >
                On Time
              </span>
              <span
                v-if="selectedRecord.is_suspicious"
                class="px-3 py-1 text-sm font-medium bg-yellow-100 text-yellow-600 rounded-full"
              >
                Flagged as Suspicious
              </span>
            </div>
          </div>

          <!-- Clock In/Out Photos -->
          <div class="grid grid-cols-2 gap-6 mb-6">
            <!-- Clock In -->
            <div>
              <div class="text-sm font-medium text-slate-500 mb-2">Clock In</div>
              <div class="border-2 border-slate-200 rounded-lg p-2 mb-2 bg-slate-50">
                <img
                  v-if="selectedRecord.clock_in_photo_url"
                  :src="selectedRecord.clock_in_photo_url"
                  class="w-full h-auto max-h-72 object-contain rounded"
                  alt="Clock in photo"
                />
                <div v-else class="h-48 flex items-center justify-center text-slate-400">
                  <Lucide icon="ImageOff" class="w-12 h-12" />
                </div>
              </div>
              <div class="text-lg font-semibold">{{ formatTime(selectedRecord.clock_in_time) }}</div>
            </div>

            <!-- Clock Out -->
            <div>
              <div class="text-sm font-medium text-slate-500 mb-2">Clock Out</div>
              <div class="border-2 border-slate-200 rounded-lg p-2 mb-2 bg-slate-50">
                <img
                  v-if="selectedRecord.clock_out_photo_url"
                  :src="selectedRecord.clock_out_photo_url"
                  class="w-full h-auto max-h-72 object-contain rounded"
                  alt="Clock out photo"
                />
                <div v-else class="h-48 flex items-center justify-center text-slate-400">
                  <Lucide icon="ImageOff" class="w-12 h-12" />
                </div>
              </div>
              <div class="text-lg font-semibold">{{ formatTime(selectedRecord.clock_out_time) }}</div>
            </div>
          </div>

          <!-- Work Hours -->
          <div class="mb-6 p-4 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-500">Total Work Hours</div>
            <div class="text-2xl font-bold">{{ formatWorkHours(selectedRecord.total_work_minutes) }}</div>
          </div>

          <!-- Suspicious Flag Info -->
          <div v-if="selectedRecord.is_suspicious" class="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div class="flex items-center gap-2 text-yellow-700 font-medium mb-2">
              <Lucide icon="AlertTriangle" class="w-5 h-5" />
              Flagged as Suspicious
            </div>
            <div class="text-sm text-yellow-600">
              <strong>Reason:</strong> {{ selectedRecord.suspicious_reason || "No reason provided" }}
            </div>
            <div v-if="selectedRecord.flagged_by_user" class="text-xs text-yellow-500 mt-1">
              Flagged by {{ selectedRecord.flagged_by_user.first_name }} {{ selectedRecord.flagged_by_user.last_name }}
              on {{ formatDateTime(selectedRecord.flagged_at) }}
            </div>
          </div>

          <!-- Actions -->
          <div class="flex gap-3 pt-4 border-t">
            <Button
              v-if="!selectedRecord.is_suspicious"
              variant="warning"
              @click="openFlagModal"
            >
              <Lucide icon="Flag" class="w-4 h-4 mr-2" />
              Flag as Suspicious
            </Button>
            <Button
              v-else
              variant="outline-success"
              :loading="flagLoading"
              @click="clearFlag"
            >
              <Lucide icon="CheckCircle" class="w-4 h-4 mr-2" />
              Clear Flag
            </Button>
            <Button
              variant="danger"
              :loading="deleteLoading"
              @click="confirmDelete"
            >
              <Lucide icon="Trash2" class="w-4 h-4 mr-2" />
              Delete
            </Button>
            <Button variant="outline-secondary" @click="showDetailModal = false">
              Close
            </Button>
          </div>
        </template>
      </Dialog.Panel>
    </Dialog>

    <!-- Flag Modal -->
    <Dialog :open="showFlagModal" @close="showFlagModal = false">
      <Dialog.Panel class="p-6">
        <Dialog.Title>Flag as Suspicious</Dialog.Title>
        <Dialog.Description>
          Please provide a reason for flagging this attendance record.
        </Dialog.Description>

        <div class="mt-4">
          <label class="block text-sm font-medium text-slate-700 mb-2">Reason</label>
          <textarea
            v-model="flagReason"
            rows="3"
            class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
            placeholder="e.g., Photo appears to be taken from a different location..."
          ></textarea>
        </div>

        <div class="flex gap-3 mt-6">
          <Button variant="warning" :loading="flagLoading" @click="submitFlag">
            <Lucide icon="Flag" class="w-4 h-4 mr-2" />
            Flag Attendance
          </Button>
          <Button variant="outline-secondary" @click="showFlagModal = false">
            Cancel
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Confirmation Modal -->
    <Dialog :open="showDeleteModal" @close="showDeleteModal = false">
      <Dialog.Panel class="p-6">
        <Dialog.Title class="flex items-center gap-3 text-red-600">
          <div class="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="AlertTriangle" class="w-5 h-5" />
          </div>
          Delete Attendance Record
        </Dialog.Title>
        <Dialog.Description class="mt-4 text-slate-600">
          Are you sure you want to delete this attendance record? This will also delete the associated photos. This action cannot be undone.
        </Dialog.Description>

        <div class="flex gap-3 mt-6">
          <Button variant="danger" :loading="deleteLoading" @click="executeDelete">
            <Lucide icon="Trash2" class="w-4 h-4 mr-2" />
            Delete
          </Button>
          <Button variant="outline-secondary" @click="showDeleteModal = false">
            Cancel
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
