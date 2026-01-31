<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useEInvoiceStore, EINVOICE_DOC_TYPES, type EInvoiceStatus, type EInvoiceDocType } from "@/stores/einvoice";
import { useDocumentsStore } from "@/stores/documents";
import { useCustomersStore } from "@/stores/customers";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const router = useRouter();
const einvoiceStore = useEInvoiceStore();
const documentsStore = useDocumentsStore();
const customersStore = useCustomersStore();

// Tab filter
type TabFilter = "all" | "outstanding" | "coming_due" | "overdue" | "partially_paid" | "paid";
const activeTab = ref<TabFilter>("all");

// Filters
const searchQuery = ref("");
const customerFilter = ref("");
const startDate = ref("");
const endDate = ref("");
const showMoreFilters = ref(false);
const docTypeFilter = ref<EInvoiceDocType | "">("");

// Selection
const selectedItems = ref<string[]>([]);
const selectAll = ref(false);

// Modal
const showConvertModal = ref(false);
const selectedInvoiceId = ref("");
const convertError = ref("");
const convertSuccess = ref("");

// Pagination
const currentPage = ref(1);
const itemsPerPage = ref(30);
const itemsPerPageOptions = [10, 20, 30, 50, 100];

// Helper to check if date is coming due (within 7 days)
const isComingDue = (dueDate: string) => {
  const due = new Date(dueDate);
  const today = new Date();
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 7;
};

// Helper to check if date is overdue
const isOverdue = (dueDate: string) => {
  return new Date(dueDate) < new Date();
};

const filteredEInvoices = computed(() => {
  let result = einvoiceStore.einvoices;

  // Tab filter
  if (activeTab.value !== "all") {
    result = result.filter((e) => {
      const einvoice = e as { total_payable: number; amount_paid?: number; due_date?: string; issue_date: string };
      const balance = einvoice.total_payable - (einvoice.amount_paid || 0);
      const dueDate = einvoice.due_date || einvoice.issue_date;
      
      switch (activeTab.value) {
        case "outstanding":
          return balance > 0;
        case "coming_due":
          return balance > 0 && isComingDue(dueDate);
        case "overdue":
          return balance > 0 && isOverdue(dueDate);
        case "partially_paid":
          return (einvoice.amount_paid || 0) > 0 && balance > 0;
        case "paid":
          return balance <= 0;
        default:
          return true;
      }
    });
  }

  // Search filter
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (e) =>
        e.einvoice_number?.toLowerCase().includes(query) ||
        e.uuid?.toLowerCase().includes(query) ||
        e.buyer_name?.toLowerCase().includes(query)
    );
  }

  // Customer filter
  if (customerFilter.value) {
    result = result.filter((e) => e.customer_id === customerFilter.value);
  }

  // Date range filter
  if (startDate.value) {
    result = result.filter((e) => new Date(e.issue_date) >= new Date(startDate.value));
  }
  if (endDate.value) {
    result = result.filter((e) => new Date(e.issue_date) <= new Date(endDate.value));
  }

  // Document type filter (in more filters)
  if (docTypeFilter.value) {
    result = result.filter((e) => e.document_type === docTypeFilter.value);
  }

  return result;
});

const paginatedEInvoices = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value;
  return filteredEInvoices.value.slice(start, start + itemsPerPage.value);
});

const totalPages = computed(() => Math.ceil(filteredEInvoices.value.length / itemsPerPage.value));

// Totals for footer
const totalAmount = computed(() => filteredEInvoices.value.reduce((sum, e) => sum + e.total_payable, 0));
const totalBalance = computed(() => filteredEInvoices.value.reduce((sum, e) => {
  const einvoice = e as { total_payable: number; amount_paid?: number };
  return sum + (einvoice.total_payable - (einvoice.amount_paid || 0));
}, 0));

