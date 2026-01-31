<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useMachinesStore } from "@/stores/machines";
import { useProductionJobsStore } from "@/stores/productionJobs";
import { useStockItemsStore } from "@/stores/stockItems";

const router = useRouter();
const machinesStore = useMachinesStore();
const jobsStore = useProductionJobsStore();
const stockStore = useStockItemsStore();

const loading = ref(true);
const currentTime = ref(new Date());
let refreshInterval: ReturnType<typeof setInterval> | null = null;
let clockInterval: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await refreshData();
  loading.value = false;

  // Auto-refresh data every 5 seconds
  refreshInterval = setInterval(refreshData, 5000);
  
  // Update clock every second
  clockInterval = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);

  // Enter fullscreen on mount
  try {
    await document.documentElement.requestFullscreen();
  } catch (e) {
    // Fullscreen not supported or denied
  }
});

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval);
  if (clockInterval) clearInterval(clockInterval);
  
  // Exit fullscreen
  if (document.fullscreenElement) {
    document.exitFullscreen();
  }
});

const refreshData = async () => {
  await Promise.all([
    machinesStore.fetchMachines(),
    jobsStore.fetchJobs(),
    stockStore.fetchStockItems(),
  ]);
};

const exitDisplayMode = () => {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  }
  router.push({ name: "monitoring" });
};

const formattedTime = computed(() => {
  const hours = currentTime.value.getHours().toString().padStart(2, '0');
  const minutes = currentTime.value.getMinutes().toString().padStart(2, '0');
  const seconds = currentTime.value.getSeconds().toString().padStart(2, '0');
  return { hours, minutes, seconds };
});

const formattedDate = computed(() => {
  return currentTime.value.toLocaleDateString("en-MY", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).toUpperCase();
});

// System health status based on alerts
const systemStatus = computed(() => {
  if (machinesStore.breakdownMachines.length > 0) return 'critical';
  if (stockStore.lowStockItems.some(i => i.status === 'out_of_stock') || jobsStore.urgentJobs.length > 0) return 'warning';
  if (stockStore.lowStockItems.length > 0 || machinesStore.machineStats.maintenance > 0) return 'caution';
  return 'operational';
});

