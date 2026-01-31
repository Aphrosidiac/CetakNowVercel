<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useDocumentsStore, type DocumentType, type DocumentStatus } from "@/stores/documents";
import { useCustomersStore } from "@/stores/customers";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const router = useRouter();
const documentsStore = useDocumentsStore();
const customersStore = useCustomersStore();

// Get document type from route
const documentType = computed<DocumentType>(() => {
  const type = route.meta.documentType as DocumentType;
  return type || "invoice";
});

const pageTitle = computed(() => documentsStore.getDocumentTypeLabel(documentType.value) + "s");

// Tab filter
type TabFilter = "all" | "outstanding" | "coming_due" | "overdue" | "partially_paid" | "paid";
const activeTab = ref<TabFilter>("all");

// Filters
const searchQuery = ref("");
const customerFilter = ref("");
const startDate = ref("");
const endDate = ref("");
const showMoreFilters = ref(false);
const statusFilter = ref<DocumentStatus | "">("");

// Custom dropdown states - using global dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();

const customerDropdownId = "documents-customer";
const statusDropdownId = "documents-status";
const itemsPerPageTopDropdownId = "documents-items-per-page-top";
const itemsPerPageBottomDropdownId = "documents-items-per-page-bottom";
const columnSettingsDropdownId = "documents-column-settings";

const customerDropdownRef = ref<HTMLElement | null>(null);
const statusDropdownRef = ref<HTMLElement | null>(null);
const itemsPerPageTopDropdownRef = ref<HTMLElement | null>(null);
const itemsPerPageBottomDropdownRef = ref<HTMLElement | null>(null);

// Computed dropdown open states
const showCustomerDropdown = computed(() => isDropdownOpen(customerDropdownId));
const showStatusDropdown = computed(() => isDropdownOpen(statusDropdownId));
const showItemsPerPageTopDropdown = computed(() => isDropdownOpen(itemsPerPageTopDropdownId));
const showItemsPerPageBottomDropdown = computed(() => isDropdownOpen(itemsPerPageBottomDropdownId));
const showColumnSettings = computed(() => isDropdownOpen(columnSettingsDropdownId));

// Toggle functions
const toggleCustomerDropdown = () => {
  if (showCustomerDropdown.value) {
    closeDropdown(customerDropdownId);
  } else {
    openDropdown(customerDropdownId);
  }
};

const toggleStatusDropdown = () => {
  if (showStatusDropdown.value) {
    closeDropdown(statusDropdownId);
  } else {
    openDropdown(statusDropdownId);
  }
};

const toggleItemsPerPageTopDropdown = () => {
  if (showItemsPerPageTopDropdown.value) {
    closeDropdown(itemsPerPageTopDropdownId);
  } else {
    openDropdown(itemsPerPageTopDropdownId);
  }
};

const toggleItemsPerPageBottomDropdown = () => {
  if (showItemsPerPageBottomDropdown.value) {
    closeDropdown(itemsPerPageBottomDropdownId);
  } else {
    openDropdown(itemsPerPageBottomDropdownId);
  }
};

const toggleColumnSettings = () => {
  if (showColumnSettings.value) {
    closeDropdown(columnSettingsDropdownId);
  } else {
    openDropdown(columnSettingsDropdownId);
  }
};

// Get selected customer name
const selectedCustomerName = computed(() => {
  if (!customerFilter.value) return "All";
  const customer = customersStore.customers.find(c => c.id === customerFilter.value);
  return customer?.company_name || "All";
});

// Get selected status name
const selectedStatusName = computed(() => {
  if (!statusFilter.value) return "All Status";
  const labels: Record<string, string> = {
    outstanding: "Outstanding",
    coming_due: "Coming Due",
    overdue: "Overdue",
    partial: "Partially Paid",
    paid: "Paid",
    draft: "Draft",
    pending: "Pending",
    approved: "Approved",
    sent: "Sent",
    cancelled: "Cancelled",
    completed: "Completed",
  };
  return labels[statusFilter.value] || statusFilter.value.charAt(0).toUpperCase() + statusFilter.value.slice(1);
});

// Selection
const selectedItems = ref<string[]>([]);
const selectAll = ref(false);

// Modal
const showDeleteModal = ref(false);
const deletingDocId = ref<string | null>(null);

const formSuccess = ref("");
const formError = ref("");

