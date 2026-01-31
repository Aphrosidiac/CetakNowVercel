<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useSalesStore } from "@/stores/sales";
import { usePosSettingsStore } from "@/stores/posSettings";
import { FormInput } from "@/components/Base/Form";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import { supabase } from "@/lib/supabase";

const salesStore = useSalesStore();
const posSettings = usePosSettingsStore();

type SummaryPeriod = "daily" | "monthly" | "all_time";

const loading = ref(true);
const activePeriod = ref<SummaryPeriod>("daily");
const selectedDate = ref(new Date().toISOString().split("T")[0]);
const selectedMonth = ref(new Date().toISOString().slice(0, 7)); // YYYY-MM
const summary = ref<{
  date: string;
  transaction_count: number;
  total_sales: number;
  total_tax: number;
  total_discount: number;
  cash_total: number;
  card_total: number;
  ewallet_total: number;
  bank_transfer_total: number;
} | null>(null);

const periodTitle = computed(() => {
  switch (activePeriod.value) {
    case "daily":
      return formatDate(selectedDate.value);
    case "monthly":
      return formatMonth(selectedMonth.value);
    case "all_time":
      return "All Time";
  }
});

const periodSubtitle = computed(() => {
  switch (activePeriod.value) {
    case "daily":
      return "Daily Sales Report";
    case "monthly":
      return "Monthly Sales Report";
    case "all_time":
      return "Complete Sales Report";
  }
});

onMounted(async () => {
  try {
    await posSettings.fetchSettings();
    await loadSummary();
  } catch (err) {
    console.error("Error loading daily summary:", err);
  } finally {
    loading.value = false;
  }
});

const loadSummary = async () => {
  loading.value = true;
  try {
    if (activePeriod.value === "daily") {
      summary.value = await salesStore.getDailySummary(selectedDate.value);
    } else if (activePeriod.value === "monthly") {
      summary.value = await getMonthlySummary(selectedMonth.value);
    } else {
      summary.value = await getAllTimeSummary();
    }
  } catch (err) {
    console.error("Error loading summary:", err);
  } finally {
    loading.value = false;
  }
};

const getMonthlySummary = async (month: string) => {
  try {
    const startDate = `${month}-01`;
    const endDate = new Date(new Date(month).getFullYear(), new Date(month).getMonth() + 1, 0)
      .toISOString()
      .split("T")[0];

    const { data, error } = await supabase
      .from("sales_transactions")
      .select("*")
      .gte("created_at", startDate + "T00:00:00")
      .lte("created_at", endDate + "T23:59:59")
      .eq("transaction_status", "completed");

    if (error) throw error;

    const transactions = data || [];
    
    return {
      date: month,
      transaction_count: transactions.length,
      total_sales: transactions.reduce((sum, t) => sum + t.total_amount, 0),
      total_tax: transactions.reduce((sum, t) => sum + t.tax_amount, 0),
      total_discount: transactions.reduce((sum, t) => sum + t.discount_amount, 0),
      cash_total: transactions
        .filter(t => t.payment_method === "cash")
        .reduce((sum, t) => sum + t.total_amount, 0),
      card_total: transactions
        .filter(t => t.payment_method === "card")
        .reduce((sum, t) => sum + t.total_amount, 0),
      ewallet_total: transactions
        .filter(t => t.payment_method === "ewallet")
        .reduce((sum, t) => sum + t.total_amount, 0),
      bank_transfer_total: transactions
        .filter(t => t.payment_method === "bank_transfer")
        .reduce((sum, t) => sum + t.total_amount, 0),
    };
  } catch (err) {
    console.error("Error getting monthly summary:", err);
    return null;
  }
};

const getAllTimeSummary = async () => {
  try {
    const { data, error } = await supabase
      .from("sales_transactions")
      .select("*")
      .eq("transaction_status", "completed");

    if (error) throw error;

    const transactions = data || [];
    
    return {
      date: "all_time",
      transaction_count: transactions.length,
      total_sales: transactions.reduce((sum, t) => sum + t.total_amount, 0),
      total_tax: transactions.reduce((sum, t) => sum + t.tax_amount, 0),
      total_discount: transactions.reduce((sum, t) => sum + t.discount_amount, 0),
      cash_total: transactions
        .filter(t => t.payment_method === "cash")
        .reduce((sum, t) => sum + t.total_amount, 0),
      card_total: transactions
        .filter(t => t.payment_method === "card")
        .reduce((sum, t) => sum + t.total_amount, 0),
      ewallet_total: transactions
        .filter(t => t.payment_method === "ewallet")
        .reduce((sum, t) => sum + t.total_amount, 0),
      bank_transfer_total: transactions
        .filter(t => t.payment_method === "bank_transfer")
        .reduce((sum, t) => sum + t.total_amount, 0),
    };
  } catch (err) {
    console.error("Error getting all time summary:", err);
    return null;
  }
};

