<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { supabase } from "@/lib/supabase";
import { useStockItemsStore } from "@/stores/stockItems";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

interface StockTransaction {
  id: string;
  stock_item_id: string;
  transaction_type: "in" | "out" | "adjustment";
  quantity: number;
  previous_qty: number;
  new_qty: number;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  performed_by: string | null;
  created_at: string;
  stock_item?: {
    item_name: string;
    stock_code: string;
    unit: string;
  };
}

const stockStore = useStockItemsStore();

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();
const typeDropdownId = "stockhistory-type";
const showTypeDropdown = computed(() => isDropdownOpen(typeDropdownId));

const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

const typeOptions = [
  { value: "in", label: "Stock In" },
  { value: "out", label: "Stock Out" },
  { value: "adjustment", label: "Adjustment" },
];

const selectedTypeLabel = computed(() => {
  if (!filterType.value) return "All Types";
  const found = typeOptions.find(t => t.value === filterType.value);
  return found?.label || filterType.value;
});

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const transactions = ref<StockTransaction[]>([]);
const loading = ref(true);
const error = ref("");
const success = ref("");
const searchQuery = ref("");
const filterType = ref("");
const showClearModal = ref(false);

const filteredTransactions = computed(() => {
  let result = transactions.value;

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (t) =>
        t.stock_item?.item_name.toLowerCase().includes(query) ||
        t.stock_item?.stock_code.toLowerCase().includes(query) ||
        t.notes?.toLowerCase().includes(query)
    );
  }

  if (filterType.value) {
    result = result.filter((t) => t.transaction_type === filterType.value);
  }

  return result;
});

const transactionStats = computed(() => ({
  total: transactions.value.length,
  stockIn: transactions.value.filter((t) => t.transaction_type === "in").length,
  stockOut: transactions.value.filter((t) => t.transaction_type === "out").length,
  adjustments: transactions.value.filter((t) => t.transaction_type === "adjustment").length,
}));