// Selection handlers
const toggleSelectAll = () => {
  if (selectAll.value) {
    selectedItems.value = paginatedEInvoices.value.map((e) => e.id);
  } else {
    selectedItems.value = [];
  }
};

const toggleSelectItem = (id: string) => {
  const index = selectedItems.value.indexOf(id);
  if (index > -1) {
    selectedItems.value.splice(index, 1);
  } else {
    selectedItems.value.push(id);
  }
  selectAll.value = selectedItems.value.length === paginatedEInvoices.value.length;
};

// Reset page when filters change
watch([activeTab, searchQuery, customerFilter, startDate, endDate, docTypeFilter, itemsPerPage], () => {
  currentPage.value = 1;
  selectedItems.value = [];
  selectAll.value = false;
});

// Clear filters
const clearFilters = () => {
  searchQuery.value = "";
  customerFilter.value = "";
  startDate.value = "";
  endDate.value = "";
  docTypeFilter.value = "";
};

const getStatusBadgeClass = (status: EInvoiceStatus) => {
  const classes: Record<EInvoiceStatus, string> = {
    draft: "bg-slate-100 text-slate-600",
    pending: "bg-amber-100 text-amber-600",
    valid: "bg-emerald-100 text-emerald-600",
    invalid: "bg-red-100 text-red-600",
    cancelled: "bg-slate-100 text-slate-600",
    rejected: "bg-red-100 text-red-600",
  };
  return classes[status] || "bg-slate-100 text-slate-600";
};

const getStatusLabel = (status: EInvoiceStatus) => {
  const labels: Record<EInvoiceStatus, string> = {
    draft: "Draft",
    pending: "Pending Validation",
    valid: "Validated",
    invalid: "Invalid",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };
  return labels[status] || status;
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const formatNumber = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

// Get balance (total - paid)
const getBalance = (einvoice: { total_payable: number; amount_paid?: number }) => {
  return einvoice.total_payable - (einvoice.amount_paid || 0);
};

// Get payment status label based on balance and due date
const getPaymentStatusLabel = (einvoice: { total_payable: number; amount_paid?: number; due_date?: string; issue_date: string }) => {
  const balance = getBalance(einvoice);
  const dueDate = einvoice.due_date || einvoice.issue_date;
  
  if (balance <= 0) return "Paid";
  if (isOverdue(dueDate)) return "Overdue";
  if (isComingDue(dueDate)) return "Coming Due";
  return "Outstanding";
};

// Get payment status class for styling
const getPaymentStatusClass = (einvoice: { total_payable: number; amount_paid?: number; due_date?: string; issue_date: string }) => {
  const label = getPaymentStatusLabel(einvoice);
  switch (label) {
    case "Paid":
      return "bg-emerald-100 text-emerald-700 border border-emerald-200";
    case "Overdue":
      return "bg-red-100 text-red-700 border border-red-200";
    case "Coming Due":
      return "bg-amber-100 text-amber-700 border border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
};

const openConvertModal = async () => {
  // Fetch invoices that haven't been converted yet
  await documentsStore.fetchDocuments("invoice");
  showConvertModal.value = true;
};

const convertToEInvoice = async () => {
  if (!selectedInvoiceId.value) {
    convertError.value = "Please select an invoice";
    return;
  }

  convertError.value = "";
  const { data, error } = await einvoiceStore.createFromInvoice(selectedInvoiceId.value);

  if (error) {
    convertError.value = error;
  } else {
    convertSuccess.value = "E-Invoice created successfully";
    showConvertModal.value = false;
    selectedInvoiceId.value = "";
    setTimeout(() => {
      convertSuccess.value = "";
      if (data) {
        router.push({ name: "e_invoice-edit", params: { id: data.id } });
      }
    }, 1500);
  }
};

const viewEInvoice = (id: string) => {
  router.push({ name: "e_invoice-view", params: { id } });
};

const editEInvoice = (id: string) => {
  router.push({ name: "e_invoice-edit", params: { id } });
};

const submitEInvoice = async (id: string) => {
  if (confirm("Submit this e-invoice to LHDN for validation?")) {
    await einvoiceStore.submitToLHDN(id);
  }
};

const cancelEInvoice = async (id: string) => {
  const reason = prompt("Enter cancellation reason:");
  if (reason) {
    await einvoiceStore.cancelEInvoice(id, reason);
  }
};

const deleteEInvoice = async (id: string) => {
  if (confirm("Are you sure you want to delete this draft e-invoice?")) {
    await einvoiceStore.deleteEInvoice(id);
  }
};

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to tab to ensure fresh data
    await einvoiceStore.fetchEInvoices();
  }
};

