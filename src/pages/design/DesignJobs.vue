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
const syncing = ref(false);
const showJobModal = ref(false);
const selectedJob = ref<DesignJob | null>(null);
const formError = ref("");
const formSuccess = ref("");

onMounted(async () => {
  try {
    await designJobsStore.fetchJobs();
  } catch (err) {
    console.error("Error loading design jobs:", err);
  } finally {
    loading.value = false;
  }
});

const handleSyncInvoices = async () => {
  syncing.value = true;
  formError.value = "";
  
  const { createdCount, error } = await designJobsStore.syncInvoicesToJobs();
  
  if (error) {
    formError.value = error;
  } else if (createdCount > 0) {
    formSuccess.value = `Synced ${createdCount} invoice(s) to design jobs`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  } else {
    formSuccess.value = "All invoices are already synced";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  
  syncing.value = false;
};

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

const jobQueue = computed(() => designJobsStore.jobQueue);
const topJob = computed(() => designJobsStore.topJob);

const openJobDetails = (job: DesignJob) => {
  selectedJob.value = job;
  showJobModal.value = true;
};

const handleTakeJob = async () => {
  if (!selectedJob.value || !authStore.profile?.id) return;

  formError.value = "";
  const { error } = await designJobsStore.takeJob(selectedJob.value.id, authStore.profile.id);

  if (error) {
    formError.value = error;
  } else {
    showJobModal.value = false;
    formSuccess.value = "Job taken successfully! Check My Jobs to see it.";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const isTopJob = (jobId: string) => {
  return topJob.value?.id === jobId;
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "urgent":
      return { bg: "bg-red-100", text: "text-red-700", label: "URGENT" };
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700", label: "Pending" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700", label: status };
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Design Jobs Queue</h2>
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2 text-sm text-slate-500">
          <Lucide icon="Info" class="w-4 h-4" />
          <span>You can only take the job at the top of the queue</span>
        </div>
        <Button
          v-if="authStore.isAdmin"
          variant="outline-primary"
          size="sm"
          @click="handleSyncInvoices"
          :disabled="syncing"
        >
          <Lucide :icon="syncing ? 'Loader2' : 'RefreshCw'" :class="['w-4 h-4 mr-2', syncing ? 'animate-spin' : '']" />
          Sync Invoices
        </Button>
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
      <div v-if="jobQueue.length === 0" class="intro-y box p-10 text-center">
        <Lucide icon="CheckCircle" class="w-16 h-16 mx-auto mb-4 text-success" />
        <h3 class="text-xl font-medium mb-2">No Jobs in Queue</h3>
        <p class="text-slate-500">All design jobs have been picked up. Check back later!</p>
      </div>

      <!-- Job Queue -->
      <div v-else class="space-y-3">
        <div
          v-for="(job, index) in jobQueue"
          :key="job.id"
          :class="[
            'intro-y box p-5 cursor-pointer hover:shadow-lg transition-all',
            isTopJob(job.id) ? 'ring-2 ring-primary border-primary' : '',
            job.status === 'urgent' ? 'border-l-4 border-red-500' : ''
          ]"
          @click="openJobDetails(job)"
        >
          <div class="flex items-start justify-between">
            <div class="flex items-start gap-4">
              <!-- Queue Position -->
              <div
                :class="[
                  'w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg',
                  isTopJob(job.id) ? 'bg-primary text-white' : 'bg-slate-100 text-slate-600'
                ]"
              >
                {{ index + 1 }}
              </div>

              <div>
                <div class="flex items-center gap-2 mb-1">
                  <span class="font-mono text-sm text-slate-500">{{ job.job_number }}</span>
                  <span
                    :class="[
                      'px-2 py-0.5 rounded-full text-xs font-medium',
                      getStatusBadge(job.status).bg,
                      getStatusBadge(job.status).text
                    ]"
                  >
                    {{ getStatusBadge(job.status).label }}
                  </span>
                  <span v-if="isTopJob(job.id)" class="px-2 py-0.5 rounded-full text-xs font-medium bg-primary text-white">
                    NEXT IN QUEUE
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
            </div>

            <div class="text-right">
              <div class="text-sm text-slate-500">Created</div>
              <div class="font-medium">{{ formatDate(job.created_at) }}</div>
              <div v-if="job.deadline" class="mt-2">
                <div class="text-sm text-slate-500">Deadline</div>
                <div class="font-medium text-danger">{{ formatDate(job.deadline) }}</div>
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

          <div class="space-y-4">
            <!-- Job Info -->
            <div class="p-4 bg-slate-50 rounded-lg">
              <div class="flex items-center justify-between mb-2">
                <span class="font-mono text-sm text-slate-500">{{ selectedJob.job_number }}</span>
                <span
                  :class="[
                    'px-2 py-1 rounded-full text-xs font-medium',
                    getStatusBadge(selectedJob.status).bg,
                    getStatusBadge(selectedJob.status).text
                  ]"
                >
                  {{ getStatusBadge(selectedJob.status).label }}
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
            <div class="grid grid-cols-2 gap-4">
              <div class="p-3 bg-slate-50 rounded-lg">
                <div class="text-sm text-slate-500">Created</div>
                <div class="font-medium">{{ formatDate(selectedJob.created_at) }}</div>
              </div>
              <div v-if="selectedJob.deadline" class="p-3 bg-red-50 rounded-lg">
                <div class="text-sm text-slate-500">Deadline</div>
                <div class="font-medium text-danger">{{ formatDate(selectedJob.deadline) }}</div>
              </div>
            </div>

            <!-- Take Job Notice -->
            <div v-if="isTopJob(selectedJob.id)" class="p-4 bg-green-50 border border-green-200 rounded-lg">
              <div class="flex items-center text-green-700">
                <Lucide icon="CheckCircle" class="w-5 h-5 mr-2" />
                <span class="font-medium">This job is available to take!</span>
              </div>
              <p class="text-sm text-green-600 mt-1">
                Click "Take This Job" to assign it to yourself and start working on it.
              </p>
            </div>

            <div v-else class="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div class="flex items-center text-yellow-700">
                <Lucide icon="AlertTriangle" class="w-5 h-5 mr-2" />
                <span class="font-medium">This job is not at the top of the queue</span>
              </div>
              <p class="text-sm text-yellow-600 mt-1">
                You can only take the job at the top of the queue. Please wait for earlier jobs to be taken first.
              </p>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showJobModal = false">Close</Button>
          <Button
            v-if="selectedJob && isTopJob(selectedJob.id)"
            variant="success"
            @click="handleTakeJob"
            :disabled="designJobsStore.loading"
          >
            <Lucide icon="Hand" class="w-4 h-4 mr-2" />
            Take This Job
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