// Pagination
const currentPage = ref(1);
const itemsPerPage = ref(30);
const itemsPerPageOptions = [10, 20, 30, 50, 100];

// Column customization
const columnSettingsRef = ref<HTMLElement | null>(null);

interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  disabled?: boolean; // Some columns cannot be hidden
}

const defaultColumns: ColumnConfig[] = [
  { key: "checkbox", label: "Checkbox", visible: true, disabled: true },
  { key: "document_number", label: "No.", visible: true, disabled: true },
  { key: "issue_date", label: "Date", visible: true },
  { key: "customer", label: "Customer", visible: true },
  { key: "reference_number", label: "Reference No.", visible: false },
  { key: "due_date", label: "Due Date", visible: false },
  { key: "total_amount", label: "Amount", visible: true },
  { key: "balance", label: "Balance", visible: true },
  { key: "status", label: "Status", visible: true },
  { key: "salesperson", label: "Salesperson", visible: false },
  { key: "created_at", label: "Created At", visible: false },
  { key: "action", label: "Action", visible: true, disabled: true },
];

// Load saved column settings from localStorage
const getStorageKey = () => `document_columns_${documentType.value}`;

const loadColumnSettings = (): ColumnConfig[] => {
  try {
    const saved = localStorage.getItem(getStorageKey());
    if (saved) {
      const parsed = JSON.parse(saved) as ColumnConfig[];
      // Merge with defaults to handle new columns
      return defaultColumns.map(col => {
        const savedCol = parsed.find(p => p.key === col.key);
        return savedCol ? { ...col, visible: savedCol.visible } : col;
      });
    }
  } catch (e) {
    console.error("Failed to load column settings:", e);
  }
  return [...defaultColumns];
};

const columns = ref<ColumnConfig[]>(loadColumnSettings());

const saveColumnSettings = () => {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(columns.value));
  } catch (e) {
    console.error("Failed to save column settings:", e);
  }
};

const toggleColumn = (key: string) => {
  const col = columns.value.find(c => c.key === key);
  if (col && !col.disabled) {
    col.visible = !col.visible;
    saveColumnSettings();
  }
};

const toggleAllColumns = (visible: boolean) => {
  columns.value.forEach(col => {
    if (!col.disabled) {
      col.visible = visible;
    }
  });
  saveColumnSettings();
};

const isColumnVisible = (key: string) => {
  const col = columns.value.find(c => c.key === key);
  return col?.visible ?? true;
};

const allColumnsVisible = computed(() => 
  columns.value.filter(c => !c.disabled).every(c => c.visible)
);

// Close dropdowns when clicking outside
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node;
  if (columnSettingsRef.value && !columnSettingsRef.value.contains(target)) {
    closeDropdown(columnSettingsDropdownId);
  }
  if (customerDropdownRef.value && !customerDropdownRef.value.contains(target)) {
    closeDropdown(customerDropdownId);
  }
  if (statusDropdownRef.value && !statusDropdownRef.value.contains(target)) {
    closeDropdown(statusDropdownId);
  }
  if (itemsPerPageTopDropdownRef.value && !itemsPerPageTopDropdownRef.value.contains(target)) {
    closeDropdown(itemsPerPageTopDropdownId);
  }
  if (itemsPerPageBottomDropdownRef.value && !itemsPerPageBottomDropdownRef.value.contains(target)) {
    closeDropdown(itemsPerPageBottomDropdownId);
  }
};

// Select customer from dropdown
const selectCustomer = (id: string) => {
  customerFilter.value = id;
  closeDropdown(customerDropdownId);
};

// Select status from dropdown
const selectStatus = (status: DocumentStatus | "") => {
  statusFilter.value = status;
  closeDropdown(statusDropdownId);
};

// Select items per page from dropdown (works for both top and bottom)
const selectItemsPerPageTop = (count: number) => {
  itemsPerPage.value = count;
  closeDropdown(itemsPerPageTopDropdownId);
};

const selectItemsPerPageBottom = (count: number) => {
  itemsPerPage.value = count;
  closeDropdown(itemsPerPageBottomDropdownId);
};

// Reload column settings when document type changes
watch(documentType, () => {
  columns.value = loadColumnSettings();
});

// Sorting
type SortField = "document_number" | "company_name" | "contact_person" | "issue_date" | "due_date" | "total_amount" | "status";
type SortOrder = "asc" | "desc";
const sortField = ref<SortField>("issue_date");
const sortOrder = ref<SortOrder>("desc");

