<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useOvertimeStore, type OTRequest } from "@/stores/overtime";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const otStore = useOvertimeStore();
const authStore = useAuthStore();

const loading = ref(true);
const showApplyModal = ref(false);
const showSettingsModal = ref(false);
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  ot_date: new Date().toISOString().split("T")[0],
  start_time: "18:00",
  end_time: "20:00",
  total_hours: 2,
  reason: "",
  day_type: "weekday" as "weekday" | "weekend" | "holiday",
});

const settingsData = ref({
  hourly_rate: 10,
  weekday_multiplier: 1.5,
  weekend_multiplier: 2.0,
  holiday_multiplier: 2.0,
});

const dayTypeOptions = [
  { value: "weekday", label: "Weekday" },
  { value: "weekend", label: "Weekend" },
  { value: "holiday", label: "Public Holiday" },
];

const isAdmin = computed(() => authStore.isAdmin);

onMounted(async () => {
  try {
    await Promise.all([
      otStore.fetchSettings(),
      otStore.fetchMyRequests(),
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
    console.error("Error loading OT data:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    ot_date: new Date().toISOString().split("T")[0],
    start_time: "18:00",
    end_time: "20:00",
    total_hours: 2,
    reason: "",
    day_type: "weekday",
  };
  formError.value = "";
};

const openApplyModal = () => {
  resetForm();
  showApplyModal.value = true;
};

const calculateHours = () => {
  if (formData.value.start_time && formData.value.end_time) {
    const [startH, startM] = formData.value.start_time.split(":").map(Number);
    const [endH, endM] = formData.value.end_time.split(":").map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    const diffMinutes = endMinutes - startMinutes;
    formData.value.total_hours = Math.max(0, diffMinutes / 60);
  }
};

const estimatedAmount = computed(() => {
  if (!otStore.settings) return 0;
  return otStore.calculateOTAmount(formData.value.total_hours, formData.value.day_type);
});

const handleSubmit = async () => {
  if (!formData.value.ot_date) {
    formError.value = "Please select OT date";
    return;
  }
  if (formData.value.total_hours <= 0) {
    formError.value = "Total hours must be greater than 0";
    return;
  }

  formError.value = "";

  const { error } = await otStore.submitRequest({
    ot_date: formData.value.ot_date,
    start_time: formData.value.start_time,
    end_time: formData.value.end_time,
    total_hours: formData.value.total_hours,
    reason: formData.value.reason || undefined,
    day_type: formData.value.day_type,
  });

  if (error) {
    formError.value = error;
  } else {
    showApplyModal.value = false;
    formSuccess.value = "OT request submitted successfully";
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
    case "completed":
      return { bg: "bg-green-100", text: "text-green-700", label: "Completed" };
    case "paid":
      return { bg: "bg-emerald-100", text: "text-emerald-700", label: "Paid" };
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

// Calculate totals
const totalPending = computed(() => {
  return otStore.otRequests
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + Number(r.total_amount), 0);
});

const totalApproved = computed(() => {
  return otStore.otRequests
    .filter((r) => r.status === "approved" || r.status === "completed")
    .reduce((sum, r) => sum + Number(r.total_amount), 0);
});

const totalPaid = computed(() => {
  return otStore.otRequests
    .filter((r) => r.status === "paid")
    .reduce((sum, r) => sum + Number(r.total_amount), 0);
});
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My Overtime</h2>
      <div class="flex gap-2">
        <Button v-if="isAdmin" variant="outline-secondary" @click="showSettingsModal = true">
          <Lucide icon="Settings" class="w-4 h-4 mr-2" />
          OT Settings
        </Button>
        <Button variant="primary" @click="openApplyModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Apply OT
        </Button>
      </div>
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
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending</div>
            <div class="text-xl font-bold">{{ formatCurrency(totalPending) }}</div>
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
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- OT History -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-3 font-medium">Request #</th>
            <th class="px-5 py-3 font-medium">Date</th>
            <th class="px-5 py-3 font-medium">Time</th>
            <th class="px-5 py-3 font-medium">Hours</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Amount</th>
            <th class="px-5 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="request in otStore.otRequests"
            :key="request.id"
            class="border-b border-slate-100"
          >
            <td class="px-5 py-3 font-mono text-sm">{{ request.request_number }}</td>
            <td class="px-5 py-3">{{ formatDate(request.ot_date) }}</td>
            <td class="px-5 py-3">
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
          </tr>
          <tr v-if="otStore.otRequests.length === 0">
            <td colspan="7" class="px-5 py-10 text-center text-slate-500">
              No OT requests found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Apply OT Modal -->
    <Dialog :open="showApplyModal" @close="showApplyModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Apply for Overtime</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>OT Date</FormLabel>
            <FormInput v-model="formData.ot_date" type="date" />
          </div>
          <div class="col-span-6">
            <FormLabel>Start Time</FormLabel>
            <FormInput
              v-model="formData.start_time"
              type="time"
              @change="calculateHours"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>End Time</FormLabel>
            <FormInput
              v-model="formData.end_time"
              type="time"
              @change="calculateHours"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>Total Hours</FormLabel>
            <FormInput v-model.number="formData.total_hours" type="number" step="0.5" />
          </div>
          <div class="col-span-6">
            <FormLabel>Day Type</FormLabel>
            <CustomDropdown
              v-model="formData.day_type"
              :options="dayTypeOptions"
            />
          </div>
          <div class="col-span-12">
            <FormLabel>Reason (Optional)</FormLabel>
            <FormTextarea v-model="formData.reason" rows="2" />
          </div>
          <div class="col-span-12 p-3 bg-slate-50 rounded-lg">
            <div class="flex justify-between items-center">
              <span class="text-slate-600">Estimated Amount:</span>
              <span class="text-xl font-bold text-primary">{{ formatCurrency(estimatedAmount) }}</span>
            </div>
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
            :disabled="otStore.loading"
          >
            <Lucide v-if="otStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Submit
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- OT Settings Modal (Admin Only) -->
    <Dialog :open="showSettingsModal" @close="showSettingsModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">OT Settings</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Hourly Rate (RM)</FormLabel>
            <FormInput v-model.number="settingsData.hourly_rate" type="number" step="0.50" />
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
        </Dialog.Description>
        <Dialog.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            @click="showSettingsModal = false"
            class="w-20 mr-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            @click="handleSaveSettings"
            :disabled="otStore.loading"
          >
            Save Settings
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
