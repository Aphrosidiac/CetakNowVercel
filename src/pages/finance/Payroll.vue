<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { usePayrollStore, type Payroll, type PayrollItem } from "@/stores/payroll";
import { useUsersStore } from "@/stores/users";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const payrollStore = usePayrollStore();
const usersStore = useUsersStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showModal = ref(false);
const showPayModal = ref(false);
const showRefundModal = ref(false);
const selectedPayroll = ref<Payroll | null>(null);
const formError = ref("");
const formSuccess = ref("");

const currentMonth = new Date().getMonth() + 1;
const currentYear = new Date().getFullYear();
const filterMonth = ref(currentMonth);
const filterYear = ref(currentYear);

const formData = ref({
  user_id: "",
  period_month: currentMonth,
  period_year: currentYear,
  basic_salary: 0,
  allowances: [] as PayrollItem[],
  overtime: [] as PayrollItem[],
  bonuses: [] as PayrollItem[],
  deductions: [] as PayrollItem[],
});

const paymentData = ref({
  payment_date: new Date().toISOString().split("T")[0],
  payment_method: "bank_transfer",
  bank_account_id: "",
});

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

const userOptions = computed(() =>
  usersStore.users.map((u) => ({ value: u.id, label: `${u.first_name} ${u.last_name}` }))
);

const paymentMethodOptions = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cash", label: "Cash" },
];