const toggleSort = (field: SortField) => {
  if (sortField.value === field) {
    sortOrder.value = sortOrder.value === "asc" ? "desc" : "asc";
  } else {
    sortField.value = field;
    sortOrder.value = "asc";
  }
};

const getSortIcon = (field: SortField) => {
  if (sortField.value !== field) return "ArrowUpDown";
  return sortOrder.value === "asc" ? "ArrowUp" : "ArrowDown";
};

// Helper to check if date is coming due (within 7 days but not yet overdue)
const isComingDue = (dueDate: string) => {
  const due = new Date(dueDate);
  due.setHours(23, 59, 59, 999); // End of due date
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Start of today
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  // Coming due: due date is in the future but within 7 days
  return diffDays > 0 && diffDays <= 7;
};

// Helper to check if date is overdue (due date has passed or is today)
const isOverdue = (dueDate: string) => {
  const due = new Date(dueDate);
  due.setHours(23, 59, 59, 999); // End of due date
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Start of today
  return due < today;
};

// Get balance (total - paid)
const getBalance = (doc: { total_amount: number; amount_paid?: number }) => {
  return doc.total_amount - (doc.amount_paid || 0);
};

// Check if invoice is fully paid
const isFullyPaid = (doc: { total_amount: number; amount_paid?: number; status: string }) => {
  const balance = getBalance(doc);
  return balance <= 0 || doc.status === "paid";
};

// Check if invoice is partially paid (has payment but not fully paid)
const isPartiallyPaid = (doc: { total_amount: number; amount_paid?: number; status: string }) => {
  const amountPaid = (doc as any).amount_paid || 0;
  const balance = getBalance(doc);
  return amountPaid > 0 && balance > 0;
};

// Filtered and sorted documents
const filteredDocuments = computed(() => {
  let result = [...documentsStore.documents];

  // Tab filter (for invoices)
  if (documentType.value === "invoice" && activeTab.value !== "all") {
    result = result.filter((doc) => {
      const dueDate = doc.due_date || doc.issue_date;
      const docWithPayment = doc as { total_amount: number; amount_paid?: number; status: string };
      
      switch (activeTab.value) {
        case "outstanding":
          // Outstanding = Overdue + Coming Due (unpaid invoices that are overdue or coming due)
          if (isFullyPaid(docWithPayment)) return false;
          return isOverdue(dueDate) || isComingDue(dueDate);
        case "coming_due":
          // Coming Due = Invoice that will be overdue soon (within 7 days, not yet overdue)
          if (isFullyPaid(docWithPayment)) return false;
          return isComingDue(dueDate);
        case "overdue":
          // Overdue = Invoice that has reached or passed the due date
          if (isFullyPaid(docWithPayment)) return false;
          return isOverdue(dueDate);
        case "partially_paid":
          // Partially Paid = Has at least 1 payment but not fully paid
          return isPartiallyPaid(docWithPayment);
        case "paid":
          // Paid = Invoice that is fully paid
          return isFullyPaid(docWithPayment);
        default:
          return true;
      }
    });
  }

  // Search filter - search in document number, company name, contact person
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (doc) =>
        doc.document_number?.toLowerCase().includes(query) ||
        doc.reference_number?.toLowerCase().includes(query) ||
        doc.customer?.company_name?.toLowerCase().includes(query) ||
        doc.customer?.contact_person?.toLowerCase().includes(query)
    );
  }

  // Customer filter
  if (customerFilter.value) {
    result = result.filter((doc) => doc.customer_id === customerFilter.value);
  }

  // Date range filter
  if (startDate.value) {
    result = result.filter((doc) => new Date(doc.issue_date) >= new Date(startDate.value));
  }
  if (endDate.value) {
    result = result.filter((doc) => new Date(doc.issue_date) <= new Date(endDate.value));
  }

  // Status filter
  if (statusFilter.value) {
    result = result.filter((doc) => doc.status === statusFilter.value);
  }

  // Sort
  result.sort((a, b) => {
    let aVal: any;
    let bVal: any;

    switch (sortField.value) {
      case "document_number":
        aVal = a.document_number || "";
        bVal = b.document_number || "";
        break;
      case "company_name":
        aVal = a.customer?.company_name || "";
        bVal = b.customer?.company_name || "";
        break;
      case "contact_person":
        aVal = a.customer?.contact_person || "";
        bVal = b.customer?.contact_person || "";
        break;
      case "issue_date":
        aVal = new Date(a.issue_date).getTime();
        bVal = new Date(b.issue_date).getTime();
        break;
      case "due_date":
        aVal = a.due_date ? new Date(a.due_date).getTime() : 0;
        bVal = b.due_date ? new Date(b.due_date).getTime() : 0;
        break;
      case "total_amount":
        aVal = a.total_amount || 0;
        bVal = b.total_amount || 0;
        break;
      case "status":
        aVal = a.status || "";
        bVal = b.status || "";
        break;
      default:
        aVal = "";
        bVal = "";
    }

    if (typeof aVal === "string") {
      const comparison = aVal.localeCompare(bVal);
      return sortOrder.value === "asc" ? comparison : -comparison;
    } else {
      return sortOrder.value === "asc" ? aVal - bVal : bVal - aVal;
    }
  });

  return result;
});

