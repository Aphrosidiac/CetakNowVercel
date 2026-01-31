<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useExpensesStore, type Expense } from "@/stores/expenses";
import { useSuppliersStore } from "@/stores/suppliers";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const expensesStore = useExpensesStore();
const suppliersStore = useSuppliersStore();
const bankAccountsStore = useBankAccountsStore();
const authStore = useAuthStore();

const loading = ref(true);
const searchQuery = ref("");
const filterStatus = ref("");
const filterCategory = ref("");
const showModal = ref(false);
const showPayModal = ref(false);
const isEditing = ref(false);
const selectedExpense = ref<Expense | null>(null);
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  category_id: "",
  supplier_id: "",
  description: "",
  amount: 0,
  tax_amount: 0,
  total_amount: 0,
  payment_method: "bank_transfer",
  payment_date: "",
  bank_account_id: "",
  receipt_url: "",
  reference_number: "",
  notes: "",
});

const paymentData = ref({
  payment_date: new Date().toISOString().split("T")[0],
  payment_method: "bank_transfer",
  bank_account_id: "",
});

const statusOptions = [
  { value: "", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Rejected" },
];

const paymentMethods = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "credit_card", label: "Credit Card" },
  { value: "e_wallet", label: "E-Wallet" },
];

// Dropdown options
const categoryOptions = computed(() => [
  { value: "", label: "All Categories" },
  ...expensesStore.activeCategories.map((cat) => ({ value: cat.id, label: cat.name })),
]);

const categoryOptionsForForm = computed(() =>
  expensesStore.activeCategories.map((cat) => ({ value: cat.id, label: cat.name }))
);

const supplierOptions = computed(() =>
  suppliersStore.activeSuppliers.map((sup) => ({ value: sup.id, label: sup.supplier_name }))
);

