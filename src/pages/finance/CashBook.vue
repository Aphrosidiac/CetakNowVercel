<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useCashBookStore } from "@/stores/cashBook";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const cashBookStore = useCashBookStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showModal = ref(false);
const showEditModal = ref(false);
const selectedEntry = ref<{ id: string; description: string; notes: string | null } | null>(null);
const filterType = ref("");
const filterCategory = ref("");
const startDate = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]);
const endDate = ref(new Date().toISOString().split("T")[0]);
const formError = ref("");
const formSuccess = ref("");
const editFormData = ref({
  description: "",
});

const formData = ref({
  transaction_date: new Date().toISOString().split("T")[0],
  entry_type: "income" as "income" | "expense",
  category: "",
  description: "",
  amount: 0,
  bank_account_id: "",
  notes: "",
});

const incomeCategories = ["Sales", "Service", "Interest", "Refund Received", "Other Income"];
const expenseCategories = ["Purchases", "Salary", "Rent", "Utilities", "Transport", "Marketing", "Maintenance", "Other Expense"];

const categories = computed(() => {
  return formData.value.entry_type === "income" ? incomeCategories : expenseCategories;
});

const filteredEntries = computed(() => {
  let result = cashBookStore.entries;
  
  if (filterType.value) {
    result = result.filter((e) => e.entry_type === filterType.value);
  }
  
  if (filterCategory.value) {
    result = result.filter((e) => e.category === filterCategory.value);
  }
  
  return result;
});

const allCategories = computed(() => {
  const cats = new Set(cashBookStore.entries.map((e) => e.category));
  return Array.from(cats).sort();
});