onMounted(() => {
  einvoiceStore.fetchEInvoices();
  customersStore.fetchCustomers();
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onUnmounted(() => {
  // Clean up event listener
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>

<template>
  <div class="p-5">
    <!-- Success Alert -->
    <Alert v-if="convertSuccess" variant="soft-success" class="mb-5">
      {{ convertSuccess }}
    </Alert>

    <!-- Tabs -->
    <div class="flex items-center gap-6 border-b border-slate-200 mb-5">
      <button
        v-for="tab in [
          { key: 'all', label: 'All' },
          { key: 'outstanding', label: 'Outstanding' },
          { key: 'coming_due', label: 'Coming Due' },
          { key: 'overdue', label: 'Overdue' },
          { key: 'partially_paid', label: 'Partially Paid' },
          { key: 'paid', label: 'Paid' },
        ]"
        :key="tab.key"
        class="pb-3 text-sm font-medium border-b-2 -mb-px transition-colors"
        :class="activeTab === tab.key 
          ? 'text-primary border-primary' 
          : 'text-slate-500 border-transparent hover:text-slate-700'"
        @click="activeTab = tab.key as TabFilter"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Filters Row -->
    <div class="flex flex-wrap items-center gap-4 mb-4">
      <!-- Date Range -->
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Date Range</span>
        <div class="flex items-center gap-1">
          <input
            v-model="startDate"
            type="date"
            class="form-control form-control-sm w-32"
            placeholder="Start date"
          />
          <span class="text-slate-400">→</span>
          <input
            v-model="endDate"
            type="date"
            class="form-control form-control-sm w-32"
            placeholder="End date"
          />
        </div>
      </div>

      <!-- Search -->
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Search</span>
        <div class="relative">
          <Lucide icon="Search" class="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            class="form-control form-control-sm pl-8 w-40"
            placeholder="Search..."
          />
        </div>
      </div>

      <!-- Customer -->
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Customer</span>
        <select v-model="customerFilter" class="form-select form-select-sm w-40">
          <option value="">All</option>
          <option v-for="customer in customersStore.customers" :key="customer.id" :value="customer.id">
            {{ customer.company_name }}
          </option>
        </select>
      </div>

      <!-- Search & Reset Buttons -->
      <div class="flex items-center gap-2">
        <button class="btn btn-sm btn-primary" title="Search">
          <Lucide icon="Search" class="w-4 h-4" />
        </button>
        <button class="btn btn-sm btn-outline-secondary" title="Reset" @click="clearFilters">
          <Lucide icon="RotateCcw" class="w-4 h-4" />
        </button>
      </div>

      <!-- More Filters -->
      <button 
        class="text-sm text-primary hover:text-primary/80 flex items-center gap-1"
        @click="showMoreFilters = !showMoreFilters"
      >
        More Filters
        <Lucide :icon="showMoreFilters ? 'ChevronUp' : 'ChevronDown'" class="w-4 h-4" />
      </button>
    </div>

    <!-- More Filters Panel -->
    <div v-if="showMoreFilters" class="flex flex-wrap items-center gap-4 mb-4 p-4 bg-slate-50 rounded-lg">
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Document Type</span>
        <select v-model="docTypeFilter" class="form-select form-select-sm w-48">
          <option value="">All Types</option>
          <option v-for="(label, code) in EINVOICE_DOC_TYPES" :key="code" :value="code">
            {{ label }}
          </option>
        </select>
      </div>
    </div>

    <!-- Action Buttons & Pagination Info -->
    <div class="flex items-center justify-between mb-4">
      <!-- Bulk Actions -->
      <div class="flex items-center gap-2">
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Print">
          <Lucide icon="Printer" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Email">
          <Lucide icon="Mail" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Export">
          <Lucide icon="Download" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Delete">
          <Lucide icon="Trash2" class="w-4 h-4" />
        </button>
      </div>

      <!-- Pagination Info & Controls -->
      <div class="flex items-center gap-4">
        <span class="text-sm text-slate-500">
          {{ (currentPage - 1) * itemsPerPage + 1 }}-{{ Math.min(currentPage * itemsPerPage, filteredEInvoices.length) }} of {{ filteredEInvoices.length }} items
        </span>
        <div class="flex items-center gap-1">
          <button 
            class="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-50"
            :disabled="currentPage === 1"
            @click="currentPage--"
          >
            <Lucide icon="ChevronLeft" class="w-4 h-4" />
          </button>
          <template v-for="page in Math.min(totalPages, 5)" :key="page">
            <button
              v-if="page <= 3 || page === totalPages || page === currentPage"
              class="w-8 h-8 text-sm rounded border"
              :class="currentPage === page 
                ? 'bg-primary text-white border-primary' 
                : 'text-slate-600 border-slate-200 hover:border-primary'"
              @click="currentPage = page"
            >
              {{ page }}
            </button>
            <span v-else-if="page === 4" class="text-slate-400">...</span>
          </template>
          <span v-if="totalPages > 5" class="text-slate-400">...</span>
          <span v-if="totalPages > 5" class="text-sm text-slate-600">{{ totalPages }}</span>
          <button 
            class="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-50"
            :disabled="currentPage === totalPages"
            @click="currentPage++"
          >
            <Lucide icon="ChevronRight" class="w-4 h-4" />
          </button>
        </div>
        <select v-model="itemsPerPage" class="form-select form-select-sm w-28">
          <option v-for="opt in itemsPerPageOptions" :key="opt" :value="opt">{{ opt }} / page</option>
        </select>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Column Settings">
          <Lucide icon="Settings2" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="einvoiceStore.loading" class="text-center py-10">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin mx-auto text-primary" />
      <p class="mt-2 text-slate-500">Loading e-invoices...</p>
    </div>

    <!-- Error -->
    <Alert v-else-if="einvoiceStore.error" variant="soft-danger" class="mb-5">
      {{ einvoiceStore.error }}
    </Alert>

    <!-- Empty State -->
    <div v-else-if="filteredEInvoices.length === 0" class="text-center py-10">
      <Lucide icon="FileDigit" class="w-16 h-16 mx-auto text-slate-300" />
      <h3 class="mt-4 text-lg font-medium text-slate-600">No E-Invoices Found</h3>
      <p class="mt-2 text-slate-500">
        Create a new e-invoice or convert from an existing invoice.
      </p>
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto border border-slate-200 rounded-lg">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 border-b border-slate-200">
          <tr>
            <th class="w-10 px-4 py-3">
              <input 
                type="checkbox" 
                v-model="selectAll"
                class="form-check-input"
                @change="toggleSelectAll"
              />
            </th>
            <th class="px-4 py-3 text-left font-medium text-slate-600">
              <div class="flex items-center gap-1 cursor-pointer hover:text-slate-900">
                No.
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th class="px-4 py-3 text-left font-medium text-slate-600">
              <div class="flex items-center gap-1 cursor-pointer hover:text-slate-900">
                Date
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th class="px-4 py-3 text-left font-medium text-slate-600">
              <div class="flex items-center gap-1 cursor-pointer hover:text-slate-900">
                Customer
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th class="px-4 py-3 text-right font-medium text-slate-600">
              <div class="flex items-center justify-end gap-1 cursor-pointer hover:text-slate-900">
                Amount
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th class="px-4 py-3 text-right font-medium text-slate-600">
              <div class="flex items-center justify-end gap-1 cursor-pointer hover:text-slate-900">
                Balance
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th class="px-4 py-3 text-left font-medium text-slate-600">Status</th>
            <th class="px-4 py-3 text-center font-medium text-slate-600">Action</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr 
            v-for="einvoice in paginatedEInvoices" 
            :key="einvoice.id"
            class="hover:bg-slate-50"
          >
            <td class="px-4 py-3">
              <input 
                type="checkbox" 
                class="form-check-input"
                :checked="selectedItems.includes(einvoice.id)"
                @change="toggleSelectItem(einvoice.id)"
              />
            </td>
            <td class="px-4 py-3 font-medium text-slate-700">
              {{ einvoice.einvoice_number || '-' }}
            </td>
            <td class="px-4 py-3 text-slate-600">
              {{ formatDate(einvoice.issue_date) }}
            </td>
            <td class="px-4 py-3">
              <a 
                href="#" 
                class="text-primary hover:underline flex items-center gap-1"
                @click.prevent="viewEInvoice(einvoice.id)"
              >
                {{ einvoice.buyer_name || einvoice.customer?.company_name || '-' }}
                <Lucide icon="ExternalLink" class="w-3 h-3" />
              </a>
            </td>
            <td class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-medium text-slate-700">{{ formatNumber(einvoice.total_payable) }}</span>
            </td>
            <td class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-medium" :class="getBalance(einvoice) > 0 ? 'text-slate-700' : 'text-slate-400'">
                {{ formatNumber(getBalance(einvoice)) }}
              </span>
            </td>
            <td class="px-4 py-3">
              <span
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium"
                :class="getPaymentStatusClass(einvoice)"
              >
                {{ getPaymentStatusLabel(einvoice) }}
                <Lucide v-if="getPaymentStatusLabel(einvoice) === 'Coming Due'" icon="ChevronDown" class="w-3 h-3" />
              </span>
            </td>
            <td class="px-4 py-3">
              <div class="flex items-center justify-center gap-2">
                <button
                  class="p-1 text-slate-400 hover:text-primary"
                  title="Email"
                >
                  <Lucide icon="Mail" class="w-4 h-4" />
                </button>
                <button
                  class="p-1 text-slate-400 hover:text-primary"
                  title="Attachment"
                >
                  <Lucide icon="Paperclip" class="w-4 h-4" />
                </button>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  class="px-3"
                  @click="viewEInvoice(einvoice.id)"
                >
                  View
                </Button>
                <div class="relative group">
                  <button class="p-1 text-slate-400 hover:text-slate-600">
                    <Lucide icon="MoreHorizontal" class="w-4 h-4" />
                  </button>
                  <!-- Dropdown menu -->
                  <div class="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                    <button
                      v-if="einvoice.status === 'draft'"
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2"
                      @click="editEInvoice(einvoice.id)"
                    >
                      <Lucide icon="Pencil" class="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      v-if="einvoice.status === 'draft'"
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2 text-emerald-600"
                      @click="submitEInvoice(einvoice.id)"
                    >
                      <Lucide icon="Send" class="w-4 h-4" />
                      Submit to LHDN
                    </button>
                    <button
                      v-if="einvoice.status === 'draft' || einvoice.status === 'valid'"
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2 text-amber-600"
                      @click="cancelEInvoice(einvoice.id)"
                    >
                      <Lucide icon="XCircle" class="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      v-if="einvoice.status === 'draft'"
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2 text-red-600"
                      @click="deleteEInvoice(einvoice.id)"
                    >
                      <Lucide icon="Trash2" class="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
        <!-- Footer Totals -->
        <tfoot class="bg-slate-50 border-t border-slate-200">
          <tr>
            <td colspan="4" class="px-4 py-3"></td>
            <td class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-semibold text-slate-700">{{ formatNumber(totalAmount) }}</span>
            </td>
            <td class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-semibold text-slate-700">{{ formatNumber(totalBalance) }}</span>
            </td>
            <td colspan="2"></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Bottom Pagination -->
    <div class="flex items-center justify-between mt-4">
      <!-- Bulk Actions -->
      <div class="flex items-center gap-2">
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Print">
          <Lucide icon="Printer" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Email">
          <Lucide icon="Mail" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Export">
          <Lucide icon="Download" class="w-4 h-4" />
        </button>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Delete">
          <Lucide icon="Trash2" class="w-4 h-4" />
        </button>
      </div>

      <!-- Pagination -->
      <div class="flex items-center gap-4">
        <span class="text-sm text-slate-500">
          {{ (currentPage - 1) * itemsPerPage + 1 }}-{{ Math.min(currentPage * itemsPerPage, filteredEInvoices.length) }} of {{ filteredEInvoices.length }} items
        </span>
        <div class="flex items-center gap-1">
          <button 
            class="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-50"
            :disabled="currentPage === 1"
            @click="currentPage--"
          >
            <Lucide icon="ChevronLeft" class="w-4 h-4" />
          </button>
          <template v-for="page in Math.min(totalPages, 5)" :key="page">
            <button
              v-if="page <= 3 || page === totalPages || page === currentPage"
              class="w-8 h-8 text-sm rounded border"
              :class="currentPage === page 
                ? 'bg-primary text-white border-primary' 
                : 'text-slate-600 border-slate-200 hover:border-primary'"
              @click="currentPage = page"
            >
              {{ page }}
            </button>
            <span v-else-if="page === 4" class="text-slate-400">...</span>
          </template>
          <span v-if="totalPages > 5" class="text-slate-400">...</span>
          <span v-if="totalPages > 5" class="text-sm text-slate-600">{{ totalPages }}</span>
          <button 
            class="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-50"
            :disabled="currentPage === totalPages"
            @click="currentPage++"
          >
            <Lucide icon="ChevronRight" class="w-4 h-4" />
          </button>
        </div>
        <select v-model="itemsPerPage" class="form-select form-select-sm w-28">
          <option v-for="opt in itemsPerPageOptions" :key="opt" :value="opt">{{ opt }} / page</option>
        </select>
        <button class="p-2 text-slate-400 hover:text-slate-600 border border-slate-200 rounded" title="Column Settings">
          <Lucide icon="Settings2" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Convert Modal -->
    <div
      v-if="showConvertModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      @click.self="showConvertModal = false"
    >
      <div class="bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6">
        <h3 class="text-lg font-medium mb-4">Convert Invoice to E-Invoice</h3>

        <Alert v-if="convertError" variant="soft-danger" class="mb-4">
          {{ convertError }}
        </Alert>

        <div class="mb-4">
          <label class="form-label">Select Invoice</label>
          <select v-model="selectedInvoiceId" class="form-select">
            <option value="">-- Select an Invoice --</option>
            <option
              v-for="invoice in documentsStore.documents"
              :key="invoice.id"
              :value="invoice.id"
            >
              {{ invoice.document_number }} - {{ invoice.customer?.company_name || 'N/A' }}
              ({{ formatCurrency(invoice.total_amount) }})
            </option>
          </select>
        </div>

        <div class="flex justify-end gap-2">
          <Button variant="outline-secondary" @click="showConvertModal = false">
            Cancel
          </Button>
          <Button
            variant="primary"
            :disabled="einvoiceStore.loading"
            @click="convertToEInvoice"
          >
            {{ einvoiceStore.loading ? "Converting..." : "Convert" }}
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