const bankAccountOptions = computed(() =>
  bankAccountsStore.activeAccounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number} (${formatCurrency(Number(acc.current_balance))})`,
  }))
);

const filteredExpenses = computed(() => {
  let result = expensesStore.expenses;
  
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (e) =>
        e.expense_number.toLowerCase().includes(query) ||
        e.description.toLowerCase().includes(query)
    );
  }
  
  if (filterStatus.value) {
    result = result.filter((e) => e.status === filterStatus.value);
  }
  
  if (filterCategory.value) {
    result = result.filter((e) => e.category_id === filterCategory.value);
  }
  
  return result;
});

onMounted(async () => {
  try {
    await Promise.all([
      expensesStore.fetchExpenses(),
      expensesStore.fetchCategories(),
      suppliersStore.fetchSuppliers(),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading expenses:", err);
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

const getCategoryName = (categoryId: string | null) => {
  if (!categoryId) return "-";
  const category = expensesStore.categories.find((c) => c.id === categoryId);
  return category?.name || "-";
};

const getSupplierName = (supplierId: string | null) => {
  if (!supplierId) return "-";
  const supplier = suppliersStore.suppliers.find((s) => s.id === supplierId);
  return supplier?.supplier_name || "-";
};

const resetForm = () => {
  formData.value = {
    category_id: "",
    supplier_id: "",
    description: "",
    amount: 0,
    tax_amount: 0,
    total_amount: 0,
    payment_method: "bank_transfer",
    payment_date: "",
    bank_account_id: "",
    receipt_url: "",
    reference_number: "",
    notes: "",
  };
  formError.value = "";
};

const calculateTotal = () => {
  formData.value.total_amount = Number(formData.value.amount) + Number(formData.value.tax_amount);
};

const openCreateModal = () => {
  resetForm();
  isEditing.value = false;
  showModal.value = true;
};

const openEditModal = (expense: Expense) => {
  formData.value = {
    category_id: expense.category_id || "",
    supplier_id: expense.supplier_id || "",
    description: expense.description,
    amount: expense.amount,
    tax_amount: expense.tax_amount,
    total_amount: expense.total_amount,
    payment_method: expense.payment_method,
    payment_date: expense.payment_date || "",
    bank_account_id: expense.bank_account_id || "",
    receipt_url: expense.receipt_url || "",
    reference_number: expense.reference_number || "",
    notes: expense.notes || "",
  };
  selectedExpense.value = expense;
  isEditing.value = true;
  showModal.value = true;
};

const openPayModal = (expense: Expense) => {
  selectedExpense.value = expense;
  paymentData.value = {
    payment_date: new Date().toISOString().split("T")[0],
    payment_method: "bank_transfer",
    bank_account_id: "",
  };
  showPayModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.description) {
    formError.value = "Description is required";
    return;
  }
  if (formData.value.amount <= 0) {
    formError.value = "Amount must be greater than 0";
    return;
  }

  formError.value = "";
  calculateTotal();

  if (isEditing.value && selectedExpense.value) {
    const { error } = await expensesStore.updateExpense(selectedExpense.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Expense updated successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await expensesStore.createExpense(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Expense created successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleApprove = (expense: Expense) => {
  // Open pay modal directly - combines approve and pay in one step
  openPayModal(expense);
};

const handlePay = async () => {
  if (!selectedExpense.value) return;

  // Validate bank account is selected for bank transfer
  if (paymentData.value.payment_method === "bank_transfer" && !paymentData.value.bank_account_id) {
    formError.value = "Please select a bank account for bank transfer";
    return;
  }

  formError.value = "";

  const { error } = await expensesStore.markAsPaid(
    selectedExpense.value.id,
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
    formSuccess.value = "Expense approved and paid";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return { bg: "bg-yellow-100", text: "text-yellow-700" };
    case "approved":
      return { bg: "bg-blue-100", text: "text-blue-700" };
    case "paid":
      return { bg: "bg-green-100", text: "text-green-700" };
    case "rejected":
      return { bg: "bg-red-100", text: "text-red-700" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700" };
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Expenses</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Expense
      </Button>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Filters -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex flex-wrap items-center gap-4">
        <div class="relative flex-1 min-w-[200px]">
          <Lucide icon="Search" class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <FormInput v-model="searchQuery" type="text" placeholder="Search expenses..." class="pl-10" />
        </div>
        <CustomDropdown
          v-model="filterStatus"
          :options="statusOptions"
          placeholder="All Status"
          width="160px"
        />
        <CustomDropdown
          v-model="filterCategory"
          :options="categoryOptions"
          placeholder="All Categories"
          width="192px"
        />
      </div>
    </div>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Pending</div>
            <div class="text-xl font-bold">{{ formatCurrency(expensesStore.totalPending) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Paid This Month</div>
            <div class="text-xl font-bold">{{ formatCurrency(expensesStore.totalPaid) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
            <Lucide icon="Receipt" class="w-6 h-6 text-primary" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Expenses</div>
            <div class="text-xl font-bold">{{ filteredExpenses.length }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Expenses Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Expense #</th>
            <th class="px-5 py-4 font-medium">Description</th>
            <th class="px-5 py-4 font-medium">Category</th>
            <th class="px-5 py-4 font-medium text-right">Amount</th>
            <th class="px-5 py-4 font-medium">Status</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredExpenses.length === 0">
            <td colspan="6" class="px-5 py-10 text-center text-slate-500">
              No expenses found
            </td>
          </tr>
          <tr
            v-for="expense in filteredExpenses"
            :key="expense.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4 font-mono text-sm">{{ expense.expense_number }}</td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ expense.description }}</div>
              <div v-if="expense.supplier_id" class="text-xs text-slate-500">
                {{ getSupplierName(expense.supplier_id) }}
              </div>
            </td>
            <td class="px-5 py-4">{{ getCategoryName(expense.category_id) }}</td>
            <td class="px-5 py-4 text-right font-medium">
              {{ formatCurrency(expense.total_amount) }}
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getStatusBadge(expense.status).bg,
                  getStatusBadge(expense.status).text
                ]"
              >
                {{ expense.status }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  v-if="expense.status === 'pending'"
                  type="button"
                  class="text-success hover:text-success/80"
                  title="Approve & Pay"
                  @click="handleApprove(expense)"
                >
                  <Lucide icon="CheckCircle" class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(expense)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create/Edit Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-2xl">
        <Dialog.Title class="text-lg font-medium">
          {{ isEditing ? "Edit Expense" : "Add Expense" }}
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="grid grid-cols-2 gap-4">
            <div class="col-span-2">
              <FormLabel>Description *</FormLabel>
              <FormInput v-model="formData.description" type="text" placeholder="Expense description" />
            </div>
            <div>
              <FormLabel>Category</FormLabel>
              <CustomDropdown
                v-model="formData.category_id"
                :options="categoryOptionsForForm"
                placeholder="Select category"
                width="100%"
              />
            </div>
            <div>
              <FormLabel>Supplier</FormLabel>
              <CustomDropdown
                v-model="formData.supplier_id"
                :options="supplierOptions"
                placeholder="Select supplier"
                width="100%"
                searchable
              />
            </div>
            <div>
              <FormLabel>Amount *</FormLabel>
              <FormInput v-model.number="formData.amount" type="number" step="0.01" @input="calculateTotal" />
            </div>
            <div>
              <FormLabel>Tax Amount</FormLabel>
              <FormInput v-model.number="formData.tax_amount" type="number" step="0.01" @input="calculateTotal" />
            </div>
            <div>
              <FormLabel>Total Amount</FormLabel>
              <FormInput :value="formData.total_amount" type="number" disabled />
            </div>
            <div>
              <FormLabel>Reference Number</FormLabel>
              <FormInput v-model="formData.reference_number" type="text" placeholder="Invoice/Receipt number" />
            </div>
            <div class="col-span-2">
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="expensesStore.loading">
            {{ isEditing ? "Update" : "Create" }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Pay Modal -->
    <Dialog :open="showPayModal" @close="showPayModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Mark as Paid</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="text-center mb-4">
            <div class="text-2xl font-bold text-primary">
              {{ selectedExpense ? formatCurrency(selectedExpense.total_amount) : "" }}
            </div>
            <div class="text-slate-500">{{ selectedExpense?.description }}</div>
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
                :options="paymentMethods"
                placeholder="Select method"
                width="100%"
              />
            </div>
            <div v-if="paymentData.payment_method === 'bank_transfer'">
              <FormLabel>Bank Account</FormLabel>
              <CustomDropdown
                v-model="paymentData.bank_account_id"
                :options="bankAccountOptions"
                placeholder="Select account"
                width="100%"
              />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showPayModal = false">Cancel</Button>
          <Button variant="primary" @click="handlePay">Confirm Payment</Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