// Paginated documents
const paginatedDocuments = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value;
  return filteredDocuments.value.slice(start, start + itemsPerPage.value);
});

const totalPages = computed(() => Math.ceil(filteredDocuments.value.length / itemsPerPage.value));

// Totals for footer
const totalAmount = computed(() => filteredDocuments.value.reduce((sum, doc) => sum + doc.total_amount, 0));
const totalBalance = computed(() => filteredDocuments.value.reduce((sum, doc) => {
  return sum + getBalance(doc as { total_amount: number; amount_paid?: number });
}, 0));

// Selection handlers
const toggleSelectAll = () => {
  if (selectAll.value) {
    selectedItems.value = paginatedDocuments.value.map((doc) => doc.id);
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
  selectAll.value = selectedItems.value.length === paginatedDocuments.value.length;
};

// Reset page when filters change
watch([activeTab, searchQuery, customerFilter, startDate, endDate, statusFilter, itemsPerPage], () => {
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
  statusFilter.value = "";
};

// Refresh data - force re-fetch from server
const refreshData = async () => {
  await documentsStore.fetchDocuments(documentType.value, undefined, 1, 10, undefined, true);
};

// Get payment status label
const getPaymentStatusLabel = (doc: { total_amount: number; amount_paid?: number; due_date?: string; issue_date: string; status: string }) => {
  if (doc.status === "paid") return "Paid";
  const balance = getBalance(doc);
  const dueDate = doc.due_date || doc.issue_date;
  
  if (balance <= 0) return "Paid";
  if (isOverdue(dueDate)) return "Overdue";
  if (isComingDue(dueDate)) return "Coming Due";
  return "Outstanding";
};

// Get payment status class
const getPaymentStatusClass = (doc: { total_amount: number; amount_paid?: number; due_date?: string; issue_date: string; status: string }) => {
  const label = getPaymentStatusLabel(doc);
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

// Status options based on document type
const statusOptions = computed(() => {
  if (documentType.value === "invoice") {
    // Invoice uses payment-based statuses
    return ["outstanding", "coming_due", "overdue", "partial", "paid"] as DocumentStatus[];
  } else if (documentType.value === "quotation") {
    return ["draft", "pending", "approved", "sent", "cancelled"] as DocumentStatus[];
  } else if (documentType.value === "delivery_order") {
    return ["draft", "pending", "approved", "completed", "cancelled"] as DocumentStatus[];
  }
  // Default for other document types
  return ["draft", "pending", "approved", "cancelled"] as DocumentStatus[];
});

// Status label mapping for display
const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    outstanding: "Outstanding",
    coming_due: "Coming Due",
    overdue: "Overdue",
    partial: "Partially Paid",
    paid: "Paid",
    draft: "Draft",
    pending: "Pending",
    approved: "Approved",
    sent: "Sent",
    cancelled: "Cancelled",
    completed: "Completed",
  };
  return labels[status] || status.charAt(0).toUpperCase() + status.slice(1).replace("_", " ");
};

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to browser tab to ensure fresh data
    await documentsStore.fetchDocuments(documentType.value, undefined, 1, 10, undefined, true);
  }
};

onMounted(async () => {
  // Fetch documents (store handles caching internally)
  await documentsStore.fetchDocuments(documentType.value);
  
  // Fetch customers (store handles caching internally)
  await customersStore.fetchCustomers();
  
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
  // Listen for click outside column settings
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  // Clean up event listeners
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  document.removeEventListener("click", handleClickOutside);
});