// Dropdown options
const typeOptions = [
  { value: "", label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

const categoryFilterOptions = computed(() => [
  { value: "", label: "All Categories" },
  ...allCategories.value.map((cat) => ({ value: cat, label: cat })),
]);

const categoryOptions = computed(() =>
  categories.value.map((cat) => ({ value: cat, label: cat }))
);

const bankAccountOptions = computed(() => [
  { value: "", label: "Cash" },
  ...bankAccountsStore.activeAccounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number}`,
  })),
]);

onMounted(async () => {
  await loadData();
});

const loadData = async () => {
  loading.value = true;
  try {
    await Promise.all([
      cashBookStore.fetchEntries({ startDate: startDate.value, endDate: endDate.value }),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading cash book:", err);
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

const resetForm = () => {
  formData.value = {
    transaction_date: new Date().toISOString().split("T")[0],
    entry_type: "income",
    category: "",
    description: "",
    amount: 0,
    bank_account_id: "",
    notes: "",
  };
  formError.value = "";
};

const openModal = (type: "income" | "expense") => {
  resetForm();
  formData.value.entry_type = type;
  showModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.category || !formData.value.description || formData.value.amount <= 0) {
    formError.value = "Category, description, and amount are required";
    return;
  }

  formError.value = "";

  const { error } = await cashBookStore.createEntry({
    transaction_date: formData.value.transaction_date,
    entry_type: formData.value.entry_type,
    category: formData.value.category,
    description: formData.value.description,
    amount: formData.value.amount,
    bank_account_id: formData.value.bank_account_id || undefined,
    notes: formData.value.notes || undefined,
  });

  if (error) {
    formError.value = error;
  } else {
    showModal.value = false;
    formSuccess.value = "Entry added successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDelete = async (id: string) => {
  if (!confirm("Are you sure you want to delete this entry?")) return;
  
  const { error } = await cashBookStore.deleteEntry(id);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Entry deleted";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const openEditModal = (entry: { id: string; description: string; notes: string | null }) => {
  selectedEntry.value = entry;
  editFormData.value = {
    description: entry.description,
  };
  showEditModal.value = true;
};

const handleEditSubmit = async () => {
  if (!selectedEntry.value) return;
  if (!editFormData.value.description) {
    formError.value = "Description is required";
    return;
  }

  formError.value = "";

  const { error } = await cashBookStore.updateEntry(selectedEntry.value.id, {
    description: editFormData.value.description,
  });

  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "Entry updated successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Cash Book (Money In/Out)</h2>
      <div class="flex gap-2">
        <Button variant="success" @click="openModal('income')">
          <Lucide icon="TrendingUp" class="w-4 h-4 mr-2" />
          Money In
        </Button>
        <Button variant="danger" @click="openModal('expense')">
          <Lucide icon="TrendingDown" class="w-4 h-4 mr-2" />
          Money Out
        </Button>
      </div>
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
          <div class="w-12 h-12 rounded-full bg-success flex items-center justify-center">
            <Lucide icon="TrendingUp" class="w-6 h-6 text-white" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Income</div>
            <div class="text-xl font-bold text-success">{{ formatCurrency(cashBookStore.totalIncome) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-danger flex items-center justify-center">
            <Lucide icon="TrendingDown" class="w-6 h-6 text-white" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Expense</div>
            <div class="text-xl font-bold text-danger">{{ formatCurrency(cashBookStore.totalExpense) }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
            <Lucide icon="Scale" class="w-6 h-6 text-white" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Net Balance</div>
            <div class="text-xl font-bold" :class="cashBookStore.netBalance >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(cashBookStore.netBalance) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex flex-wrap items-center gap-4">
        <div>
          <FormLabel class="text-xs">Start Date</FormLabel>
          <FormInput v-model="startDate" type="date" class="w-40" />
        </div>
        <div>
          <FormLabel class="text-xs">End Date</FormLabel>
          <FormInput v-model="endDate" type="date" class="w-40" />
        </div>
        <div>
          <FormLabel class="text-xs">Type</FormLabel>
          <CustomDropdown
            v-model="filterType"
            :options="typeOptions"
            placeholder="All"
            width="128px"
          />
        </div>
        <div>
          <FormLabel class="text-xs">Category</FormLabel>
          <CustomDropdown
            v-model="filterCategory"
            :options="categoryFilterOptions"
            placeholder="All Categories"
            width="160px"
          />
        </div>
        <div class="flex items-end">
          <Button variant="primary" @click="loadData">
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

    <!-- Entries Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Date</th>
            <th class="px-5 py-4 font-medium">Type</th>
            <th class="px-5 py-4 font-medium">Category</th>
            <th class="px-5 py-4 font-medium">Description</th>
            <th class="px-5 py-4 font-medium">Bank Account</th>
            <th class="px-5 py-4 font-medium text-right">Amount</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredEntries.length === 0">
            <td colspan="7" class="px-5 py-10 text-center text-slate-500">
              No entries found
            </td>
          </tr>
          <tr
            v-for="entry in filteredEntries"
            :key="entry.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4">{{ entry.transaction_date }}</td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  entry.entry_type === 'income' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                ]"
              >
                {{ entry.entry_type === "income" ? "IN" : "OUT" }}
              </span>
            </td>
            <td class="px-5 py-4">{{ entry.category }}</td>
            <td class="px-5 py-4">
              <div>{{ entry.description }}</div>
              <div v-if="entry.notes" class="text-xs text-slate-500">{{ entry.notes }}</div>
            </td>
            <td class="px-5 py-4 text-sm">
              {{ entry.bank_account ? `${entry.bank_account.bank_name}` : "-" }}
            </td>
            <td class="px-5 py-4 text-right font-medium" :class="entry.entry_type === 'income' ? 'text-success' : 'text-danger'">
              {{ entry.entry_type === "income" ? "+" : "-" }}{{ formatCurrency(entry.amount) }}
            </td>
            <td class="px-5 py-4 text-center">
              <div class="flex items-center justify-center gap-2">
                <button
                  type="button"
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(entry)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="handleDelete(entry.id)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Add Entry Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium flex items-center">
          <Lucide
            :icon="formData.entry_type === 'income' ? 'TrendingUp' : 'TrendingDown'"
            :class="['w-5 h-5 mr-2', formData.entry_type === 'income' ? 'text-success' : 'text-danger']"
          />
          {{ formData.entry_type === "income" ? "Money In" : "Money Out" }}
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Date *</FormLabel>
                <FormInput v-model="formData.transaction_date" type="date" />
              </div>
              <div>
                <FormLabel>Category *</FormLabel>
                <CustomDropdown
                  v-model="formData.category"
                  :options="categoryOptions"
                  placeholder="Select category"
                  width="100%"
                />
              </div>
            </div>
            <div>
              <FormLabel>Description *</FormLabel>
              <FormInput v-model="formData.description" type="text" placeholder="Enter description" />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Amount *</FormLabel>
                <FormInput v-model.number="formData.amount" type="number" step="0.01" />
              </div>
              <div>
                <FormLabel>Bank Account</FormLabel>
                <CustomDropdown
                  v-model="formData.bank_account_id"
                  :options="bankAccountOptions"
                  placeholder="Cash"
                  width="100%"
                />
              </div>
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button
            :variant="formData.entry_type === 'income' ? 'success' : 'danger'"
            @click="handleSubmit"
            :disabled="cashBookStore.loading"
          >
            Add Entry
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Entry Modal -->
    <Dialog :open="showEditModal" @close="showEditModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium flex items-center">
          <Lucide icon="Pencil" class="w-5 h-5 mr-2 text-primary" />
          Edit Entry
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Description *</FormLabel>
              <FormInput v-model="editFormData.description" type="text" placeholder="Description" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showEditModal = false">Cancel</Button>
          <Button variant="primary" @click="handleEditSubmit" :disabled="cashBookStore.loading">
            Save Changes
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