const systemStatusConfig = computed(() => {
  switch (systemStatus.value) {
    case 'critical': return { label: 'CRITICAL', color: 'text-red-500', bg: 'bg-red-500/20', border: 'border-red-500', glow: 'shadow-red-500/30' };
    case 'warning': return { label: 'WARNING', color: 'text-amber-500', bg: 'bg-amber-500/20', border: 'border-amber-500', glow: 'shadow-amber-500/30' };
    case 'caution': return { label: 'CAUTION', color: 'text-yellow-500', bg: 'bg-yellow-500/20', border: 'border-yellow-500', glow: 'shadow-yellow-500/30' };
    default: return { label: 'ALL SYSTEMS OK', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500', glow: 'shadow-emerald-500/30' };
  }
});

// Total machines and utilization
const totalMachines = computed(() => machinesStore.machines.length);
const utilizationPercent = computed(() => {
  if (totalMachines.value === 0) return 0;
  return Math.round((machinesStore.machineStats.running / totalMachines.value) * 100);
});

// Alert counts
const criticalAlertCount = computed(() => machinesStore.breakdownMachines.length);
const warningAlertCount = computed(() => stockStore.lowStockItems.length + jobsStore.urgentJobs.length);

const hasAlerts = computed(() => {
  return stockStore.lowStockItems.length > 0 || 
         jobsStore.urgentJobs.length > 0 || 
         machinesStore.breakdownMachines.length > 0;
});
</script>

<template>
  <div class="wallboard">
    <!-- Loading State -->
    <div v-if="loading" class="flex items-center justify-center h-screen">
      <div class="text-center">
        <div class="loading-spinner"></div>
        <p class="mt-8 text-3xl text-slate-500 font-light tracking-wider">INITIALIZING SYSTEMS...</p>
      </div>
    </div>

    <template v-else>
      <!-- Top Bar: Status | Logo | Clock -->
      <div class="top-bar">
        <!-- Left: System Status + Date -->
        <div class="top-left">
          <div :class="['status-badge', systemStatusConfig.bg, systemStatusConfig.border]">
            <span :class="['status-dot', systemStatus === 'operational' ? 'bg-emerald-400' : systemStatus === 'critical' ? 'bg-red-500 animate-pulse' : 'bg-amber-500']"></span>
            <span :class="['status-text', systemStatusConfig.color]">{{ systemStatusConfig.label }}</span>
          </div>
          <div class="date-display">{{ formattedDate }}</div>
        </div>

        <!-- Center: Logo -->
        <div class="top-center">
          <img src="@/assets/images/logo.svg" alt="CetakNow" class="logo" />
        </div>

        <!-- Right: Clock + Exit -->
        <div class="top-right">
          <div class="clock-container">
            <span class="clock-digit">{{ formattedTime.hours }}</span>
            <span class="clock-separator">:</span>
            <span class="clock-digit">{{ formattedTime.minutes }}</span>
            <span class="clock-separator clock-blink">:</span>
            <span class="clock-digit clock-seconds">{{ formattedTime.seconds }}</span>
          </div>
          <button @click="exitDisplayMode" class="exit-btn">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- Main Grid Layout -->
      <div class="main-grid">
        
        <!-- LEFT ZONE: Machine Overview -->
        <div class="zone zone-machines">
          <div class="zone-header">
            <svg class="zone-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span>MACHINES</span>
          </div>

          <!-- Machine Status Grid -->
          <div class="machine-metrics">
            <!-- Running -->
            <div class="metric-card metric-ok">
              <div class="metric-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div class="metric-value">{{ machinesStore.machineStats.running }}</div>
              <div class="metric-label">RUNNING</div>
            </div>

            <!-- Idle -->
            <div class="metric-card metric-idle">
              <div class="metric-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div class="metric-value">{{ machinesStore.machineStats.idle }}</div>
              <div class="metric-label">IDLE</div>
            </div>

            <!-- Maintenance -->
            <div class="metric-card metric-warning">
              <div class="metric-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div class="metric-value">{{ machinesStore.machineStats.maintenance }}</div>
              <div class="metric-label">MAINTENANCE</div>
            </div>

            <!-- Breakdown -->
            <div :class="['metric-card metric-critical', machinesStore.machineStats.breakdown > 0 ? 'alert-active' : '']">
              <div class="metric-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div class="metric-value">{{ machinesStore.machineStats.breakdown }}</div>
              <div class="metric-label">DOWN</div>
            </div>
          </div>

          <!-- Utilization Bar -->
          <div class="utilization-section">
            <div class="utilization-header">
              <span>UTILIZATION</span>
              <span class="utilization-percent">{{ utilizationPercent }}%</span>
            </div>
            <div class="utilization-bar">
              <div 
                class="utilization-fill" 
                :style="{ width: utilizationPercent + '%' }"
                :class="utilizationPercent >= 80 ? 'bg-emerald-500' : utilizationPercent >= 50 ? 'bg-cyan-500' : 'bg-amber-500'"
              ></div>
            </div>
          </div>

          <!-- Machine List -->
          <div class="machine-list">
            <div
              v-for="machine in machinesStore.machines"
              :key="machine.id"
              :class="['machine-item', 'machine-' + machine.status]"
            >
              <div class="machine-status-indicator"></div>
              <div class="machine-info">
                <div class="machine-name">{{ machine.machine_code }}</div>
                <div class="machine-type">{{ machine.machine_name }}</div>
              </div>
              <div class="machine-status-label">{{ machine.status.toUpperCase() }}</div>
            </div>
          </div>
        </div>

        <!-- CENTER ZONE: Production Stats + Alerts -->
        <div class="zone zone-center">
          <!-- Production KPIs -->
          <div class="kpi-row">
            <div class="kpi-card kpi-active">
              <div class="kpi-value">{{ jobsStore.inProgressJobs.length }}</div>
              <div class="kpi-label">IN PROGRESS</div>
              <div class="kpi-bar kpi-bar-active"></div>
            </div>
            <div class="kpi-card kpi-queue">
              <div class="kpi-value">{{ jobsStore.inQueueJobs.length }}</div>
              <div class="kpi-label">IN QUEUE</div>
              <div class="kpi-bar kpi-bar-queue"></div>
            </div>
            <div class="kpi-card kpi-pending">
              <div class="kpi-value">{{ jobsStore.pendingJobs.length }}</div>
              <div class="kpi-label">PENDING</div>
              <div class="kpi-bar kpi-bar-pending"></div>
            </div>
          </div>

          <!-- Alerts Panel -->
          <div class="alerts-panel" v-if="hasAlerts">
            <div class="alerts-header">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span>ACTIVE ALERTS</span>
              <span class="alert-count">{{ criticalAlertCount + warningAlertCount }}</span>
            </div>

            <!-- Critical: Breakdowns -->
            <div v-if="machinesStore.breakdownMachines.length > 0" class="alert-item alert-critical">
              <div class="alert-indicator"></div>
              <div class="alert-content">
                <div class="alert-title">MACHINE BREAKDOWN</div>
                <div class="alert-details">
                  <span v-for="(machine, idx) in machinesStore.breakdownMachines.slice(0, 3)" :key="machine.id">
                    {{ machine.machine_code }}<span v-if="idx < Math.min(machinesStore.breakdownMachines.length, 3) - 1">, </span>
                  </span>
                  <span v-if="machinesStore.breakdownMachines.length > 3"> +{{ machinesStore.breakdownMachines.length - 3 }}</span>
                </div>
              </div>
            </div>

            <!-- Warning: Urgent Jobs -->
            <div v-if="jobsStore.urgentJobs.length > 0" class="alert-item alert-warning">
              <div class="alert-indicator"></div>
              <div class="alert-content">
                <div class="alert-title">URGENT JOBS ({{ jobsStore.urgentJobs.length }})</div>
                <div class="alert-details">
                  <span v-for="(job, idx) in jobsStore.urgentJobs.slice(0, 3)" :key="job.id">
                    {{ job.job_name }}<span v-if="idx < Math.min(jobsStore.urgentJobs.length, 3) - 1">, </span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Caution: Low Stock -->
            <div v-if="stockStore.lowStockItems.length > 0" class="alert-item alert-caution">
              <div class="alert-indicator"></div>
              <div class="alert-content">
                <div class="alert-title">LOW STOCK ({{ stockStore.lowStockItems.length }})</div>
                <div class="alert-details">
                  <span v-for="(item, idx) in stockStore.lowStockItems.slice(0, 3)" :key="item.id">
                    {{ item.item_name }}<span v-if="idx < Math.min(stockStore.lowStockItems.length, 3) - 1">, </span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- All Clear State -->
          <div v-else class="all-clear">
            <svg class="all-clear-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div class="all-clear-text">NO ACTIVE ALERTS</div>
          </div>
        </div>

        <!-- RIGHT ZONE: Job Queue -->
        <div class="zone zone-jobs">
          <div class="zone-header">
            <svg class="zone-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span>JOB QUEUE</span>
            <span class="job-count">{{ jobsStore.activeJobs.length }}</span>
          </div>

          <div class="job-list">
            <div
              v-for="job in jobsStore.activeJobs.slice(0, 8)"
              :key="job.id"
              :class="['job-item', 'job-' + job.status, job.priority === 'urgent' ? 'job-urgent' : '']"
            >
              <div class="job-priority" v-if="job.priority === 'urgent' || job.priority === 'high'">
                <svg v-if="job.priority === 'urgent'" class="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L2 22h20L12 2zm0 4l7.53 14H4.47L12 6z"/>
                  <path d="M11 10h2v5h-2zm0 6h2v2h-2z"/>
                </svg>
                <svg v-else class="w-5 h-5 text-amber-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              </div>
              <div class="job-info">
                <div class="job-name">{{ job.job_name }}</div>
                <div class="job-meta">
                  <span class="job-number">{{ job.job_number }}</span>
                  <span v-if="job.machine" class="job-machine">{{ job.machine.machine_code }}</span>
                </div>
              </div>
              <div :class="['job-status-badge', 'badge-' + job.status]">
                {{ job.status === 'in_progress' ? 'ACTIVE' : job.status === 'in_queue' ? 'QUEUE' : 'WAIT' }}
              </div>
            </div>

            <!-- Empty State -->
            <div v-if="jobsStore.activeJobs.length === 0" class="empty-jobs">
              <svg class="w-16 h-16 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span>NO ACTIVE JOBS</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Bar -->
      <div class="bottom-bar">
        <div class="refresh-indicator">
          <div class="pulse-dot"></div>
          <span>LIVE</span>
        </div>
        <div class="brand">CETAKNOW PRODUCTION</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* ========================================
   NOC WALLBOARD - COMMAND CENTER THEME
   ======================================== */

/* Base Wallboard */
.wallboard {
  min-height: 100vh;
  background: linear-gradient(135deg, #0a0f1a 0%, #111827 50%, #0d1321 100%);
  color: #e2e8f0;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
}

/* Loading Spinner */
.loading-spinner {
  width: 80px;
  height: 80px;
  border: 3px solid rgba(59, 130, 246, 0.2);
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ========================================
   TOP BAR
   ======================================== */
.top-bar {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  margin-bottom: 1.5rem;
}

.top-left {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.top-center {
  display: flex;
  justify-content: center;
}

.logo {
  height: 3rem;
  filter: drop-shadow(0 0 20px rgba(59, 130, 246, 0.3));
}

.top-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
}

.status-badge {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.5rem;
  border-radius: 9999px;
  border: 2px solid;
  box-shadow: 0 0 30px rgba(0, 0, 0, 0.3);
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  box-shadow: 0 0 10px currentColor;
}

.status-text {
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.date-display {
  font-size: 1.125rem;
  color: #64748b;
  letter-spacing: 0.15em;
  font-weight: 500;
}

/* Clock */
.clock-container {
  display: flex;
  align-items: baseline;
  gap: 0.25rem;
}

.clock-digit {
  font-size: 4rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #f1f5f9;
  text-shadow: 0 0 40px rgba(59, 130, 246, 0.4);
  letter-spacing: -0.02em;
}

.clock-seconds {
  font-size: 2.5rem;
  color: #64748b;
}

.clock-separator {
  font-size: 3.5rem;
  color: #3b82f6;
  font-weight: 300;
}

.clock-blink {
  animation: blink 1s step-end infinite;
}

@keyframes blink {
  50% { opacity: 0.3; }
}

.exit-btn {
  padding: 0.75rem;
  border-radius: 0.5rem;
  color: #475569;
  transition: all 0.2s;
  opacity: 0.5;
}

.exit-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  opacity: 1;
}

/* ========================================
   MAIN GRID
   ======================================== */
.main-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1.2fr 1fr;
  gap: 1.5rem;
  min-height: 0;
}

/* Zone Base */
.zone {
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.5) 0%, rgba(15, 23, 42, 0.8) 100%);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 1rem;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.zone-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 1rem;
  font-weight: 600;
  color: #94a3b8;
  letter-spacing: 0.15em;
  margin-bottom: 1.25rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.zone-icon {
  width: 1.5rem;
  height: 1.5rem;
  color: #3b82f6;
}

/* ========================================
   MACHINE METRICS
   ======================================== */
.machine-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.metric-card {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 0.75rem;
  padding: 1rem;
  text-align: center;
  border: 1px solid transparent;
  transition: all 0.3s;
}

.metric-icon {
  width: 2rem;
  height: 2rem;
  margin: 0 auto 0.5rem;
  opacity: 0.7;
}

.metric-icon svg {
  width: 100%;
  height: 100%;
}

.metric-value {
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1;
  margin-bottom: 0.25rem;
}

.metric-label {
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  opacity: 0.7;
  white-space: nowrap;
}

/* Metric Colors */
.metric-ok {
  border-color: rgba(16, 185, 129, 0.3);
  background: linear-gradient(180deg, rgba(16, 185, 129, 0.15) 0%, rgba(16, 185, 129, 0.05) 100%);
}
.metric-ok .metric-value { color: #34d399; }
.metric-ok .metric-icon { color: #34d399; }

.metric-idle {
  border-color: rgba(59, 130, 246, 0.3);
  background: linear-gradient(180deg, rgba(59, 130, 246, 0.15) 0%, rgba(59, 130, 246, 0.05) 100%);
}
.metric-idle .metric-value { color: #60a5fa; }
.metric-idle .metric-icon { color: #60a5fa; }

.metric-warning {
  border-color: rgba(245, 158, 11, 0.3);
  background: linear-gradient(180deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%);
}
.metric-warning .metric-value { color: #fbbf24; }
.metric-warning .metric-icon { color: #fbbf24; }

.metric-critical {
  border-color: rgba(239, 68, 68, 0.3);
  background: linear-gradient(180deg, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.05) 100%);
}
.metric-critical .metric-value { color: #f87171; }
.metric-critical .metric-icon { color: #f87171; }

.metric-critical.alert-active {
  animation: critical-pulse 1.5s ease-in-out infinite;
  box-shadow: 0 0 30px rgba(239, 68, 68, 0.3);
}

@keyframes critical-pulse {
  0%, 100% { border-color: rgba(239, 68, 68, 0.3); }
  50% { border-color: rgba(239, 68, 68, 0.8); }
}

/* ========================================
   UTILIZATION BAR
   ======================================== */
.utilization-section {
  margin-bottom: 1.25rem;
}

.utilization-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
  font-size: 0.75rem;
  color: #64748b;
  letter-spacing: 0.1em;
}

.utilization-percent {
  font-size: 1.5rem;
  font-weight: 700;
  color: #f1f5f9;
}

.utilization-bar {
  height: 8px;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 4px;
  overflow: hidden;
}

.utilization-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.5s ease-out;
  box-shadow: 0 0 10px currentColor;
}

/* ========================================
   MACHINE LIST
   ======================================== */
.machine-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.machine-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 0.5rem;
  border-left: 4px solid;
}

.machine-status-indicator {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.machine-info {
  flex: 1;
  min-width: 0;
}

.machine-name {
  font-size: 1.125rem;
  font-weight: 700;
  color: #f1f5f9;
}

.machine-type {
  font-size: 0.75rem;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.machine-status-label {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
}

/* Machine Status Colors */
.machine-running {
  border-color: #10b981;
}
.machine-running .machine-status-indicator { background: #10b981; box-shadow: 0 0 8px #10b981; }
.machine-running .machine-status-label { background: rgba(16, 185, 129, 0.2); color: #34d399; }

.machine-idle {
  border-color: #3b82f6;
}
.machine-idle .machine-status-indicator { background: #3b82f6; }
.machine-idle .machine-status-label { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }

.machine-maintenance {
  border-color: #f59e0b;
}
.machine-maintenance .machine-status-indicator { background: #f59e0b; }
.machine-maintenance .machine-status-label { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }

.machine-breakdown {
  border-color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}
.machine-breakdown .machine-status-indicator { background: #ef4444; animation: pulse-red 1s infinite; }
.machine-breakdown .machine-status-label { background: rgba(239, 68, 68, 0.2); color: #f87171; }

@keyframes pulse-red {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
  50% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
}

/* ========================================
   KPI CARDS (CENTER)
   ======================================== */
.kpi-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.kpi-card {
  background: rgba(0, 0, 0, 0.3);
  border-radius: 1rem;
  padding: 1.5rem;
  text-align: center;
  position: relative;
  overflow: hidden;
}

.kpi-value {
  font-size: 5rem;
  font-weight: 800;
  line-height: 1;
  margin-bottom: 0.5rem;
}

.kpi-label {
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  color: #94a3b8;
}

.kpi-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 4px;
}

.kpi-active .kpi-value { color: #fbbf24; }
.kpi-bar-active { background: linear-gradient(90deg, #f59e0b, #fbbf24); }

.kpi-queue .kpi-value { color: #60a5fa; }
.kpi-bar-queue { background: linear-gradient(90deg, #3b82f6, #60a5fa); }

.kpi-pending .kpi-value { color: #94a3b8; }
.kpi-bar-pending { background: linear-gradient(90deg, #475569, #64748b); }

/* ========================================
   ALERTS PANEL
   ======================================== */
.alerts-panel {
  flex: 1;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 0.75rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.alerts-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #f87171;
  font-weight: 600;
  letter-spacing: 0.1em;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.alert-count {
  margin-left: auto;
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.875rem;
}

.alert-item {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 0.5rem;
  border-left: 4px solid;
}

.alert-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 0.375rem;
  flex-shrink: 0;
}

.alert-content {
  flex: 1;
  min-width: 0;
}

.alert-title {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  margin-bottom: 0.25rem;
}

.alert-details {
  font-size: 0.8rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.alert-critical {
  background: rgba(239, 68, 68, 0.1);
  border-color: #ef4444;
}
.alert-critical .alert-indicator { background: #ef4444; animation: pulse-red 1s infinite; }
.alert-critical .alert-title { color: #f87171; }

.alert-warning {
  background: rgba(245, 158, 11, 0.1);
  border-color: #f59e0b;
}
.alert-warning .alert-indicator { background: #f59e0b; }
.alert-warning .alert-title { color: #fbbf24; }

.alert-caution {
  background: rgba(234, 179, 8, 0.1);
  border-color: #eab308;
}
.alert-caution .alert-indicator { background: #eab308; }
.alert-caution .alert-title { color: #facc15; }

/* All Clear State */
.all-clear {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #10b981;
}

.all-clear-icon {
  width: 6rem;
  height: 6rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.all-clear-text {
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  opacity: 0.7;
}

/* ========================================
   JOB QUEUE
   ======================================== */
.job-count {
  margin-left: auto;
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.875rem;
}

.job-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.job-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 0.5rem;
  border-left: 3px solid #475569;
}

.job-priority {
  flex-shrink: 0;
}

.job-info {
  flex: 1;
  min-width: 0;
}

.job-name {
  font-size: 1rem;
  font-weight: 600;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.job-meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.75rem;
  color: #64748b;
}

.job-machine {
  color: #3b82f6;
}

.job-status-badge {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  padding: 0.25rem 0.5rem;
  border-radius: 0.25rem;
  flex-shrink: 0;
}

.badge-in_progress {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
}

.badge-in_queue {
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
}

.badge-pending {
  background: rgba(100, 116, 139, 0.2);
  color: #94a3b8;
}

.job-in_progress {
  border-color: #f59e0b;
}

.job-urgent {
  background: rgba(239, 68, 68, 0.1);
  border-color: #ef4444;
}

.empty-jobs {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  color: #475569;
  font-size: 0.875rem;
  letter-spacing: 0.1em;
}

/* ========================================
   BOTTOM BAR
   ======================================== */
.bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 1rem;
  margin-top: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.refresh-indicator {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #475569;
  font-size: 0.75rem;
  letter-spacing: 0.1em;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  background: #10b981;
  border-radius: 50%;
}

@keyframes pulse-green {
  0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
  50% { box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
}

.brand {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  color: #334155;
}

/* ========================================
   SCROLLBAR
   ======================================== */
::-webkit-scrollbar {
  width: 4px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 2px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.2);
}
</style>
