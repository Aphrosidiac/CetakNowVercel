<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useCashBookStore } from "@/stores/cashBook";
import { useExpensesStore } from "@/stores/expenses";
import { usePayrollStore } from "@/stores/payroll";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormLabel } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";

const cashBookStore = useCashBookStore();
const expensesStore = useExpensesStore();
const payrollStore = usePayrollStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;
const filterYear = ref(currentYear);
const filterMonth = ref(currentMonth);

const months = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

// Dropdown options
const monthOptions = months.map((m) => ({ value: m.value, label: m.label }));
const yearOptions = years.map((y) => ({ value: y, label: String(y) }));

onMounted(async () => {
  await loadData();
});

const loadData = async () => {
  loading.value = true;
  const startDate = `${filterYear.value}-${String(filterMonth.value).padStart(2, "0")}-01`;
  const endDate = new Date(filterYear.value, filterMonth.value, 0).toISOString().split("T")[0];

  try {
    await Promise.all([
      cashBookStore.fetchEntries({ startDate, endDate }),
      expensesStore.fetchExpenses({ startDate, endDate }),
      payrollStore.fetchPayrolls({ month: filterMonth.value, year: filterYear.value }),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading reports:", err);
  } finally {
    loading.value = false;
  }
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const incomeByCategory = computed(() => {
  const grouped: Record<string, number> = {};
  cashBookStore.incomeEntries.forEach((e) => {
    grouped[e.category] = (grouped[e.category] || 0) + Number(e.amount);
  });
  return Object.entries(grouped)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
});

const expenseByCategory = computed(() => {
  const grouped: Record<string, number> = {};
  cashBookStore.expenseEntries.forEach((e) => {
    grouped[e.category] = (grouped[e.category] || 0) + Number(e.amount);
  });
  return Object.entries(grouped)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
});

const totalPayroll = computed(() => {
  return payrollStore.payrolls.reduce((sum, p) => sum + Number(p.net_amount), 0);
});


const profitLoss = computed(() => {
  return cashBookStore.totalIncome - cashBookStore.totalExpense;
});

const getMonthName = (month: number) => {
  return months.find((m) => m.value === month)?.label || "";
};

const print = () => {
  window.print();
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Financial Reports</h2>
      <Button variant="outline-primary" @click="print">
        <Lucide icon="Printer" class="w-4 h-4 mr-2" />
        Print Report
      </Button>
    </div>

    <!-- Period Filter -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex items-center gap-4">
        <div>
          <FormLabel class="text-xs">Month</FormLabel>
          <CustomDropdown
            v-model="filterMonth"
            :options="monthOptions"
            placeholder="Select month"
            width="144px"
          />
        </div>
        <div>
          <FormLabel class="text-xs">Year</FormLabel>
          <CustomDropdown
            v-model="filterYear"
            :options="yearOptions"
            placeholder="Select year"
            width="112px"
          />
        </div>
        <div class="flex items-end">
          <Button variant="primary" @click="loadData">
            <Lucide icon="RefreshCw" class="w-4 h-4 mr-1" />
            Generate Report
          </Button>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else>
      <!-- Summary Header -->
      <div class="intro-y box p-5 mb-5">
        <h3 class="text-xl font-bold text-center mb-2">
          Financial Summary - {{ getMonthName(filterMonth) }} {{ filterYear }}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-5 mt-5">
          <div class="text-center p-4 bg-green-50 rounded-lg">
            <div class="text-sm text-slate-500">Total Income</div>
            <div class="text-2xl font-bold text-success">{{ formatCurrency(cashBookStore.totalIncome) }}</div>
          </div>
          <div class="text-center p-4 bg-red-50 rounded-lg">
            <div class="text-sm text-slate-500">Total Expenses</div>
            <div class="text-2xl font-bold text-danger">{{ formatCurrency(cashBookStore.totalExpense) }}</div>
          </div>
          <div class="text-center p-4 rounded-lg" :class="profitLoss >= 0 ? 'bg-green-50' : 'bg-red-50'">
            <div class="text-sm text-slate-500">Net Profit/Loss</div>
            <div class="text-2xl font-bold" :class="profitLoss >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(profitLoss) }}
            </div>
          </div>
          <div class="text-center p-4 bg-blue-50 rounded-lg">
            <div class="text-sm text-slate-500">Bank Balance</div>
            <div class="text-2xl font-bold text-primary">{{ formatCurrency(bankAccountsStore.totalBalance) }}</div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- Income Breakdown -->
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="TrendingUp" class="w-5 h-5 mr-2 text-success" />
            Income Breakdown
          </h3>
          <div v-if="incomeByCategory.length === 0" class="text-center py-8 text-slate-500">
            No income recorded
          </div>
          <div v-else class="space-y-3">
            <div
              v-for="item in incomeByCategory"
              :key="item.category"
              class="flex items-center justify-between"
            >
              <span>{{ item.category }}</span>
              <span class="font-medium text-success">{{ formatCurrency(item.amount) }}</span>
            </div>
            <div class="flex items-center justify-between pt-3 border-t border-slate-200 font-bold">
              <span>Total</span>
              <span class="text-success">{{ formatCurrency(cashBookStore.totalIncome) }}</span>
            </div>
          </div>
        </div>

        <!-- Expense Breakdown -->
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="TrendingDown" class="w-5 h-5 mr-2 text-danger" />
            Expense Breakdown
          </h3>
          <div v-if="expenseByCategory.length === 0" class="text-center py-8 text-slate-500">
            No expenses recorded
          </div>
          <div v-else class="space-y-3">
            <div
              v-for="item in expenseByCategory"
              :key="item.category"
              class="flex items-center justify-between"
            >
              <span>{{ item.category }}</span>
              <span class="font-medium text-danger">{{ formatCurrency(item.amount) }}</span>
            </div>
            <div class="flex items-center justify-between pt-3 border-t border-slate-200 font-bold">
              <span>Total</span>
              <span class="text-danger">{{ formatCurrency(cashBookStore.totalExpense) }}</span>
            </div>
          </div>
        </div>

        <!-- Payroll Summary -->
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="Wallet" class="w-5 h-5 mr-2 text-primary" />
            Payroll Summary
          </h3>
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <span>Total Employees</span>
              <span class="font-medium">{{ payrollStore.payrolls.length }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span>Pending Payment</span>
              <span class="font-medium text-warning">{{ payrollStore.pendingPayrolls.length }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span>Paid</span>
              <span class="font-medium text-success">{{ payrollStore.paidPayrolls.length }}</span>
            </div>
            <div class="flex items-center justify-between pt-3 border-t border-slate-200 font-bold">
              <span>Total Payroll</span>
              <span class="text-primary">{{ formatCurrency(totalPayroll) }}</span>
            </div>
          </div>
        </div>

      </div>

      <!-- Bank Accounts -->
      <div class="intro-y box p-5 mt-5">
        <h3 class="font-medium text-lg mb-4 flex items-center">
          <Lucide icon="Landmark" class="w-5 h-5 mr-2 text-primary" />
          Bank Account Balances
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            v-for="account in bankAccountsStore.activeAccounts"
            :key="account.id"
            class="p-4 border border-slate-200 rounded-lg"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="font-medium">{{ account.bank_name }}</span>
              <span class="text-xs px-2 py-1 bg-slate-100 rounded capitalize">{{ account.account_type }}</span>
            </div>
            <div class="text-sm text-slate-500">{{ account.account_number }}</div>
            <div class="text-xl font-bold mt-2" :class="account.current_balance >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(account.current_balance) }}
            </div>
          </div>
        </div>
        <div class="flex items-center justify-between mt-4 pt-4 border-t border-slate-200 font-bold text-lg">
          <span>Total Balance</span>
          <span class="text-primary">{{ formatCurrency(bankAccountsStore.totalBalance) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
