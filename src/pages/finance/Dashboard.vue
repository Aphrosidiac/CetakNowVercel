<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import { useExpensesStore } from "@/stores/expenses";
import { usePayrollStore } from "@/stores/payroll";
import { useStaffClaimsStore } from "@/stores/staffClaims";
import { usePaymentFollowupsStore } from "@/stores/paymentFollowups";
import { useCashBookStore } from "@/stores/cashBook";
import { useStockItemsStore } from "@/stores/stockItems";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import type { LucideProps } from "@/components/Base/Lucide/Lucide.vue";

const router = useRouter();
const bankAccountsStore = useBankAccountsStore();
const expensesStore = useExpensesStore();
const payrollStore = usePayrollStore();
const staffClaimsStore = useStaffClaimsStore();
const paymentFollowupsStore = usePaymentFollowupsStore();
const cashBookStore = useCashBookStore();
const stockStore = useStockItemsStore();

const loading = ref(true);

const currentMonth = new Date().getMonth() + 1;
const currentYear = new Date().getFullYear();

onMounted(async () => {
  try {
    await Promise.all([
      bankAccountsStore.fetchAccounts(),
      expensesStore.fetchExpenses(),
      payrollStore.fetchPayrolls({ month: currentMonth, year: currentYear }),
      staffClaimsStore.fetchClaims(),
      paymentFollowupsStore.fetchFollowups(),
      cashBookStore.fetchEntries({
        startDate: `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`,
      }),
      stockStore.fetchStockItems(),
    ]);
  } catch (err) {
    console.error("Error loading finance dashboard:", err);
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

const stats = computed<Array<{ title: string; value: string; icon: LucideProps["icon"]; color: string; route: string }>>(() => [
  {
    title: "Total Bank Balance",
    value: formatCurrency(bankAccountsStore.totalBalance),
    icon: "Landmark" as const,
    color: "bg-primary",
    route: "finance_bank_accounts",
  },
  {
    title: "Monthly Income",
    value: formatCurrency(cashBookStore.totalIncome),
    icon: "TrendingUp" as const,
    color: "bg-success",
    route: "finance_cash_book",
  },
  {
    title: "Monthly Expenses",
    value: formatCurrency(cashBookStore.totalExpense),
    icon: "TrendingDown" as const,
    color: "bg-danger",
    route: "finance_cash_book",
  },
  {
    title: "Net Balance",
    value: formatCurrency(cashBookStore.netBalance),
    icon: "Scale" as const,
    color: cashBookStore.netBalance >= 0 ? "bg-success" : "bg-danger",
    route: "finance_cash_book",
  },
]);

const pendingItems = computed<Array<{ title: string; count: number; amount: string; icon: LucideProps["icon"]; route: string }>>(() => [
  {
    title: "Pending Expenses",
    count: expensesStore.pendingExpenses.length,
    amount: formatCurrency(expensesStore.totalPending),
    icon: "Receipt" as const,
    route: "finance_expenses",
  },
  {
    title: "Pending Payroll",
    count: payrollStore.pendingPayrolls.length,
    amount: formatCurrency(payrollStore.totalPendingAmount),
    icon: "Wallet" as const,
    route: "finance_payroll",
  },
  {
    title: "Pending Staff Claims",
    count: staffClaimsStore.pendingClaims.length,
    amount: formatCurrency(staffClaimsStore.totalPending),
    icon: "Hand" as const,
    route: "finance_staff_claims",
  },
]);

const overduePayments = computed(() => paymentFollowupsStore.overdueFollowups);
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Finance Dashboard</h2>
      <div class="flex gap-2">
        <Button variant="primary" @click="router.push({ name: 'finance_reports' })">
          <Lucide icon="BarChart3" class="w-4 h-4 mr-2" />
          View Reports
        </Button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else>
      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-5">
        <div
          v-for="stat in stats"
          :key="stat.title"
          class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow"
          @click="router.push({ name: stat.route })"
        >
          <div class="flex items-center">
            <div :class="[stat.color, 'w-12 h-12 rounded-full flex items-center justify-center']">
              <Lucide :icon="stat.icon" class="w-6 h-6 text-white" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">{{ stat.title }}</div>
              <div class="text-xl font-bold mt-1">{{ stat.value }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Pending Items -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="Clock" class="w-5 h-5 mr-2 text-warning" />
            Pending Approvals & Payments
          </h3>
          <div class="space-y-3">
            <div
              v-for="item in pendingItems"
              :key="item.title"
              class="flex items-center justify-between p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors"
              @click="router.push({ name: item.route })"
            >
              <div class="flex items-center">
                <div class="w-10 h-10 rounded-full bg-warning/20 flex items-center justify-center">
                  <Lucide :icon="item.icon" class="w-5 h-5 text-warning" />
                </div>
                <div class="ml-3">
                  <div class="font-medium">{{ item.title }}</div>
                  <div class="text-sm text-slate-500">{{ item.count }} items</div>
                </div>
              </div>
              <div class="text-right">
                <div class="font-bold text-warning">{{ item.amount }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Overdue Payments -->
        <div class="intro-y box p-5">
          <h3 class="font-medium text-lg mb-4 flex items-center">
            <Lucide icon="AlertTriangle" class="w-5 h-5 mr-2 text-danger" />
            Overdue Payments ({{ overduePayments.length }})
          </h3>
          <div v-if="overduePayments.length === 0" class="text-center py-8 text-slate-500">
            <Lucide icon="CheckCircle" class="w-12 h-12 mx-auto mb-2 text-success" />
            <p>No overdue payments</p>
          </div>
          <div v-else class="space-y-3 max-h-64 overflow-auto">
            <div
              v-for="payment in overduePayments.slice(0, 5)"
              :key="payment.id"
              class="flex items-center justify-between p-3 bg-red-50 rounded-lg"
            >
              <div>
                <div class="font-medium">{{ payment.party_name || "Unknown" }}</div>
                <div class="text-sm text-slate-500">{{ payment.reference_number }}</div>
                <div class="text-xs text-danger">Due: {{ payment.due_date }}</div>
              </div>
              <div class="text-right">
                <div class="font-bold text-danger">
                  {{ formatCurrency(Number(payment.amount_due) - Number(payment.amount_paid)) }}
                </div>
              </div>
            </div>
            <Button
              v-if="overduePayments.length > 5"
              variant="outline-secondary"
              class="w-full"
              @click="router.push({ name: 'finance_payment_followup' })"
            >
              View All ({{ overduePayments.length }})
            </Button>
          </div>
        </div>
      </div>

      <!-- Low Stock Alert -->
      <div v-if="stockStore.lowStockItems.length > 0" class="intro-y box p-5 border-l-4 border-yellow-500">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center text-yellow-600 font-medium">
            <Lucide icon="Package" class="w-5 h-5 mr-2" />
            Low Stock Alert ({{ stockStore.lowStockItems.length }} items)
          </div>
          <Button
            variant="outline-warning"
            size="sm"
            @click="router.push({ name: 'stock_management' })"
          >
            View All
          </Button>
        </div>
        <div class="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <span
            v-for="item in stockStore.lowStockItems.slice(0, 8)"
            :key="item.id"
            class="flex items-center bg-yellow-50 px-2 py-1 rounded"
          >
            <span
              :class="[
                'w-2 h-2 rounded-full mr-2',
                item.status === 'out_of_stock' ? 'bg-red-500' : 'bg-yellow-500'
              ]"
            ></span>
            {{ item.item_name }} ({{ item.quantity }} {{ item.unit }})
          </span>
          <span v-if="stockStore.lowStockItems.length > 8" class="text-slate-500 italic flex items-center">
            +{{ stockStore.lowStockItems.length - 8 }} more...
          </span>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="intro-y box p-5">
        <h3 class="font-medium text-lg mb-4">Quick Actions</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_purchase_order_create' })"
          >
            <Lucide icon="Plus" class="w-6 h-6 mb-2" />
            <span class="text-xs">New PO</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_expenses' })"
          >
            <Lucide icon="Receipt" class="w-6 h-6 mb-2" />
            <span class="text-xs">Add Expense</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_payroll' })"
          >
            <Lucide icon="Wallet" class="w-6 h-6 mb-2" />
            <span class="text-xs">Process Payroll</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_cash_book' })"
          >
            <Lucide icon="BookOpen" class="w-6 h-6 mb-2" />
            <span class="text-xs">Cash Entry</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_credit_notes' })"
          >
            <Lucide icon="RotateCcw" class="w-6 h-6 mb-2" />
            <span class="text-xs">Credit Note</span>
          </Button>
          <Button
            variant="outline-primary"
            class="flex flex-col items-center py-4 h-auto"
            @click="router.push({ name: 'finance_bank_statements' })"
          >
            <Lucide icon="FileSpreadsheet" class="w-6 h-6 mb-2" />
            <span class="text-xs">Bank Statement</span>
          </Button>
        </div>
      </div>

      <!-- Bank Accounts Summary -->
      <div class="intro-y box p-5 mt-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-medium text-lg">Bank Accounts</h3>
          <Button variant="outline-secondary" size="sm" @click="router.push({ name: 'finance_bank_accounts' })">
            Manage
          </Button>
        </div>
        <div v-if="bankAccountsStore.activeAccounts.length === 0" class="text-center py-8 text-slate-500">
          <Lucide icon="CreditCard" class="w-12 h-12 mx-auto mb-2" />
          <p>No bank accounts configured</p>
          <Button variant="primary" size="sm" class="mt-2" @click="router.push({ name: 'finance_bank_accounts' })">
            Add Bank Account
          </Button>
        </div>
        <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div
            v-for="account in bankAccountsStore.activeAccounts"
            :key="account.id"
            class="p-4 border border-slate-200 rounded-lg"
          >
            <div class="flex items-center justify-between mb-2">
              <span class="font-medium">{{ account.bank_name }}</span>
              <span class="text-xs px-2 py-1 bg-slate-100 rounded">{{ account.account_type }}</span>
            </div>
            <div class="text-sm text-slate-500 mb-2">{{ account.account_number }}</div>
            <div class="text-xl font-bold" :class="account.current_balance >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(account.current_balance) }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
