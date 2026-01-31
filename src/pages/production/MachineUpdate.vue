<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useMachinesStore, type Machine, type MachineStatus } from "@/stores/machines";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const router = useRouter();
const machinesStore = useMachinesStore();
const authStore = useAuthStore();

const loading = ref(true);
const machine = ref<Machine | null>(null);
const error = ref("");
const success = ref("");
const actionLoading = ref(false);

const machineCode = computed(() => route.params.code as string);

import type { LucideProps } from "@/components/Base/Lucide/Lucide.vue";

const statusOptions: { value: MachineStatus; label: string; icon: LucideProps["icon"]; color: string; bg: string }[] = [
  { value: "running", label: "Running", icon: "Play", color: "text-green-600", bg: "bg-green-100" },
  { value: "idle", label: "Idle", icon: "Pause", color: "text-blue-600", bg: "bg-blue-100" },
  { value: "maintenance", label: "Maintenance", icon: "Wrench", color: "text-yellow-600", bg: "bg-yellow-100" },
  { value: "breakdown", label: "Breakdown", icon: "AlertTriangle", color: "text-red-600", bg: "bg-red-100" },
];

const currentStatusOption = computed(() => {
  return statusOptions.find(s => s.value === machine.value?.status) || statusOptions[1];
});

const isStartedToday = computed(() => {
  if (!machine.value?.daily_start_at) return false;
  const startDate = new Date(machine.value.daily_start_at).toDateString();
  const today = new Date().toDateString();
  return startDate === today;
});

const isClosedToday = computed(() => {
  if (!machine.value?.daily_close_at) return false;
  const closeDate = new Date(machine.value.daily_close_at).toDateString();
  const today = new Date().toDateString();
  return closeDate === today;
});

const isOTActive = computed(() => {
  return machine.value?.is_ot_mode || false;
});

const isOTStartedToday = computed(() => {
  if (!machine.value?.ot_start_at) return false;
  const otStartDate = new Date(machine.value.ot_start_at).toDateString();
  const today = new Date().toDateString();
  return otStartDate === today;
});

const isOTClosedToday = computed(() => {
  if (!machine.value?.ot_close_at) return false;
  const otCloseDate = new Date(machine.value.ot_close_at).toDateString();
  const today = new Date().toDateString();
  return otCloseDate === today;
});

onMounted(async () => {
  // Check if user is logged in
  if (!authStore.isAuthenticated) {
    // Store the intended destination and redirect to login
    router.push({ name: "login", query: { redirect: route.fullPath } });
    return;
  }

  await loadMachine();
});

const loadMachine = async () => {
  loading.value = true;
  error.value = "";
  
  const { data, error: fetchError } = await machinesStore.fetchMachineByCode(machineCode.value);
  
  if (fetchError) {
    error.value = fetchError;
  } else {
    machine.value = data;
  }
  
  loading.value = false;
};

const handleStartDay = async () => {
  if (!machine.value || !authStore.profile?.id) return;
  
  actionLoading.value = true;
  error.value = "";
  success.value = "";
  
  const { data, error: updateError } = await machinesStore.startMachineDay(
    machine.value.id,
    authStore.profile.id
  );
  
  if (updateError) {
    error.value = updateError;
    actionLoading.value = false;
  } else if (data) {
    machine.value = data;
    success.value = "Machine day started successfully!";
    actionLoading.value = false;
    setTimeout(() => success.value = "", 3000);
  } else {
    actionLoading.value = false;
  }
};

const handleCloseDay = async () => {
  if (!machine.value || !authStore.profile?.id) return;
  
  actionLoading.value = true;
  error.value = "";
  success.value = "";
  
  const { data, error: updateError } = await machinesStore.closeMachineDay(
    machine.value.id,
    authStore.profile.id
  );
  
  if (updateError) {
    error.value = updateError;
    actionLoading.value = false;
  } else if (data) {
    machine.value = data;
    success.value = "Machine day closed successfully!";
    actionLoading.value = false;
    setTimeout(() => success.value = "", 3000);
  } else {
    actionLoading.value = false;
  }
};

const handleUpdateStatus = async (status: MachineStatus) => {
  if (!machine.value || !authStore.profile?.id) return;
  
  actionLoading.value = true;
  error.value = "";
  success.value = "";
  
  const { data, error: updateError } = await machinesStore.updateMachineStatus(
    machine.value.id,
    status,
    authStore.profile.id
  );
  
  if (updateError) {
    error.value = updateError;
    actionLoading.value = false;
  } else if (data) {
    machine.value = data;
    success.value = `Status updated to ${status}!`;
    actionLoading.value = false;
    setTimeout(() => success.value = "", 3000);
  } else {
    actionLoading.value = false;
  }
};