onMounted(async () => {
  await fetchTransactions();
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const fetchTransactions = async () => {
  loading.value = true;
  error.value = "";

  try {
    const { data, error: fetchError } = await supabase
      .from("stock_transactions")
      .select(`
        *,
        stock_item:stock_items(item_name, stock_code, unit)
      `)
      .order("created_at", { ascending: false })
      .limit(500);

    if (fetchError) throw fetchError;
    transactions.value = data || [];
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : "Failed to fetch transactions";
  } finally {
    loading.value = false;
  }
};

const clearHistory = async () => {
  try {
    const { error: deleteError } = await supabase
      .from("stock_transactions")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000"); // Delete all

    if (deleteError) throw deleteError;

    transactions.value = [];
    showClearModal.value = false;
    success.value = "Stock history cleared successfully!";
    setTimeout(() => (success.value = ""), 3000);
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : "Failed to clear history";
  }
};

import type { LucideProps } from "@/components/Base/Lucide/Lucide.vue";

const getTypeConfig = (type: string): { label: string; color: string; icon: LucideProps["icon"] } => {
  switch (type) {
    case "in":
      return { label: "Stock In", color: "bg-green-100 text-green-600", icon: "ArrowDownCircle" };
    case "out":
      return { label: "Stock Out", color: "bg-red-100 text-red-600", icon: "ArrowUpCircle" };
    case "adjustment":
      return { label: "Adjustment", color: "bg-blue-100 text-blue-600", icon: "RefreshCw" };
    default:
      return { label: type, color: "bg-slate-100 text-slate-600", icon: "Circle" };
  }
};

const formatDate = (dateStr: string) => {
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
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Stock History</h2>
      <div class="w-full sm:w-auto flex gap-2 mt-4 sm:mt-0">
        <Button variant="outline-secondary" @click="fetchTransactions" :disabled="loading">
          <Lucide icon="RefreshCw" :class="['w-4 h-4 mr-2', { 'animate-spin': loading }]" />
          Refresh
        </Button>
        <Button
          variant="danger"
          @click="showClearModal = true"
          :disabled="transactions.length === 0"
        >
          <Lucide icon="Trash2" class="w-4 h-4 mr-2" />
          Clear History
        </Button>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
            <Lucide icon="History" class="w-6 h-6 text-primary" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ transactionStats.total }}</div>
            <div class="text-slate-500 text-sm">Total Records</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="ArrowDownCircle" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ transactionStats.stockIn }}</div>
            <div class="text-slate-500 text-sm">Stock In</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="ArrowUpCircle" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ transactionStats.stockOut }}</div>
            <div class="text-slate-500 text-sm">Stock Out</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="RefreshCw" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ transactionStats.adjustments }}</div>
            <div class="text-slate-500 text-sm">Adjustments</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Alerts -->
    <Alert v-if="success" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ success }}
    </Alert>
    <Alert v-if="error" variant="soft-danger" class="mt-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ error }}
    </Alert>

    <!-- Search & Filter -->
    <div class="intro-y mt-5 relative z-50">
      <div class="flex flex-wrap items-center gap-4">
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

        <!-- Type -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Type</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(typeDropdownId, showTypeDropdown)"
            >
              <span class="truncate">{{ selectedTypeLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showTypeDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterType === '' }"
                @click="filterType = ''; closeDropdown(typeDropdownId)"
              >
                All Types
              </div>
              <div 
                v-for="type in typeOptions" 
                :key="type.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterType === type.value }"
                @click="filterType = type.value; closeDropdown(typeDropdownId)"
              >
                {{ type.label }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Transactions Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Date/Time</th>
            <th class="px-5 py-3 font-medium">Stock Item</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Quantity</th>
            <th class="px-5 py-3 font-medium">Before</th>
            <th class="px-5 py-3 font-medium">After</th>
            <th class="px-5 py-3 font-medium">Notes</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="tx in filteredTransactions"
            :key="tx.id"
            class="border-b border-slate-200 dark:border-darkmode-400"
          >
            <td class="px-5 py-4 text-slate-500">
              {{ formatDate(tx.created_at) }}
            </td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ tx.stock_item?.item_name || "Unknown" }}</div>
              <div class="text-xs text-slate-500">{{ tx.stock_item?.stock_code }}</div>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1',
                  getTypeConfig(tx.transaction_type).color,
                ]"
              >
                <Lucide :icon="getTypeConfig(tx.transaction_type).icon" class="w-3 h-3" />
                {{ getTypeConfig(tx.transaction_type).label }}
              </span>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'font-medium',
                  tx.transaction_type === 'in' ? 'text-green-600' : 'text-red-600',
                ]"
              >
                {{ tx.transaction_type === 'in' ? '+' : '-' }}{{ tx.quantity }}
                {{ tx.stock_item?.unit }}
              </span>
            </td>
            <td class="px-5 py-4 text-slate-500">
              {{ tx.previous_qty }} {{ tx.stock_item?.unit }}
            </td>
            <td class="px-5 py-4 font-medium">
              {{ tx.new_qty }} {{ tx.stock_item?.unit }}
            </td>
            <td class="px-5 py-4 text-slate-500 max-w-xs truncate">
              {{ tx.notes || "-" }}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Loading State -->
      <div v-if="loading" class="p-10 text-center">
        <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
        <div class="mt-4 text-slate-500">Loading transactions...</div>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="filteredTransactions.length === 0"
        class="p-10 text-center"
      >
        <Lucide icon="History" class="w-12 h-12 mx-auto text-slate-300" />
        <div class="mt-4 text-slate-500">No transaction history found</div>
      </div>
    </div>

    <!-- Clear History Modal -->
    <Dialog
      :open="showClearModal"
      @close="showClearModal = false"
    >
      <Dialog.Panel>
        <div class="p-5 text-center">
          <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto mt-3 text-warning" />
          <div class="mt-5 text-3xl">Clear All History?</div>
          <div class="mt-2 text-slate-500">
            You are about to delete all {{ transactions.length }} transaction records.<br />
            This action cannot be undone.
          </div>
        </div>
        <div class="px-5 pb-8 text-center">
          <Button variant="outline-secondary" class="mr-2 w-24" @click="showClearModal = false">
            Cancel
          </Button>
          <Button variant="danger" class="w-32" @click="clearHistory">
            Clear History
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
