<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useDocumentsStore, type Document, type DocumentStatus } from "@/stores/documents";
import { usePosSettingsStore } from "@/stores/posSettings";
import Button from "@/components/Base/Button";
import { FormInput } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const router = useRouter();
const documentsStore = useDocumentsStore();
const posSettings = usePosSettingsStore();

const loading = ref(true);
const searchQuery = ref("");
const filterStatus = ref<DocumentStatus | "">("");
const dateRangeFilter = ref<"today" | "week" | "month" | "all">("today");
const formError = ref("");
const invoices = ref<Document[]>([]);

const filteredInvoices = computed(() => {
  let result = invoices.value;

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      inv =>
        inv.document_number.toLowerCase().includes(query) ||
        inv.customer?.company_name?.toLowerCase().includes(query) ||
        inv.customer?.contact_person?.toLowerCase().includes(query)
    );
  }

  if (filterStatus.value) {
    result = result.filter(inv => inv.status === filterStatus.value);
  }

  return result;
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "outstanding", label: "Outstanding" },
  { value: "partial", label: "Partially Paid" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
];

// Summary stats
const totalInvoices = computed(() => filteredInvoices.value.length);
const totalSales = computed(() => 
  filteredInvoices.value.reduce((sum, inv) => sum + inv.total_amount, 0)
);
const totalPaid = computed(() => 
  filteredInvoices.value.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0)
);
const totalOutstanding = computed(() => 
  filteredInvoices.value
    .filter(inv => inv.status === 'outstanding' || inv.status === 'partial' || inv.status === 'overdue')
    .reduce((sum, inv) => sum + (inv.total_amount - (inv.paid_amount || 0)), 0)
);

const getDateRange = (): { start: string; end: string } | null => {
  const today = new Date();
  const endDate = new Date(today);
  endDate.setHours(23, 59, 59, 999);
  
  switch (dateRangeFilter.value) {
    case "today":
      return {
        start: today.toISOString().split("T")[0],
        end: today.toISOString().split("T")[0]
      };
    case "week":
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return {
        start: weekAgo.toISOString().split("T")[0],
        end: today.toISOString().split("T")[0]
      };
    case "month":
      const monthAgo = new Date(today);
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      return {
        start: monthAgo.toISOString().split("T")[0],
        end: today.toISOString().split("T")[0]
      };
    case "all":
      return null;
  }
};

const setDateRange = (range: "today" | "week" | "month" | "all") => {
  dateRangeFilter.value = range;
  loadInvoices();
};

onMounted(async () => {
  try {
    await posSettings.fetchSettings();
    await loadInvoices();
  } catch (err) {
    console.error("Error loading sales history:", err);
    formError.value = "Failed to load sales data";
  } finally {
    loading.value = false;
  }
});

const loadInvoices = async () => {
  loading.value = true;
  try {
    const dateRange = getDateRange();
    await documentsStore.fetchDocuments("invoice");
    
    // Filter by date range locally
    let result = documentsStore.documents;
    if (dateRange) {
      result = result.filter(doc => {
        const issueDate = doc.issue_date;
        return issueDate >= dateRange.start && issueDate <= dateRange.end;
      });
    }
    invoices.value = result;
  } catch (err) {
    console.error("Error loading invoices:", err);
  } finally {
    loading.value = false;
  }
};

const viewInvoice = (documentNumber: string) => {
  router.push({ name: "invoice-view", params: { id: documentNumber } });
};

