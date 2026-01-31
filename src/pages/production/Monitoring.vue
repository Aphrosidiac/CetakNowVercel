<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { useMachinesStore } from "@/stores/machines";
import { useProductionJobsStore } from "@/stores/productionJobs";
import { useStockItemsStore } from "@/stores/stockItems";
import Lucide from "@/components/Base/Lucide";
import Button from "@/components/Base/Button";

const router = useRouter();

const machinesStore = useMachinesStore();
const jobsStore = useProductionJobsStore();
const stockStore = useStockItemsStore();

const loading = ref(true);
let refreshInterval: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await refreshData();
  loading.value = false;

  // Auto-refresh every 30 seconds
  refreshInterval = setInterval(refreshData, 30000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});

const refreshData = async () => {
  await Promise.all([
    machinesStore.fetchMachines(),
    jobsStore.fetchJobs(),
    stockStore.fetchStockItems(),
  ]);
};

const getStatusColor = (status: string) => {
  switch (status) {
    case "running":
      return "bg-green-500";
    case "idle":
      return "bg-blue-500";
    case "maintenance":
      return "bg-yellow-500";
    case "breakdown":
      return "bg-red-500";
    default:
      return "bg-slate-500";
  }
};

const getPriorityIcon = (priority: string) => {
  switch (priority) {
    case "urgent":
      return "AlertOctagon";
    case "high":
      return "ArrowUp";
    case "low":
      return "ArrowDown";
    default:
      return "Minus";
  }
};

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case "urgent":
      return "text-red-600";
    case "high":
      return "text-orange-600";
    case "low":
      return "text-slate-400";
    default:
      return "text-blue-600";
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-medium">Production Monitoring</h2>
      <div class="flex items-center gap-4">
        <div class="flex items-center text-sm text-slate-500">
          <Lucide icon="RefreshCw" class="w-4 h-4 mr-2" />
          Auto-refreshes every 30 seconds
        </div>
        <Button variant="primary" @click="router.push({ name: 'monitoring-display' })">
          <Lucide icon="Monitor" class="w-4 h-4 mr-2" />
          Display Mode
        </Button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="box p-10 mt-5 text-center">
      <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
      <p class="mt-4 text-slate-500">Loading production data...</p>
    </div>

    <template v-else>
      <!-- Top Stats Row -->
      <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-5">
        <!-- Machine Stats -->
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold text-green-600">{{ machinesStore.machineStats.running }}</div>
              <div class="text-xs text-slate-500 mt-1">Machines Running</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <Lucide icon="Play" class="w-5 h-5 text-green-600" />
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold text-blue-600">{{ machinesStore.machineStats.idle }}</div>
              <div class="text-xs text-slate-500 mt-1">Machines Idle</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Lucide icon="Pause" class="w-5 h-5 text-blue-600" />
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold text-yellow-600">{{ machinesStore.machineStats.maintenance }}</div>
              <div class="text-xs text-slate-500 mt-1">Maintenance</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
              <Lucide icon="Wrench" class="w-5 h-5 text-yellow-600" />
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold text-red-600">{{ machinesStore.machineStats.breakdown }}</div>
              <div class="text-xs text-slate-500 mt-1">Breakdown</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <Lucide icon="AlertTriangle" class="w-5 h-5 text-red-600" />
            </div>
          </div>
        </div>
        <!-- Job Stats -->
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold">{{ jobsStore.inProgressJobs.length }}</div>
              <div class="text-xs text-slate-500 mt-1">Jobs In Progress</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Lucide icon="Activity" class="w-5 h-5 text-primary" />
            </div>
          </div>
        </div>
        <div class="box p-4">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-2xl font-bold">{{ jobsStore.inQueueJobs.length + jobsStore.pendingJobs.length }}</div>
              <div class="text-xs text-slate-500 mt-1">Jobs Pending</div>
            </div>
            <div class="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
              <Lucide icon="Clock" class="w-5 h-5 text-slate-600" />
            </div>
          </div>
        </div>
      </div>

      <!-- Alerts Section -->
      <div class="mt-5 space-y-3">
        <!-- Low Stock Alert -->
        <div v-if="stockStore.lowStockItems.length > 0" class="box p-3 border-l-4 border-yellow-500">
          <div class="flex items-center text-yellow-600 font-medium text-sm">
            <Lucide icon="Package" class="w-4 h-4 mr-2" />
            Low Stock Alert ({{ stockStore.lowStockItems.length }} items)
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
            <span v-for="item in stockStore.lowStockItems.slice(0, 5)" :key="item.id" class="flex items-center">
              <span
                :class="[
                  'w-2 h-2 rounded-full mr-1',
                  item.status === 'out_of_stock' ? 'bg-red-500' : 'bg-yellow-500',
                ]"
              ></span>
              {{ item.item_name }} ({{ item.quantity }} {{ item.unit }})
            </span>
            <span v-if="stockStore.lowStockItems.length > 5" class="text-slate-500 italic">
              +{{ stockStore.lowStockItems.length - 5 }} more...
            </span>
          </div>
        </div>

        <!-- Urgent Jobs Alert -->
        <div v-if="jobsStore.urgentJobs.length > 0" class="box p-3 border-l-4 border-red-500">
          <div class="flex items-center text-red-600 font-medium text-sm">
            <Lucide icon="AlertOctagon" class="w-4 h-4 mr-2" />
            Urgent Jobs ({{ jobsStore.urgentJobs.length }})
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
            <span v-for="job in jobsStore.urgentJobs.slice(0, 5)" :key="job.id" class="flex items-center">
              <span class="w-2 h-2 rounded-full bg-red-500 mr-1"></span>
              {{ job.job_name }}
              <span v-if="job.due_date" class="text-red-600 ml-1">
                (Due: {{ new Date(job.due_date).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) }})
              </span>
            </span>
            <span v-if="jobsStore.urgentJobs.length > 5" class="text-slate-500 italic">
              +{{ jobsStore.urgentJobs.length - 5 }} more...
            </span>
          </div>
        </div>

        <!-- Breakdown Alert -->
        <div v-if="machinesStore.breakdownMachines.length > 0" class="box p-3 border-l-4 border-red-500">
          <div class="flex items-center text-red-600 font-medium text-sm">
            <Lucide icon="AlertTriangle" class="w-4 h-4 mr-2" />
            Machine Breakdown Alert
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
            <span v-for="machine in machinesStore.breakdownMachines" :key="machine.id" class="flex items-center">
              <span class="w-2 h-2 rounded-full bg-red-500 mr-1"></span>
              {{ machine.machine_name }} ({{ machine.machine_code }})
            </span>
          </div>
        </div>
      </div>

      <!-- Main Content Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-5">
        <!-- Machine Status Grid -->
        <div class="lg:col-span-2">
          <div class="box p-5">
            <h3 class="font-medium mb-4 flex items-center">
              <Lucide icon="Monitor" class="w-5 h-5 mr-2" />
              Machine Status Overview
            </h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              <div
                v-for="machine in machinesStore.machines"
                :key="machine.id"
                class="p-3 rounded-lg border border-slate-200 dark:border-darkmode-400 hover:shadow-md transition-shadow"
              >
                <div class="flex items-center gap-2 mb-2">
                  <span
                    :class="[
                      'w-3 h-3 rounded-full animate-pulse',
                      getStatusColor(machine.status),
                    ]"
                  ></span>
                  <span class="text-xs text-slate-500 uppercase">{{ machine.status }}</span>
                </div>
                <div class="font-medium text-sm truncate">{{ machine.machine_name }}</div>
                <div class="text-xs text-slate-500">{{ machine.machine_code }}</div>
                <div v-if="machine.current_job" class="mt-2 p-2 bg-primary/10 rounded text-xs">
                  <div class="font-medium truncate">{{ machine.current_job.job_name }}</div>
                </div>
              </div>
            </div>

            <!-- Empty State -->
            <div v-if="machinesStore.machines.length === 0" class="text-center py-10 text-slate-500">
              No machines configured
            </div>
          </div>
        </div>

        <!-- Active Jobs Queue -->
        <div>
          <div class="box p-5 h-full">
            <h3 class="font-medium mb-4 flex items-center">
              <Lucide icon="ClipboardList" class="w-5 h-5 mr-2" />
              Active Jobs Queue
            </h3>
            <div class="space-y-3 max-h-[400px] overflow-y-auto">
              <div
                v-for="job in jobsStore.activeJobs.slice(0, 10)"
                :key="job.id"
                class="p-3 border border-slate-200 dark:border-darkmode-400 rounded-lg"
              >
                <div class="flex items-start justify-between">
                  <div>
                    <div class="font-medium text-sm">{{ job.job_name }}</div>
                    <div class="text-xs text-slate-500">{{ job.job_number }}</div>
                  </div>
                  <Lucide
                    :icon="getPriorityIcon(job.priority)"
                    :class="['w-4 h-4', getPriorityColor(job.priority)]"
                  />
                </div>
                <div class="flex items-center justify-between mt-2">
                  <span
                    :class="[
                      'px-2 py-0.5 rounded-full text-xs',
                      job.status === 'in_progress'
                        ? 'bg-yellow-100 text-yellow-600'
                        : 'bg-slate-100 text-slate-600',
                    ]"
                  >
                    {{ job.status.replace("_", " ") }}
                  </span>
                  <span v-if="job.machine" class="text-xs text-slate-500">
                    {{ job.machine.machine_code }}
                  </span>
                </div>
              </div>

              <!-- Empty State -->
              <div v-if="jobsStore.activeJobs.length === 0" class="text-center py-10 text-slate-500">
                No active jobs
              </div>
            </div>
          </div>
        </div>
      </div>

    </template>
  </div>
</template>
