<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useBankStatementsStore, type BankStatement } from "@/stores/bankStatements";
import { useBankAccountsStore } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const bankStatementsStore = useBankStatementsStore();
const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showModal = ref(false);
const isEditing = ref(false);
const selectedStatement = ref<BankStatement | null>(null);
const formError = ref("");
const formSuccess = ref("");

const currentYear = new Date().getFullYear();
const filterYear = ref(currentYear);
const filterAccount = ref("");

const formData = ref({
  bank_account_id: "",
  statement_month: new Date().getMonth() + 1,
  statement_year: currentYear,
  opening_balance: 0,
  closing_balance: 0,
  total_credits: 0,
  total_debits: 0,
  file_url: "",
  notes: "",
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

const bankAccountOptions = computed(() =>
  bankAccountsStore.accounts.map((acc) => ({
    value: acc.id,
    label: `${acc.bank_name} - ${acc.account_number}`,
  }))
);

const bankAccountFilterOptions = computed(() => [
  { value: "", label: "All Accounts" },
  ...bankAccountOptions.value,
]);

const filteredStatements = computed(() => {
  let result = bankStatementsStore.statements;
  
  if (filterYear.value) {
    result = result.filter((s) => s.statement_year === filterYear.value);
  }
  
  if (filterAccount.value) {
    result = result.filter((s) => s.bank_account_id === filterAccount.value);
  }
  
  return result;
});

onMounted(async () => {
  try {
    await Promise.all([
      bankStatementsStore.fetchStatements({ year: filterYear.value }),
      bankAccountsStore.fetchAccounts(),
    ]);
  } catch (err) {
    console.error("Error loading bank statements:", err);
  } finally {
    loading.value = false;
  }
});

const loadStatements = async () => {
  loading.value = true;
  await bankStatementsStore.fetchStatements({
    year: filterYear.value,
    bankAccountId: filterAccount.value || undefined,
  });
  loading.value = false;
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const getMonthName = (month: number) => {
  return months.find((m) => m.value === month)?.label || "";
};

const resetForm = () => {
  formData.value = {
    bank_account_id: "",
    statement_month: new Date().getMonth() + 1,
    statement_year: currentYear,
    opening_balance: 0,
    closing_balance: 0,
    total_credits: 0,
    total_debits: 0,
    file_url: "",
    notes: "",
  };
  formError.value = "";
};

const openCreateModal = () => {
  resetForm();
  isEditing.value = false;
  showModal.value = true;
};

const openEditModal = (statement: BankStatement) => {
  formData.value = {
    bank_account_id: statement.bank_account_id,
    statement_month: statement.statement_month,
    statement_year: statement.statement_year,
    opening_balance: statement.opening_balance,
    closing_balance: statement.closing_balance,
    total_credits: statement.total_credits,
    total_debits: statement.total_debits,
    file_url: statement.file_url || "",
    notes: statement.notes || "",
  };
  selectedStatement.value = statement;
  isEditing.value = true;
  showModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.bank_account_id) {
    formError.value = "Please select a bank account";
    return;
  }

  formError.value = "";

  if (isEditing.value && selectedStatement.value) {
    const { error } = await bankStatementsStore.updateStatement(selectedStatement.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Statement updated successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await bankStatementsStore.createStatement(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Statement created successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Bank Statements</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Statement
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
      <div class="flex items-center gap-4">
        <div>
          <FormLabel class="text-xs">Year</FormLabel>
          <CustomDropdown
            v-model="filterYear"
            :options="yearOptions"
            placeholder="Select year"
            width="112px"
          />
        </div>
        <div>
          <FormLabel class="text-xs">Bank Account</FormLabel>
          <CustomDropdown
            v-model="filterAccount"
            :options="bankAccountFilterOptions"
            placeholder="All Accounts"
            width="192px"
          />
        </div>
        <div class="flex items-end">
          <Button variant="primary" @click="loadStatements">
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

    <!-- Statements Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-4 font-medium">Bank Account</th>
            <th class="px-5 py-4 font-medium">Period</th>
            <th class="px-5 py-4 font-medium text-right">Opening</th>
            <th class="px-5 py-4 font-medium text-right">Credits</th>
            <th class="px-5 py-4 font-medium text-right">Debits</th>
            <th class="px-5 py-4 font-medium text-right">Closing</th>
            <th class="px-5 py-4 font-medium text-center">File</th>
            <th class="px-5 py-4 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredStatements.length === 0">
            <td colspan="8" class="px-5 py-10 text-center text-slate-500">
              No bank statements found
            </td>
          </tr>
          <tr
            v-for="statement in filteredStatements"
            :key="statement.id"
            class="border-t border-slate-200 hover:bg-slate-50"
          >
            <td class="px-5 py-4">
              <div class="font-medium">{{ statement.bank_account?.bank_name }}</div>
              <div class="text-xs text-slate-500">{{ statement.bank_account?.account_number }}</div>
            </td>
            <td class="px-5 py-4">
              {{ getMonthName(statement.statement_month) }} {{ statement.statement_year }}
            </td>
            <td class="px-5 py-4 text-right">{{ formatCurrency(statement.opening_balance) }}</td>
            <td class="px-5 py-4 text-right text-success">+{{ formatCurrency(statement.total_credits) }}</td>
            <td class="px-5 py-4 text-right text-danger">-{{ formatCurrency(statement.total_debits) }}</td>
            <td class="px-5 py-4 text-right font-medium">{{ formatCurrency(statement.closing_balance) }}</td>
            <td class="px-5 py-4 text-center">
              <a
                v-if="statement.file_url"
                :href="statement.file_url"
                target="_blank"
                class="text-primary hover:underline"
              >
                <Lucide icon="FileText" class="w-4 h-4" />
              </a>
              <span v-else class="text-slate-400">-</span>
            </td>
            <td class="px-5 py-4 text-center">
              <button
                type="button"
                class="text-primary hover:text-primary/80"
                title="Edit"
                @click="openEditModal(statement)"
              >
                <Lucide icon="Pencil" class="w-4 h-4" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create/Edit Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">
          {{ isEditing ? "Edit Statement" : "Add Bank Statement" }}
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Bank Account *</FormLabel>
              <CustomDropdown
                v-model="formData.bank_account_id"
                :options="bankAccountOptions"
                placeholder="Select account"
                width="100%"
                :disabled="isEditing"
              />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Month</FormLabel>
                <CustomDropdown
                  v-model="formData.statement_month"
                  :options="monthOptions"
                  placeholder="Select month"
                  width="100%"
                  :disabled="isEditing"
                />
              </div>
              <div>
                <FormLabel>Year</FormLabel>
                <CustomDropdown
                  v-model="formData.statement_year"
                  :options="yearOptions"
                  placeholder="Select year"
                  width="100%"
                  :disabled="isEditing"
                />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Opening Balance</FormLabel>
                <FormInput v-model.number="formData.opening_balance" type="number" step="0.01" />
              </div>
              <div>
                <FormLabel>Closing Balance</FormLabel>
                <FormInput v-model.number="formData.closing_balance" type="number" step="0.01" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Total Credits</FormLabel>
                <FormInput v-model.number="formData.total_credits" type="number" step="0.01" />
              </div>
              <div>
                <FormLabel>Total Debits</FormLabel>
                <FormInput v-model.number="formData.total_debits" type="number" step="0.01" />
              </div>
            </div>
            <div>
              <FormLabel>Statement File URL</FormLabel>
              <FormInput v-model="formData.file_url" type="text" placeholder="Link to statement file" />
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="bankStatementsStore.loading">
            {{ isEditing ? "Update" : "Create" }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