const bankAccountOptions = computed(() =>
  bankAccountsStore.activeAccounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number} (${formatCurrency(Number(acc.current_balance))})`,
  }))
);

const selectedBankAccount = computed(() => {
  if (!paymentData.value.bank_account_id) return null;
  return bankAccountsStore.activeAccounts.find((acc) => acc.id === paymentData.value.bank_account_id);
});

const showBankAccountField = computed(() => paymentData.value.payment_method === "bank_transfer");

const filteredPayrolls = computed(() => {
  return payrollStore.getPayrollsByPeriod(filterMonth.value, filterYear.value);
});

onMounted(async () => {
  try {
    await Promise.all([
      payrollStore.fetchPayrolls({ month: filterMonth.value, year: filterYear.value }),
      usersStore.fetchUsers(),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading payroll:", err);
  } finally {
    loading.value = false;
  }
});

const loadPayrolls = async () => {
  loading.value = true;
  await payrollStore.fetchPayrolls({ month: filterMonth.value, year: filterYear.value });
  loading.value = false;
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const resetForm = () => {
  formData.value = {
    user_id: "",
    period_month: filterMonth.value,
    period_year: filterYear.value,
    basic_salary: 0,
    allowances: [],
    overtime: [],
    bonuses: [],
    deductions: [],
  };
  formError.value = "";
};

const openCreateModal = () => {
  resetForm();
  showModal.value = true;
};

const openPayModal = (payroll: Payroll) => {
  selectedPayroll.value = payroll;
  paymentData.value = {
    payment_date: new Date().toISOString().split("T")[0],
    payment_method: "bank_transfer",
    bank_account_id: "",
  };
  showPayModal.value = true;
};

const addItem = (type: "allowances" | "overtime" | "bonuses" | "deductions") => {
  formData.value[type].push({ type: "", amount: 0, description: "" });
};

const removeItem = (type: "allowances" | "overtime" | "bonuses" | "deductions", index: number) => {
  formData.value[type].splice(index, 1);
};

const totalAllowances = computed(() => formData.value.allowances.reduce((sum, a) => sum + Number(a.amount), 0));
const totalOvertime = computed(() => formData.value.overtime.reduce((sum, o) => sum + Number(o.amount), 0));
const totalBonuses = computed(() => formData.value.bonuses.reduce((sum, b) => sum + Number(b.amount), 0));
const totalDeductions = computed(() => formData.value.deductions.reduce((sum, d) => sum + Number(d.amount), 0));
const grossAmount = computed(() => Number(formData.value.basic_salary) + totalAllowances.value + totalOvertime.value + totalBonuses.value);
const netAmount = computed(() => grossAmount.value - totalDeductions.value);

const handleSubmit = async () => {
  if (!formData.value.user_id) {
    formError.value = "Please select an employee";
    return;
  }
  if (formData.value.basic_salary <= 0) {
    formError.value = "Basic salary must be greater than 0";
    return;
  }

  formError.value = "";

  const { error } = await payrollStore.createPayroll(formData.value);
  if (error) {
    formError.value = error;
  } else {
    showModal.value = false;
    formSuccess.value = "Payroll created successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handlePay = async () => {
  if (!selectedPayroll.value) return;

  // Validate bank account is selected for bank transfer
  if (paymentData.value.payment_method === "bank_transfer" && !paymentData.value.bank_account_id) {
    formError.value = "Please select a bank account for bank transfer";
    return;
  }

  formError.value = "";

  const { error } = await payrollStore.markAsPaid(
    selectedPayroll.value.id,
    paymentData.value.payment_date,
    paymentData.value.payment_method,
    paymentData.value.payment_method === "bank_transfer" ? paymentData.value.bank_account_id : undefined
  );

  if (error) {
    formError.value = error;
  } else {
    // Refresh bank accounts to show updated balance
    await bankAccountsStore.fetchAccounts();
    showPayModal.value = false;
    formSuccess.value = "Payroll marked as paid";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const openRefundModal = (payroll: Payroll) => {
  selectedPayroll.value = payroll;
  showRefundModal.value = true;
};

const handleRefund = async () => {
  if (!selectedPayroll.value) return;

  const { error } = await payrollStore.refundPayroll(selectedPayroll.value.id);
  
  if (error) {
    formError.value = error;
  } else {
    // Refresh bank accounts to show updated balance
    await bankAccountsStore.fetchAccounts();
    showRefundModal.value = false;
    formSuccess.value = "Payroll refunded successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    case "processing":
      return { bg: "bg-blue-100", text: "text-blue-700" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700" };
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Payroll</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Payroll
      </Button>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending Payment</div>
            <div class="text-xl font-bold text-warning">{{ formatCurrency(payrollStore.totalPendingAmount) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Paid This Period</div>
            <div class="text-xl font-bold text-success">{{ payrollStore.paidPayrolls.length }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
            <Lucide icon="Users" class="w-6 h-6 text-primary" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Employees</div>
            <div class="text-xl font-bold">{{ filteredPayrolls.length }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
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
          <Button variant="primary" @click="loadPayrolls">
            <Lucide icon="Search" class="w-4 h-4 mr-1" />
            Filter
          </Button>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Payroll Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Employee</th>
            <th class="px-5 py-4 font-medium text-right">Basic</th>
            <th class="px-5 py-4 font-medium text-right">Allowances</th>
            <th class="px-5 py-4 font-medium text-right">Overtime</th>
            <th class="px-5 py-4 font-medium text-right">Bonuses</th>
            <th class="px-5 py-4 font-medium text-right">Deductions</th>
            <th class="px-5 py-4 font-medium text-right">Net Pay</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredPayrolls.length === 0">
            <td colspan="9" class="px-5 py-10 text-center text-slate-500">
              No payroll records for this period
            </td>
          </tr>
          <tr
            v-for="payroll in filteredPayrolls"
            :key="payroll.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4">
              <div class="font-medium">
                {{ payroll.user?.first_name }} {{ payroll.user?.last_name }}
              </div>
              <div class="text-xs text-slate-500">{{ payroll.user?.email }}</div>
            </td>
            <td class="px-5 py-4 text-right">{{ formatCurrency(payroll.basic_salary) }}</td>
            <td class="px-5 py-4 text-right text-success">+{{ formatCurrency(payroll.total_allowances) }}</td>
            <td class="px-5 py-4 text-right text-success">+{{ formatCurrency(payroll.total_overtime || 0) }}</td>
            <td class="px-5 py-4 text-right text-success">+{{ formatCurrency(payroll.total_bonuses) }}</td>
            <td class="px-5 py-4 text-right text-danger">-{{ formatCurrency(payroll.total_deductions) }}</td>
            <td class="px-5 py-4 text-right font-bold">{{ formatCurrency(payroll.net_amount) }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getStatusBadge(payroll.payment_status).bg,
                  getStatusBadge(payroll.payment_status).text
                ]"
              >
                {{ payroll.payment_status }}
              </span>
            </td>
            <td class="px-5 py-4 text-center">
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="payroll.payment_status === 'pending'"
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Mark as Paid"
                  @click="openPayModal(payroll)"
                >
                  <Lucide icon="CreditCard" class="w-4 h-4" />
                </button>
                <button
                  v-if="payroll.payment_status === 'paid'"
                  type="button"
                  class="text-danger hover:text-danger/80"
                  title="Refund"
                  @click="openRefundModal(payroll)"
                >
                  <Lucide icon="RotateCcw" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-2xl max-h-[90vh] overflow-auto">
        <Dialog.Title class="text-lg font-medium">Add Payroll</Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div class="grid grid-cols-3 gap-4">
              <div class="col-span-3">
                <FormLabel>Employee *</FormLabel>
                <CustomDropdown
                  v-model="formData.user_id"
                  :options="userOptions"
                  placeholder="Select employee"
                  width="100%"
                  searchable
                />
              </div>
              <div>
                <FormLabel>Month</FormLabel>
                <CustomDropdown
                  v-model="formData.period_month"
                  :options="monthOptions"
                  placeholder="Select month"
                  width="100%"
                />
              </div>
              <div>
                <FormLabel>Year</FormLabel>
                <CustomDropdown
                  v-model="formData.period_year"
                  :options="yearOptions"
                  placeholder="Select year"
                  width="100%"
                />
              </div>
              <div>
                <FormLabel>Basic Salary *</FormLabel>
                <FormInput v-model.number="formData.basic_salary" type="number" step="0.01" />
              </div>
            </div>

            <!-- Allowances -->
            <div class="border-t pt-4">
              <div class="flex items-center justify-between mb-2">
                <FormLabel class="mb-0">Allowances</FormLabel>
                <button type="button" class="text-primary text-sm" @click="addItem('allowances')">+ Add</button>
              </div>
              <div v-for="(item, i) in formData.allowances" :key="i" class="flex gap-2 mb-2">
                <FormInput v-model="item.type" type="text" placeholder="Type" class="flex-1" />
                <FormInput v-model.number="item.amount" type="number" step="0.01" placeholder="Amount" class="w-32" />
                <button type="button" class="text-danger" @click="removeItem('allowances', i)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Overtime -->
            <div class="border-t pt-4">
              <div class="flex items-center justify-between mb-2">
                <FormLabel class="mb-0">Overtime</FormLabel>
                <button type="button" class="text-primary text-sm" @click="addItem('overtime')">+ Add</button>
              </div>
              <div v-for="(item, i) in formData.overtime" :key="i" class="flex gap-2 mb-2">
                <FormInput v-model="item.type" type="text" placeholder="Type" class="flex-1" />
                <FormInput v-model.number="item.amount" type="number" step="0.01" placeholder="Amount" class="w-32" />
                <button type="button" class="text-danger" @click="removeItem('overtime', i)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Bonuses -->
            <div class="border-t pt-4">
              <div class="flex items-center justify-between mb-2">
                <FormLabel class="mb-0">Bonuses</FormLabel>
                <button type="button" class="text-primary text-sm" @click="addItem('bonuses')">+ Add</button>
              </div>
              <div v-for="(item, i) in formData.bonuses" :key="i" class="flex gap-2 mb-2">
                <FormInput v-model="item.type" type="text" placeholder="Type" class="flex-1" />
                <FormInput v-model.number="item.amount" type="number" step="0.01" placeholder="Amount" class="w-32" />
                <button type="button" class="text-danger" @click="removeItem('bonuses', i)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Deductions -->
            <div class="border-t pt-4">
              <div class="flex items-center justify-between mb-2">
                <FormLabel class="mb-0">Deductions</FormLabel>
                <button type="button" class="text-primary text-sm" @click="addItem('deductions')">+ Add</button>
              </div>
              <div v-for="(item, i) in formData.deductions" :key="i" class="flex gap-2 mb-2">
                <FormInput v-model="item.type" type="text" placeholder="Type" class="flex-1" />
                <FormInput v-model.number="item.amount" type="number" step="0.01" placeholder="Amount" class="w-32" />
                <button type="button" class="text-danger" @click="removeItem('deductions', i)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Summary -->
            <div class="border-t pt-4 space-y-2">
              <div class="flex justify-between">
                <span>Basic Salary</span>
                <span>{{ formatCurrency(formData.basic_salary) }}</span>
              </div>
              <div class="flex justify-between text-success">
                <span>+ Allowances</span>
                <span>{{ formatCurrency(totalAllowances) }}</span>
              </div>
              <div class="flex justify-between text-success">
                <span>+ Overtime</span>
                <span>{{ formatCurrency(totalOvertime) }}</span>
              </div>
              <div class="flex justify-between text-success">
                <span>+ Bonuses</span>
                <span>{{ formatCurrency(totalBonuses) }}</span>
              </div>
              <div class="flex justify-between text-danger">
                <span>- Deductions</span>
                <span>{{ formatCurrency(totalDeductions) }}</span>
              </div>
              <div class="flex justify-between font-bold text-lg pt-2 border-t">
                <span>Net Pay</span>
                <span class="text-primary">{{ formatCurrency(netAmount) }}</span>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="payrollStore.loading">Create</Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Pay Modal -->
    <Dialog :open="showPayModal" @close="showPayModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Process Payment</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="text-center mb-4">
            <div class="text-2xl font-bold text-primary">
              {{ selectedPayroll ? formatCurrency(selectedPayroll.net_amount) : "" }}
            </div>
            <div class="text-slate-500">
              {{ selectedPayroll?.user?.first_name }} {{ selectedPayroll?.user?.last_name }}
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <FormLabel>Payment Date</FormLabel>
              <FormInput v-model="paymentData.payment_date" type="date" />
            </div>
            <div>
              <FormLabel>Payment Method</FormLabel>
              <CustomDropdown
                v-model="paymentData.payment_method"
                :options="paymentMethodOptions"
                placeholder="Select method"
                width="100%"
              />
            </div>
            <div v-if="showBankAccountField">
              <FormLabel>From Bank Account</FormLabel>
              <CustomDropdown
                v-model="paymentData.bank_account_id"
                :options="bankAccountOptions"
                placeholder="Select account"
                width="100%"
              />
              <div v-if="selectedBankAccount" class="mt-2 text-sm text-slate-500">
                Current Balance: <span class="font-medium text-primary">{{ formatCurrency(Number(selectedBankAccount.current_balance)) }}</span>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showPayModal = false">Cancel</Button>
          <Button variant="primary" @click="handlePay">Confirm Payment</Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Refund Confirmation Modal -->
    <Dialog :open="showRefundModal" @close="showRefundModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium flex items-center text-danger">
          <Lucide icon="AlertTriangle" class="w-5 h-5 mr-2" />
          Confirm Refund
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="text-center py-4">
            <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-danger/10 flex items-center justify-center">
              <Lucide icon="RotateCcw" class="w-8 h-8 text-danger" />
            </div>
            <p class="text-slate-600 mb-2">
              Are you sure you want to refund this payroll?
            </p>
            <p class="font-medium text-lg">
              {{ selectedPayroll?.user?.first_name }} {{ selectedPayroll?.user?.last_name }}
            </p>
            <p class="text-2xl font-bold text-danger mt-2">
              {{ selectedPayroll ? formatCurrency(selectedPayroll.net_amount) : '' }}
            </p>
            <p v-if="selectedPayroll?.payment_method === 'bank_transfer'" class="text-sm text-slate-500 mt-3">
              This amount will be added back to the bank account.
            </p>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-4">
          <Button variant="outline-secondary" @click="showRefundModal = false">Cancel</Button>
          <Button variant="danger" @click="handleRefund" :disabled="payrollStore.loading">
            <Lucide icon="RotateCcw" class="w-4 h-4 mr-2" />
            Confirm Refund
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