const setPeriod = (period: SummaryPeriod) => {
  activePeriod.value = period;
  loadSummary();
};

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString("en-MY", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatMonth = (monthStr: string) => {
  return new Date(monthStr + "-01").toLocaleDateString("en-MY", {
    month: "long",
    year: "numeric",
  });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center justify-between">
      <h2 class="text-lg font-medium">Summary</h2>
    </div>

    <!-- Period Tabs -->
    <div class="intro-y box p-5 mt-5">
      <div class="flex flex-wrap gap-2 mb-4">
        <Button
          :variant="activePeriod === 'daily' ? 'primary' : 'outline-secondary'"
          @click="setPeriod('daily')"
        >
          Daily
        </Button>
        <Button
          :variant="activePeriod === 'monthly' ? 'primary' : 'outline-secondary'"
          @click="setPeriod('monthly')"
        >
          Monthly
        </Button>
        <Button
          :variant="activePeriod === 'all_time' ? 'primary' : 'outline-secondary'"
          @click="setPeriod('all_time')"
        >
          All Time
        </Button>
      </div>

      <!-- Date/Month Selector -->
      <div v-if="activePeriod === 'daily'" class="flex items-center gap-2">
        <span class="text-sm text-slate-600">Date:</span>
        <FormInput
          v-model="selectedDate"
          type="date"
          class="w-40"
          @change="loadSummary"
        />
      </div>
      <div v-else-if="activePeriod === 'monthly'" class="flex items-center gap-2">
        <span class="text-sm text-slate-600">Month:</span>
        <FormInput
          v-model="selectedMonth"
          type="month"
          class="w-40"
          @change="loadSummary"
        />
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Content -->
    <div v-else-if="summary" class="mt-5">
      <!-- Period Header -->
      <div class="intro-y box p-5 text-center">
        <div class="text-2xl font-bold">{{ periodTitle }}</div>
        <div class="text-slate-500 mt-1">{{ periodSubtitle }}</div>
      </div>

      <!-- Main Stats -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mt-5">
        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <Lucide icon="Receipt" class="w-6 h-6 text-primary" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Transactions</div>
              <div class="text-2xl font-bold">{{ summary.transaction_count }}</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <Lucide icon="DollarSign" class="w-6 h-6 text-green-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Total Sales</div>
              <div class="text-2xl font-bold text-green-600">
                {{ posSettings.formatCurrency(summary.total_sales) }}
              </div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
              <Lucide icon="Percent" class="w-6 h-6 text-blue-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Total Tax</div>
              <div class="text-2xl font-bold text-blue-600">
                {{ posSettings.formatCurrency(summary.total_tax) }}
              </div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
              <Lucide icon="Tag" class="w-6 h-6 text-orange-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Total Discounts</div>
              <div class="text-2xl font-bold text-orange-600">
                {{ posSettings.formatCurrency(summary.total_discount) }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Payment Breakdown -->
      <div class="intro-y box p-5 mt-5">
        <h3 class="font-medium mb-4">Payment Method Breakdown</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="p-4 bg-slate-50 rounded-lg">
            <div class="flex items-center gap-3">
              <Lucide icon="Banknote" class="w-8 h-8 text-green-600" />
              <div>
                <div class="text-sm text-slate-500">Cash</div>
                <div class="text-xl font-bold">
                  {{ posSettings.formatCurrency(summary.cash_total) }}
                </div>
              </div>
            </div>
          </div>

          <div class="p-4 bg-slate-50 rounded-lg">
            <div class="flex items-center gap-3">
              <Lucide icon="CreditCard" class="w-8 h-8 text-blue-600" />
              <div>
                <div class="text-sm text-slate-500">Card</div>
                <div class="text-xl font-bold">
                  {{ posSettings.formatCurrency(summary.card_total) }}
                </div>
              </div>
            </div>
          </div>

          <div class="p-4 bg-slate-50 rounded-lg">
            <div class="flex items-center gap-3">
              <Lucide icon="Smartphone" class="w-8 h-8 text-purple-600" />
              <div>
                <div class="text-sm text-slate-500">E-Wallet</div>
                <div class="text-xl font-bold">
                  {{ posSettings.formatCurrency(summary.ewallet_total) }}
                </div>
              </div>
            </div>
          </div>

          <div class="p-4 bg-slate-50 rounded-lg">
            <div class="flex items-center gap-3">
              <Lucide icon="Building" class="w-8 h-8 text-slate-600" />
              <div>
                <div class="text-sm text-slate-500">Bank Transfer</div>
                <div class="text-xl font-bold">
                  {{ posSettings.formatCurrency(summary.bank_transfer_total) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Net Sales Calculation -->
      <div class="intro-y box p-5 mt-5">
        <h3 class="font-medium mb-4">Net Sales Calculation</h3>
        <div class="max-w-md">
          <div class="flex justify-between py-2 border-b border-slate-200">
            <span class="text-slate-600">Gross Sales</span>
            <span class="font-medium">{{ posSettings.formatCurrency(summary.total_sales + summary.total_discount) }}</span>
          </div>
          <div class="flex justify-between py-2 border-b border-slate-200 text-orange-600">
            <span>Less: Discounts</span>
            <span>-{{ posSettings.formatCurrency(summary.total_discount) }}</span>
          </div>
          <div class="flex justify-between py-2 border-b border-slate-200">
            <span class="text-slate-600">Net Sales (excl. tax)</span>
            <span class="font-medium">{{ posSettings.formatCurrency(summary.total_sales - summary.total_tax) }}</span>
          </div>
          <div class="flex justify-between py-2 border-b border-slate-200">
            <span class="text-slate-600">Tax Collected</span>
            <span class="font-medium">{{ posSettings.formatCurrency(summary.total_tax) }}</span>
          </div>
          <div class="flex justify-between py-3 text-lg font-bold">
            <span>Total Collected</span>
            <span class="text-primary">{{ posSettings.formatCurrency(summary.total_sales) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- No Data -->
    <div v-else class="intro-y box p-10 mt-5 text-center">
      <Lucide icon="FileX" class="w-16 h-16 mx-auto text-slate-300" />
      <div class="text-slate-500 mt-4">No sales data for this date</div>
    </div>
  </div>
</template>