const handleStartOT = async () => {
  if (!machine.value || !authStore.profile?.id) return;
  
  actionLoading.value = true;
  error.value = "";
  success.value = "";
  
  const { data, error: updateError } = await machinesStore.startOTMode(
    machine.value.id,
    authStore.profile.id
  );
  
  if (updateError) {
    error.value = updateError;
    actionLoading.value = false;
  } else if (data) {
    machine.value = data;
    success.value = "OT/Emergency mode started!";
    actionLoading.value = false;
    setTimeout(() => success.value = "", 3000);
  } else {
    actionLoading.value = false;
  }
};

const handleCloseOT = async () => {
  if (!machine.value || !authStore.profile?.id) return;
  
  actionLoading.value = true;
  error.value = "";
  success.value = "";
  
  const { data, error: updateError } = await machinesStore.closeOTMode(
    machine.value.id,
    authStore.profile.id
  );
  
  if (updateError) {
    error.value = updateError;
    actionLoading.value = false;
  } else if (data) {
    machine.value = data;
    success.value = "OT/Emergency mode closed!";
    actionLoading.value = false;
    setTimeout(() => success.value = "", 3000);
  } else {
    actionLoading.value = false;
  }
};

const formatTime = (dateStr: string | null) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleTimeString("en-MY", {
    hour: "2-digit",
    minute: "2-digit",
  });
};
</script>