watch(documentType, async () => {
  // Fetch documents for new type (store handles caching internally)
  await documentsStore.fetchDocuments(documentType.value);
});

const handleSearch = async () => {
  await documentsStore.fetchDocuments(
    documentType.value,
    statusFilter.value || undefined,
    1,
    documentsStore.pageSize,
    searchQuery.value || undefined
  );
};

const handlePageChange = async (page: number) => {
  await documentsStore.fetchDocuments(
    documentType.value,
    statusFilter.value || undefined,
    page,
    documentsStore.pageSize,
    searchQuery.value || undefined
  );
};

const handleStatusChange = async (id: string, status: DocumentStatus) => {
  const { error } = await documentsStore.updateDocumentStatus(id, status);
  if (error) {
    formError.value = error;
    setTimeout(() => (formError.value = ""), 3000);
  } else {
    formSuccess.value = "Status updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const confirmDelete = (id: string) => {
  deletingDocId.value = id;
  showDeleteModal.value = true;
};

const handleDelete = async () => {
  if (!deletingDocId.value) return;
  
  const { error } = await documentsStore.deleteDocument(deletingDocId.value);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Document deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  showDeleteModal.value = false;
};

const viewDocument = (docNumber: string) => {
  router.push({ name: `${documentType.value}-view`, params: { id: docNumber } });
};

const editDocument = (docNumber: string) => {
  router.push({ name: `${documentType.value}-edit`, params: { id: docNumber } });
};

const createDocument = () => {
  router.push({ name: `${documentType.value}-create` });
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

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};
</script>

<template>
  <div class="p-5">
    <!-- Page Header -->
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium text-slate-800">{{ pageTitle }}</h2>
      <Button variant="primary" @click="createDocument">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        New {{ documentsStore.getDocumentTypeLabel(documentType) }}
      </Button>
    </div>

    <!-- Alerts -->
    <Alert v-if="formSuccess" variant="soft-success" class="mb-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>
    <Alert v-if="formError" variant="soft-danger" class="mb-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
    </Alert>

    <!-- Tabs (only for invoices) -->
    <div v-if="documentType === 'invoice'" class="flex items-center gap-6 border-b border-slate-200 mb-5">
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
        <div class="flex items-center border border-slate-300 rounded-md bg-white">
          <input
            v-model="startDate"
            type="date"
            class="px-3 py-2 text-sm border-0 bg-transparent focus:ring-0 focus:outline-none w-32 text-slate-700"
            placeholder="Start date"
          />
          <span class="text-slate-400 px-1">→</span>
          <input
            v-model="endDate"
            type="date"
            class="px-3 py-2 text-sm border-0 bg-transparent focus:ring-0 focus:outline-none w-32 text-slate-700"
            placeholder="End date"
          />
        </div>
      </div>

      <!-- Search -->
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Search</span>
        <div class="relative">
          <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            class="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:ring-1 focus:ring-primary focus:border-primary w-40 text-slate-700 placeholder:text-slate-400"
            placeholder="Search..."
          />
        </div>
      </div>

      <!-- Customer -->
      <div class="flex items-center gap-2">
        <span class="text-sm text-slate-600 font-medium">Customer</span>
        <div class="relative" ref="customerDropdownRef">
          <button 
            type="button"
            class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
            style="border: 1px solid #cbd5e1 !important;"
            @click.stop="toggleCustomerDropdown"
          >
            <span class="truncate">{{ selectedCustomerName }}</span>
            <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </button>
          <!-- Custom Dropdown Panel -->
          <div 
            v-if="showCustomerDropdown" 
            class="absolute left-0 top-full mt-1 w-56 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto custom-scrollbar"
          >
            <div 
              class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
              :class="{ 'bg-primary/10 text-primary': customerFilter === '' }"
              @click="selectCustomer('')"
            >
              All
            </div>
            <div 
              v-for="customer in customersStore.customers" 
              :key="customer.id"
              class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
              :class="{ 'bg-primary/10 text-primary': customerFilter === customer.id }"
              @click="selectCustomer(customer.id)"
            >
              {{ customer.company_name }}
            </div>
          </div>
        </div>
      </div>

      <!-- Refresh Button -->
      <button 
        class="p-2 border border-slate-300 text-slate-500 rounded-md hover:bg-slate-50 transition-colors" 
        title="Refresh" 
        @click="refreshData"
        :disabled="documentsStore.loading"
      >
        <Lucide icon="RotateCcw" class="w-4 h-4" :class="{ 'animate-spin': documentsStore.loading }" />
      </button>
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
          {{ (currentPage - 1) * itemsPerPage + 1 }}-{{ Math.min(currentPage * itemsPerPage, filteredDocuments.length) }} of {{ filteredDocuments.length }} items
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
        <div class="relative" ref="itemsPerPageTopDropdownRef">
          <button 
            type="button"
            class="pl-3 pr-8 py-1.5 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left"
            style="border: 1px solid #cbd5e1 !important;"
            @click.stop="toggleItemsPerPageTopDropdown"
          >
            {{ itemsPerPage }} / page
            <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </button>
          <!-- Custom Dropdown Panel -->
          <div 
            v-if="showItemsPerPageTopDropdown" 
            class="absolute right-0 top-full mt-1 w-32 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto custom-scrollbar"
          >
            <div 
              v-for="opt in itemsPerPageOptions" 
              :key="opt"
              class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
              :class="{ 'bg-primary/10 text-primary': itemsPerPage === opt }"
              @click="selectItemsPerPageTop(opt)"
            >
              {{ opt }} / page
            </div>
          </div>
        </div>
        <!-- Column Settings Dropdown -->
        <div class="relative" ref="columnSettingsRef">
          <button 
            class="p-2 border border-slate-300 text-slate-500 rounded-md hover:bg-slate-50 transition-colors" 
            title="Column Settings"
            @click.stop="toggleColumnSettings"
          >
            <Lucide icon="Settings2" class="w-4 h-4" />
          </button>
          <!-- Dropdown Panel -->
          <div 
            v-if="showColumnSettings" 
            class="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-lg shadow-lg z-50"
          >
            <div class="p-3 border-b border-slate-200">
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-slate-700">Select Columns</span>
                <button 
                  class="text-xs text-slate-400 hover:text-slate-600"
                  @click="closeDropdown(columnSettingsDropdownId)"
                >
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </div>
            <div class="p-2">
              <label class="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 rounded cursor-pointer">
                <input 
                  type="checkbox" 
                  class="form-check-input"
                  :checked="allColumnsVisible"
                  @change="toggleAllColumns(!allColumnsVisible)"
                />
                <span class="text-sm font-medium text-primary">View All Columns</span>
              </label>
            </div>
            <div class="border-t border-slate-100 max-h-64 overflow-y-auto">
              <div class="p-2 space-y-0.5">
                <label 
                  v-for="col in columns.filter(c => c.key !== 'checkbox')" 
                  :key="col.key"
                  class="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 rounded cursor-pointer"
                  :class="{ 'opacity-50': col.disabled }"
                >
                  <input 
                    type="checkbox" 
                    class="form-check-input"
                    :checked="col.visible"
                    :disabled="col.disabled"
                    @change="toggleColumn(col.key)"
                  />
                  <span class="text-sm text-slate-600">{{ col.label }}</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading - only show if loading AND no data to display -->
    <div v-if="documentsStore.loading && paginatedDocuments.length === 0" class="text-center py-10">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin mx-auto text-primary" />
      <p class="mt-2 text-slate-500">Loading...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="!documentsStore.loading && filteredDocuments.length === 0" class="text-center py-10">
      <Lucide icon="FileText" class="w-16 h-16 mx-auto text-slate-300" />
      <h3 class="mt-4 text-lg font-medium text-slate-600">No {{ pageTitle }} Found</h3>
      <p class="mt-2 text-slate-500">
        Create a new {{ documentsStore.getDocumentTypeLabel(documentType).toLowerCase() }} to get started.
      </p>
      <Button variant="primary" class="mt-4" @click="createDocument">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        New {{ documentsStore.getDocumentTypeLabel(documentType) }}
      </Button>
    </div>

    <!-- Table -->
    <div v-else class="border border-slate-200 rounded-lg">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 border-b border-slate-200">
          <tr>
            <th v-if="isColumnVisible('checkbox')" class="w-10 px-4 py-3">
              <input 
                type="checkbox" 
                v-model="selectAll"
                class="form-check-input"
                @change="toggleSelectAll"
              />
            </th>
            <th v-if="isColumnVisible('document_number')" class="px-4 py-3 text-left font-medium text-slate-600 cursor-pointer hover:text-slate-900" @click="toggleSort('document_number')">
              <div class="flex items-center gap-1">
                No.
                <Lucide :icon="getSortIcon('document_number')" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('issue_date')" class="px-4 py-3 text-left font-medium text-slate-600 cursor-pointer hover:text-slate-900" @click="toggleSort('issue_date')">
              <div class="flex items-center gap-1">
                Date
                <Lucide :icon="getSortIcon('issue_date')" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('customer')" class="px-4 py-3 text-left font-medium text-slate-600 cursor-pointer hover:text-slate-900" @click="toggleSort('company_name')">
              <div class="flex items-center gap-1">
                Customer
                <Lucide :icon="getSortIcon('company_name')" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('reference_number')" class="px-4 py-3 text-left font-medium text-slate-600">
              <div class="flex items-center gap-1">
                Reference No.
              </div>
            </th>
            <th v-if="isColumnVisible('due_date')" class="px-4 py-3 text-left font-medium text-slate-600 cursor-pointer hover:text-slate-900" @click="toggleSort('due_date')">
              <div class="flex items-center gap-1">
                Due Date
                <Lucide :icon="getSortIcon('due_date')" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('total_amount')" class="px-4 py-3 text-right font-medium text-slate-600 cursor-pointer hover:text-slate-900" @click="toggleSort('total_amount')">
              <div class="flex items-center justify-end gap-1">
                Amount
                <Lucide :icon="getSortIcon('total_amount')" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('balance') && documentType === 'invoice'" class="px-4 py-3 text-right font-medium text-slate-600">
              <div class="flex items-center justify-end gap-1">
                Balance
                <Lucide icon="ArrowUpDown" class="w-3 h-3" />
              </div>
            </th>
            <th v-if="isColumnVisible('status')" class="px-4 py-3 text-left font-medium text-slate-600">Status</th>
            <th v-if="isColumnVisible('salesperson')" class="px-4 py-3 text-left font-medium text-slate-600">Salesperson</th>
            <th v-if="isColumnVisible('created_at')" class="px-4 py-3 text-left font-medium text-slate-600">Created At</th>
            <th v-if="isColumnVisible('action')" class="px-4 py-3 text-center font-medium text-slate-600">Action</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr 
            v-for="doc in paginatedDocuments" 
            :key="doc.id"
            class="hover:bg-slate-50"
          >
            <td v-if="isColumnVisible('checkbox')" class="px-4 py-3">
              <input 
                type="checkbox" 
                class="form-check-input"
                :checked="selectedItems.includes(doc.id)"
                @change="toggleSelectItem(doc.id)"
              />
            </td>
            <td v-if="isColumnVisible('document_number')" class="px-4 py-3 font-medium text-slate-700">
              {{ doc.document_number }}
            </td>
            <td v-if="isColumnVisible('issue_date')" class="px-4 py-3 text-slate-600">
              {{ formatDate(doc.issue_date) }}
            </td>
            <td v-if="isColumnVisible('customer')" class="px-4 py-3">
              <a 
                href="#" 
                class="text-primary hover:underline flex items-center gap-1"
                @click.prevent="viewDocument(doc.document_number)"
              >
                {{ doc.customer?.company_name || '-' }}
                <Lucide icon="ExternalLink" class="w-3 h-3" />
              </a>
            </td>
            <td v-if="isColumnVisible('reference_number')" class="px-4 py-3 text-slate-600">
              {{ doc.reference_number || '-' }}
            </td>
            <td v-if="isColumnVisible('due_date')" class="px-4 py-3 text-slate-600">
              {{ doc.due_date ? formatDate(doc.due_date) : '-' }}
            </td>
            <td v-if="isColumnVisible('total_amount')" class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-medium text-slate-700">{{ formatNumber(doc.total_amount) }}</span>
            </td>
            <td v-if="isColumnVisible('balance') && documentType === 'invoice'" class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-medium" :class="getBalance(doc as any) > 0 ? 'text-slate-700' : 'text-slate-400'">
                {{ formatNumber(getBalance(doc as any)) }}
              </span>
            </td>
            <td v-if="isColumnVisible('status')" class="px-4 py-3">
              <span
                v-if="documentType === 'invoice'"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium"
                :class="getPaymentStatusClass(doc as any)"
              >
                {{ getPaymentStatusLabel(doc as any) }}
                <Lucide v-if="getPaymentStatusLabel(doc as any) === 'Coming Due'" icon="ChevronDown" class="w-3 h-3" />
              </span>
              <span
                v-else
                class="px-2 py-0.5 rounded text-xs font-medium"
                :class="documentsStore.getStatusColor(doc.status)"
              >
                {{ doc.status.charAt(0).toUpperCase() + doc.status.slice(1) }}
              </span>
            </td>
            <td v-if="isColumnVisible('salesperson')" class="px-4 py-3 text-slate-600">
              {{ doc.salesperson ? `${doc.salesperson.first_name} ${doc.salesperson.last_name}` : '-' }}
            </td>
            <td v-if="isColumnVisible('created_at')" class="px-4 py-3 text-slate-600">
              {{ formatDate(doc.created_at) }}
            </td>
            <td v-if="isColumnVisible('action')" class="px-4 py-3">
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
                  @click="viewDocument(doc.document_number)"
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
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2"
                      @click="editDocument(doc.document_number)"
                    >
                      <Lucide icon="Pencil" class="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2"
                      @click="viewDocument(doc.document_number)"
                    >
                      <Lucide icon="Eye" class="w-4 h-4" />
                      View
                    </button>
                    <button
                      class="w-full px-4 py-2 text-left text-sm hover:bg-slate-50 flex items-center gap-2 text-red-600"
                      @click="confirmDelete(doc.id)"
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
        <!-- Footer Totals (for invoices) -->
        <tfoot v-if="documentType === 'invoice' && (isColumnVisible('total_amount') || isColumnVisible('balance'))" class="bg-slate-50 border-t border-slate-200">
          <tr>
            <td v-if="isColumnVisible('checkbox')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('document_number')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('issue_date')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('customer')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('reference_number')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('due_date')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('total_amount')" class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-semibold text-slate-700">{{ formatNumber(totalAmount) }}</span>
            </td>
            <td v-if="isColumnVisible('balance')" class="px-4 py-3 text-right">
              <span class="text-slate-500">RM</span>
              <span class="ml-2 font-semibold text-slate-700">{{ formatNumber(totalBalance) }}</span>
            </td>
            <td v-if="isColumnVisible('status')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('created_at')" class="px-4 py-3"></td>
            <td v-if="isColumnVisible('action')" class="px-4 py-3"></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Bottom Pagination -->
    <div v-if="filteredDocuments.length > 0" class="flex items-center justify-between mt-4">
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
          {{ (currentPage - 1) * itemsPerPage + 1 }}-{{ Math.min(currentPage * itemsPerPage, filteredDocuments.length) }} of {{ filteredDocuments.length }} items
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
        <div class="relative" ref="itemsPerPageBottomDropdownRef">
          <button 
            type="button"
            class="pl-3 pr-8 py-1.5 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left"
            style="border: 1px solid #cbd5e1 !important;"
            @click.stop="toggleItemsPerPageBottomDropdown"
          >
            {{ itemsPerPage }} / page
            <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </button>
          <!-- Custom Dropdown Panel -->
          <div 
            v-if="showItemsPerPageBottomDropdown" 
            class="absolute right-0 bottom-full mb-1 w-32 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-64 overflow-y-auto custom-scrollbar"
          >
            <div 
              v-for="opt in itemsPerPageOptions" 
              :key="opt"
              class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
              :class="{ 'bg-primary/10 text-primary': itemsPerPage === opt }"
              @click="selectItemsPerPageBottom(opt)"
            >
              {{ opt }} / page
            </div>
          </div>
        </div>
        <button 
          class="p-2 text-slate-500 rounded-md hover:bg-slate-50 transition-colors" 
          style="border: 1px solid #cbd5e1 !important;"
          title="Column Settings"
          @click.stop="toggleColumnSettings"
        >
          <Lucide icon="Settings2" class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- Delete Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showDeleteModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto">
          <div class="fixed inset-0 bg-black/60" @click="showDeleteModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete Document?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete this document? This action cannot be undone.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
              <Button variant="danger" :disabled="documentsStore.loading" @click="handleDelete">
                {{ documentsStore.loading ? 'Deleting...' : 'Delete' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* Custom scrollbar for dropdown panels */
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 3px;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>
