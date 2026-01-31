<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useDesignJobsStore } from "@/stores/designJobs";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";

const router = useRouter();
const designJobsStore = useDesignJobsStore();
const authStore = useAuthStore();

const loading = ref(true);

onMounted(async () => {
  try {
    await designJobsStore.fetchJobs();
  } catch (err) {
    console.error("Error loading design dashboard:", err);
  } finally {
    loading.value = false;
  }
});

const stats = computed(() => ({
  pending: designJobsStore.pendingCount,
  urgent: designJobsStore.urgentCount,
  inProgress: designJobsStore.inProgressCount,
  completed: designJobsStore.completedCount,
  myJobs: authStore.profile?.id ? designJobsStore.myJobs(authStore.profile.id).length : 0,
}));
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Design Dashboard</h2>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else>
      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 mb-5">
        <div
          class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow"
          @click="router.push({ name: 'design_jobs' })"
        >
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-yellow-500 flex items-center justify-center">
              <Lucide icon="Clock" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Pending Jobs</div>
              <div class="text-xl font-bold mt-1">{{ stats.pending }}</div>
            </div>
          </div>
        </div>

        <div
          class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow border-l-4 border-red-500"
          @click="router.push({ name: 'design_jobs' })"
        >
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-red-500 flex items-center justify-center">
              <Lucide icon="AlertTriangle" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Urgent Jobs</div>
              <div class="text-xl font-bold mt-1 text-red-600">{{ stats.urgent }}</div>
            </div>
          </div>
        </div>

        <div
          class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow"
          @click="router.push({ name: 'design_my_jobs' })"
        >
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center">
              <Lucide icon="User" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">My Jobs</div>
              <div class="text-xl font-bold mt-1">{{ stats.myJobs }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <Lucide icon="Loader" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">In Progress</div>
              <div class="text-xl font-bold mt-1">{{ stats.inProgress }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-success flex items-center justify-center">
              <Lucide icon="CheckCircle" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Completed</div>
              <div class="text-xl font-bold mt-1">{{ stats.completed }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="Layers" class="w-5 h-5 mr-2 text-primary" />
            Job Queue
          </h3>
          <p class="text-slate-500 mb-4">
            View and take jobs from the design queue. Jobs are sorted by urgency and creation time.
          </p>
          <Button variant="primary" @click="router.push({ name: 'design_jobs' })">
            <Lucide icon="ArrowRight" class="w-4 h-4 mr-2" />
            Go to Design Jobs
          </Button>
        </div>

        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="Briefcase" class="w-5 h-5 mr-2 text-success" />
            My Jobs
          </h3>
          <p class="text-slate-500 mb-4">
            View and manage jobs you've picked up. Track deadlines and mark jobs as complete.
          </p>
          <Button variant="success" @click="router.push({ name: 'design_my_jobs' })">
            <Lucide icon="ArrowRight" class="w-4 h-4 mr-2" />
            Go to My Jobs
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