const getStatusBadge = (status: DocumentStatus) => {
  switch (status) {
    case "outstanding":
      return { bg: "bg-blue-100", text: "text-blue-700", label: "Outstanding" };
    case "partial":
      return { bg: "bg-amber-100", text: "text-amber-700", label: "Partial" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700", label: "Paid" };
    case "overdue":
      return { bg: "bg-red-100", text: "text-red-700", label: "Overdue" };
    case "cancelled":
      return { bg: "bg-slate-100", text: "text-slate-500", label: "Cancelled" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700", label: status };
  }
};

const formatDateTime = (dateStr: string) => {
  return new Date(dateStr).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center justify-between">
      <h2 class="text-lg font-medium">Sales History</h2>
      <div class="flex gap-2 mt-4 sm:mt-0">
        <Button variant="primary" @click="router.push({ name: 'pos_terminal' })">
          <Lucide icon="ShoppingCart" class="w-4 h-4 mr-2" />
          New Sale
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mt-5" dismissible>
      {{ formError }}
    </Alert>

    <!-- Filters -->
    <div class="intro-y box p-5 mt-5">
      <!-- Quick Date Filters -->
      <div class="flex flex-wrap gap-2 mb-4">
        <Button
          :variant="dateRangeFilter === 'today' ? 'primary' : 'outline-secondary'"
          size="sm"
          @click="setDateRange('today')"
        >
          Today
        </Button>
        <Button
          :variant="dateRangeFilter === 'week' ? 'primary' : 'outline-secondary'"
          size="sm"
          @click="setDateRange('week')"
        >
          This Week
        </Button>
        <Button
          :variant="dateRangeFilter === 'month' ? 'primary' : 'outline-secondary'"
          size="sm"
          @click="setDateRange('month')"
        >
          This Month
        </Button>
        <Button
          :variant="dateRangeFilter === 'all' ? 'primary' : 'outline-secondary'"
          size="sm"
          @click="setDateRange('all')"
        >
          All Time
        </Button>
      </div>

      <div class="flex flex-wrap items-center gap-4">
        <!-- Search -->
        <div class="relative">
          <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <FormInput
            v-model="searchQuery"
            class="pl-9 w-56"
            placeholder="Search invoices..."
          />
        </div>

        <!-- Status Filter -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600">Status:</span>
          <select
            v-model="filterStatus"
            class="px-3 py-2 border border-slate-300 rounded-md text-sm"
          >
            <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mt-5">
      <div class="intro-y box p-4">
        <div class="text-slate-500 text-sm">Total Invoices</div>
        <div class="text-2xl font-bold mt-1">{{ totalInvoices }}</div>
      </div>
      <div class="intro-y box p-4">
        <div class="text-slate-500 text-sm">Total Sales</div>
        <div class="text-2xl font-bold mt-1 text-primary">
          {{ posSettings.formatCurrency(totalSales) }}
        </div>
      </div>
      <div class="intro-y box p-4">
        <div class="text-slate-500 text-sm">Paid</div>
        <div class="text-2xl font-bold mt-1 text-green-600">
          {{ posSettings.formatCurrency(totalPaid) }}
        </div>
      </div>
      <div class="intro-y box p-4">
        <div class="text-slate-500 text-sm">Outstanding</div>
        <div class="text-2xl font-bold mt-1 text-amber-600">
          {{ posSettings.formatCurrency(totalOutstanding) }}
        </div>
      </div>
    </div>

    <!-- Invoices Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Invoice #</th>
            <th class="px-5 py-3 font-medium">Issue Date</th>
            <th class="px-5 py-3 font-medium">Due Date</th>
            <th class="px-5 py-3 font-medium">Customer</th>
            <th class="px-5 py-3 font-medium text-right">Total</th>
            <th class="px-5 py-3 font-medium text-right">Paid</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="8" class="px-5 py-10 text-center">
              <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
            </td>
          </tr>
          <tr v-else-if="filteredInvoices.length === 0">
            <td colspan="8" class="px-5 py-10 text-center text-slate-500">
              No invoices found
            </td>
          </tr>
          <tr
            v-for="inv in filteredInvoices"
            :key="inv.id"
            class="border-b border-slate-200 dark:border-darkmode-400 hover:bg-slate-50 cursor-pointer"
            @click="viewInvoice(inv.document_number)"
          >
            <td class="px-5 py-4">
              <span class="font-mono text-sm font-medium text-primary">{{ inv.document_number }}</span>
            </td>
            <td class="px-5 py-4 text-sm">
              {{ formatDateTime(inv.issue_date) }}
            </td>
            <td class="px-5 py-4 text-sm">
              {{ inv.due_date ? formatDateTime(inv.due_date) : '-' }}
            </td>
            <td class="px-5 py-4">
              {{ inv.customer?.company_name || "Walk-in" }}
            </td>
            <td class="px-5 py-4 font-medium text-right">
              {{ posSettings.formatCurrency(inv.total_amount) }}
            </td>
            <td class="px-5 py-4 text-right">
              {{ posSettings.formatCurrency(inv.paid_amount || 0) }}
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusBadge(inv.status).bg,
                  getStatusBadge(inv.status).text
                ]"
              >
                {{ getStatusBadge(inv.status).label }}
              </span>
            </td>
            <td class="px-5 py-4 text-center">
              <div class="flex items-center justify-center gap-2">
                <Button
                  variant="outline-primary"
                  size="sm"
                  @click.stop="viewInvoice(inv.document_number)"
                >
                  <Lucide icon="Eye" class="w-4 h-4 mr-1" />
                  View
                </Button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