<template>
  <div class="p-4">
    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-12 h-12 animate-spin text-primary" />
    </div>

    <!-- Error - Machine not found -->
    <div v-else-if="!machine" class="flex flex-col items-center justify-center py-20 text-center">
      <Lucide icon="AlertCircle" class="w-16 h-16 text-red-500 mb-4" />
      <h1 class="text-xl font-bold text-slate-800 mb-2">Machine Not Found</h1>
      <p class="text-slate-600 mb-4">{{ error || `No machine found with code: ${machineCode}` }}</p>
      <Button variant="primary" @click="router.push({ name: 'dashboard' })">
        Go to Dashboard
      </Button>
    </div>

    <!-- Machine Update Panel -->
    <div v-else class="max-w-md mx-auto">
      <!-- Header -->
      <div class="bg-white rounded-xl shadow-sm p-4 mb-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
            <Lucide icon="Cog" class="w-6 h-6 text-primary" />
          </div>
          <div class="flex-1">
            <h1 class="text-lg font-bold text-slate-800">{{ machine.machine_name }}</h1>
            <p class="text-sm text-slate-500">{{ machine.machine_code }} • {{ machine.machine_type }}</p>
          </div>
        </div>
        
        <!-- Current Status Badge -->
        <div class="mt-4 flex items-center justify-between">
          <span class="text-sm text-slate-600">Current Status:</span>
          <span 
            :class="[
              'px-3 py-1 rounded-full text-sm font-medium',
              currentStatusOption.bg,
              currentStatusOption.color
            ]"
          >
            {{ currentStatusOption.label }}
          </span>
        </div>

        <!-- Today's Times -->
        <div class="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-slate-500">Started:</span>
            <span class="ml-2 font-medium" :class="isStartedToday ? 'text-green-600' : 'text-slate-400'">
              {{ isStartedToday ? formatTime(machine.daily_start_at) : 'Not started' }}
            </span>
          </div>
          <div>
            <span class="text-slate-500">Closed:</span>
            <span class="ml-2 font-medium" :class="isClosedToday ? 'text-red-600' : 'text-slate-400'">
              {{ isClosedToday ? formatTime(machine.daily_close_at) : 'Not closed' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Alerts -->
      <Alert v-if="error" variant="soft-danger" class="mb-4">
        {{ error }}
      </Alert>
      <Alert v-if="success" variant="soft-success" class="mb-4">
        {{ success }}
      </Alert>

      <!-- User Info -->
      <div class="bg-white rounded-xl shadow-sm p-4 mb-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
            <span class="text-sm font-medium text-slate-600">
              {{ authStore.profile?.first_name?.charAt(0) }}{{ authStore.profile?.last_name?.charAt(0) }}
            </span>
          </div>
          <div>
            <div class="font-medium text-slate-800">
              {{ authStore.profile?.first_name }} {{ authStore.profile?.last_name }}
            </div>
            <div class="text-xs text-slate-500">Logged in</div>
          </div>
        </div>
      </div>

      <!-- OT/Emergency Mode Banner -->
      <div v-if="isOTActive" class="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl shadow-sm p-4 mb-4 text-white">
        <div class="flex items-center gap-3">
          <Lucide icon="Clock" class="w-6 h-6" />
          <div class="flex-1">
            <div class="font-bold">OT/Emergency Mode Active</div>
            <div class="text-sm opacity-90">
              Started: {{ isOTStartedToday ? formatTime(machine.ot_start_at) : 'Earlier' }}
            </div>
          </div>
          <Lucide icon="AlertTriangle" class="w-6 h-6 animate-pulse" />
        </div>
      </div>

      <!-- OT/Emergency Mode Toggle -->
      <div class="bg-white rounded-xl shadow-sm p-4 mb-4">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <Lucide icon="Clock" class="w-5 h-5 text-orange-600" />
            <span class="font-medium text-slate-800">OT/Emergency Mode</span>
          </div>
          <span v-if="isOTActive" class="px-2 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">
            Active
          </span>
        </div>
        
        <p class="text-sm text-slate-600 mb-3">
          Enable this for overtime or emergency work outside regular hours.
        </p>

        <div class="flex gap-2">
          <Button
            v-if="!isOTActive"
            variant="warning"
            class="flex-1"
            @click="handleStartOT"
            :disabled="actionLoading"
          >
            <Lucide icon="Clock" class="w-4 h-4 mr-2" />
            Start OT Mode
          </Button>
          <Button
            v-else
            variant="outline-secondary"
            class="flex-1"
            @click="handleCloseOT"
            :disabled="actionLoading || isOTClosedToday"
          >
            <Lucide icon="CheckCircle" class="w-4 h-4 mr-2" />
            {{ isOTClosedToday ? 'OT Already Closed' : 'Close OT Mode' }}
          </Button>
        </div>

        <!-- OT Times -->
        <div v-if="isOTStartedToday || isOTClosedToday" class="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-slate-500">OT Started:</span>
            <span class="ml-2 font-medium text-orange-600">
              {{ isOTStartedToday ? formatTime(machine.ot_start_at) : '-' }}
            </span>
          </div>
          <div>
            <span class="text-slate-500">OT Closed:</span>
            <span class="ml-2 font-medium" :class="isOTClosedToday ? 'text-green-600' : 'text-slate-400'">
              {{ isOTClosedToday ? formatTime(machine.ot_close_at) : 'Not closed' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Actions -->
      <div class="space-y-3">
        <!-- Start Day -->
        <Button
          variant="success"
          class="w-full h-14 text-lg"
          :disabled="actionLoading || isStartedToday"
          @click="handleStartDay"
        >
          <Lucide v-if="actionLoading" icon="Loader2" class="w-5 h-5 mr-2 animate-spin" />
          <Lucide v-else icon="Sunrise" class="w-5 h-5 mr-2" />
          {{ isStartedToday ? 'Day Already Started' : 'Start Day' }}
        </Button>

        <!-- Status Update Section -->
        <div class="bg-white rounded-xl shadow-sm p-4">
          <h3 class="text-sm font-medium text-slate-700 mb-3">Update Status</h3>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="status in statusOptions"
              :key="status.value"
              :disabled="actionLoading || !isStartedToday || isClosedToday"
              :class="[
                'p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-1',
                machine.status === status.value 
                  ? 'border-primary bg-primary/5' 
                  : 'border-slate-200 hover:border-primary/50',
                (!isStartedToday || isClosedToday) && 'opacity-50 cursor-not-allowed'
              ]"
              @click="handleUpdateStatus(status.value)"
            >
              <div :class="['w-10 h-10 rounded-full flex items-center justify-center', status.bg]">
                <Lucide :icon="status.icon" :class="['w-5 h-5', status.color]" />
              </div>
              <span class="text-sm font-medium text-slate-700">{{ status.label }}</span>
            </button>
          </div>
          <p v-if="!isStartedToday" class="text-xs text-amber-600 mt-2 text-center">
            Start the day first to update status
          </p>
          <p v-else-if="isClosedToday" class="text-xs text-slate-500 mt-2 text-center">
            Day is closed. Status updates disabled.
          </p>
        </div>

        <!-- Close Day -->
        <Button
          variant="danger"
          class="w-full h-14 text-lg"
          :disabled="actionLoading || !isStartedToday || isClosedToday"
          @click="handleCloseDay"
        >
          <Lucide v-if="actionLoading" icon="Loader2" class="w-5 h-5 mr-2 animate-spin" />
          <Lucide v-else icon="Sunset" class="w-5 h-5 mr-2" />
          {{ isClosedToday ? 'Day Already Closed' : 'Close Day' }}
        </Button>
      </div>

      <!-- Footer -->
      <div class="mt-6 text-center text-xs text-slate-400">
        Last updated: {{ machine.updated_at ? new Date(machine.updated_at).toLocaleString('en-MY') : '-' }}
      </div>
    </div>
  </div>
</template>
