<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useDesignJobsStore, type DesignJob } from "@/stores/designJobs";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const designJobsStore = useDesignJobsStore();
const authStore = useAuthStore();

const loading = ref(true);
const showJobModal = ref(false);
const selectedJob = ref<DesignJob | null>(null);
const formError = ref("");
const formSuccess = ref("");

onMounted(async () => {
  try {
    if (authStore.profile?.id) {
      await designJobsStore.fetchMyJobs(authStore.profile.id);
    }
  } catch (err) {
    console.error("Error loading my jobs:", err);
  } finally {
    loading.value = false;
  }
});

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const myJobs = computed(() => {
  if (!authStore.profile?.id) return [];
  return designJobsStore.myJobs(authStore.profile.id);
});

const openJobDetails = (job: DesignJob) => {
  selectedJob.value = job;
  showJobModal.value = true;
};

const handleCompleteJob = async () => {
  if (!selectedJob.value) return;

  formError.value = "";
  const { error } = await designJobsStore.completeJob(selectedJob.value.id);

  if (error) {
    formError.value = error;
  } else {
    showJobModal.value = false;
    formSuccess.value = "Job marked as completed!";
    // Refresh my jobs
    if (authStore.profile?.id) {
      await designJobsStore.fetchMyJobs(authStore.profile.id);
    }
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

// Check if deadline is approaching (within 24 hours)
const isDeadlineApproaching = (deadline: string | null): boolean => {
  return designJobsStore.isDeadlineApproaching(deadline);
};

// Check if deadline has passed
const isDeadlinePassed = (deadline: string | null): boolean => {
  return designJobsStore.isDeadlinePassed(deadline);
};

// Get deadline status class
const getDeadlineClass = (deadline: string | null) => {
  if (!deadline) return "";
  if (isDeadlinePassed(deadline)) return "text-red-600 bg-red-50 animate-pulse";
  if (isDeadlineApproaching(deadline)) return "text-red-600 bg-red-50";
  return "text-slate-600";
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My Jobs</h2>
      <div class="text-sm text-slate-500">
        {{ myJobs.length }} job(s) in progress
      </div>
    </div>

    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else>
      <!-- Empty State -->
      <div v-if="myJobs.length === 0" class="intro-y box p-10 text-center">
        <Lucide icon="Inbox" class="w-16 h-16 mx-auto mb-4 text-slate-300" />
        <h3 class="text-xl font-medium mb-2">No Jobs Assigned</h3>
        <p class="text-slate-500 mb-4">You haven't picked up any jobs yet. Go to Design Jobs to take a job from the queue.</p>
        <Button variant="primary" @click="$router.push({ name: 'design_jobs' })">
          <Lucide icon="Layers" class="w-4 h-4 mr-2" />
          View Job Queue
        </Button>
      </div>

      <!-- My Jobs List -->
      <div v-else class="space-y-3">
        <div
          v-for="job in myJobs"
          :key="job.id"
          :class="[
            'intro-y box p-5 cursor-pointer hover:shadow-lg transition-all',
            isDeadlinePassed(job.deadline) ? 'border-l-4 border-red-500 bg-red-50/30' : '',
            isDeadlineApproaching(job.deadline) && !isDeadlinePassed(job.deadline) ? 'border-l-4 border-orange-500' : ''
          ]"
          @click="openJobDetails(job)"
        >
          <div class="flex items-start justify-between">
            <div>
              <div class="flex items-center gap-2 mb-1">
                <span class="font-mono text-sm text-slate-500">{{ job.job_number }}</span>
                <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                  In Progress
                </span>
              </div>
              <h3 class="font-medium text-lg">{{ job.title }}</h3>

              <!-- Invoice Info -->
              <div v-if="job.invoice" class="mt-2 flex items-center gap-4 text-sm flex-wrap">
                <span class="flex items-center text-slate-500">
                  <Lucide icon="FileText" class="w-4 h-4 mr-1" />
                  {{ job.invoice.document_number }}
                </span>
                <span v-if="job.invoice.customer" class="flex items-center text-slate-500">
                  <Lucide icon="Building" class="w-4 h-4 mr-1" />
                  {{ job.invoice.customer.company_name }}
                </span>
                <span v-if="(job.invoice as any).salesperson" class="flex items-center text-slate-500">
                  <Lucide icon="User" class="w-4 h-4 mr-1" />
                  {{ (job.invoice as any).salesperson.first_name }} {{ (job.invoice as any).salesperson.last_name }}
                </span>
                <span class="flex items-center font-medium text-primary">
                  <Lucide icon="DollarSign" class="w-4 h-4 mr-1" />
                  {{ formatCurrency(job.invoice.total_amount) }}
                </span>
              </div>
            </div>

            <div class="text-right">
              <div v-if="job.assigned_at" class="mb-2">
                <div class="text-sm text-slate-500">Picked Up</div>
                <div class="font-medium">{{ formatDate(job.assigned_at) }}</div>
              </div>
              <div v-if="job.deadline" :class="['p-2 rounded-lg', getDeadlineClass(job.deadline)]">
                <div class="text-sm">Deadline</div>
                <div class="font-bold flex items-center justify-end">
                  <Lucide v-if="isDeadlinePassed(job.deadline) || isDeadlineApproaching(job.deadline)" icon="AlertTriangle" class="w-4 h-4 mr-1" />
                  {{ formatDate(job.deadline) }}
                </div>
                <div v-if="isDeadlinePassed(job.deadline)" class="text-xs font-medium">OVERDUE!</div>
                <div v-else-if="isDeadlineApproaching(job.deadline)" class="text-xs font-medium">Due Soon!</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Job Details Modal -->
    <Dialog :open="showJobModal" @close="showJobModal = false">
      <Dialog.Panel class="w-full max-w-2xl">
        <Dialog.Title class="text-lg font-medium flex items-center">
          <Lucide icon="Briefcase" class="w-5 h-5 mr-2 text-primary" />
          Job Details
        </Dialog.Title>
        <Dialog.Description v-if="selectedJob" class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <!-- Deadline Warning -->
          <Alert
            v-if="isDeadlinePassed(selectedJob.deadline)"
            variant="soft-danger"
            class="mb-4"
          >
            <div class="flex items-center">
              <Lucide icon="AlertTriangle" class="w-5 h-5 mr-2" />
              <span class="font-medium">This job is OVERDUE! Please complete it as soon as possible.</span>
            </div>
          </Alert>
          <Alert
            v-else-if="isDeadlineApproaching(selectedJob.deadline)"
            variant="soft-warning"
            class="mb-4"
          >
            <div class="flex items-center">
              <Lucide icon="Clock" class="w-5 h-5 mr-2" />
              <span class="font-medium">Deadline approaching! Less than 24 hours remaining.</span>
            </div>
          </Alert>

          <div class="space-y-4">
            <!-- Job Info -->
            <div class="p-4 bg-slate-50 rounded-lg">
              <div class="flex items-center justify-between mb-2">
                <span class="font-mono text-sm text-slate-500">{{ selectedJob.job_number }}</span>
                <span class="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                  In Progress
                </span>
              </div>
              <h3 class="text-xl font-bold">{{ selectedJob.title }}</h3>
            </div>

            <!-- Invoice Details -->
            <div v-if="selectedJob.invoice" class="p-4 border border-slate-200 rounded-lg">
              <h4 class="font-medium mb-3 flex items-center">
                <Lucide icon="FileText" class="w-4 h-4 mr-2" />
                Invoice Details
              </h4>
              <div class="grid grid-cols-2 gap-4 text-sm mb-4">
                <div>
                  <span class="text-slate-500">Invoice Number:</span>
                  <span class="ml-2 font-medium">{{ selectedJob.invoice.document_number }}</span>
                </div>
                <div>
                  <span class="text-slate-500">Amount:</span>
                  <span class="ml-2 font-medium text-primary">{{ formatCurrency(selectedJob.invoice.total_amount) }}</span>
                </div>
                <div v-if="selectedJob.invoice.customer" class="col-span-2">
                  <span class="text-slate-500">Customer:</span>
                  <span class="ml-2 font-medium">{{ selectedJob.invoice.customer.company_name }}</span>
                </div>
              </div>

              <!-- Invoice Notes -->
              <div v-if="(selectedJob.invoice as any).notes" class="mb-4 p-3 bg-yellow-50 rounded-lg">
                <div class="text-sm font-medium text-yellow-800 mb-1">Notes:</div>
                <div class="text-sm text-yellow-700">{{ (selectedJob.invoice as any).notes }}</div>
              </div>

              <!-- Invoice Items / Products -->
              <div v-if="(selectedJob.invoice as any).items && (selectedJob.invoice as any).items.length > 0">
                <div class="text-sm font-medium text-slate-700 mb-2">Products / Items:</div>
                <div class="space-y-2">
                  <div
                    v-for="item in (selectedJob.invoice as any).items"
                    :key="item.id"
                    class="p-3 bg-slate-50 rounded-lg"
                  >
                    <div class="flex items-start justify-between">
                      <div>
                        <div class="font-medium">
                          {{ item.product?.name || 'Custom Item' }}
                        </div>
                        <div v-if="item.description" class="text-sm text-slate-500 mt-1">
                          {{ item.description }}
                        </div>
                      </div>
                      <div class="text-sm text-slate-600">
                        {{ item.quantity }} {{ item.unit }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Dates -->
            <div class="grid grid-cols-3 gap-4">
              <div class="p-3 bg-slate-50 rounded-lg">
                <div class="text-sm text-slate-500">Created</div>
                <div class="font-medium">{{ formatDate(selectedJob.created_at) }}</div>
              </div>
              <div v-if="selectedJob.assigned_at" class="p-3 bg-blue-50 rounded-lg">
                <div class="text-sm text-slate-500">Picked Up</div>
                <div class="font-medium">{{ formatDate(selectedJob.assigned_at) }}</div>
              </div>
              <div v-if="selectedJob.deadline" :class="['p-3 rounded-lg', getDeadlineClass(selectedJob.deadline)]">
                <div class="text-sm">Deadline</div>
                <div class="font-bold">{{ formatDate(selectedJob.deadline) }}</div>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showJobModal = false">Close</Button>
          <Button
            variant="success"
            @click="handleCompleteJob"
            :disabled="designJobsStore.loading"
          >
            <Lucide icon="CheckCircle" class="w-4 h-4 mr-2" />
            Mark as Completed
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
