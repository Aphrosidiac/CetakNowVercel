<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useBankAccountsStore, type BankAccount } from "@/stores/bankAccounts";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const bankAccountsStore = useBankAccountsStore();

const loading = ref(true);
const showModal = ref(false);
const showDeleteModal = ref(false);
const isEditing = ref(false);
const selectedAccount = ref<BankAccount | null>(null);
const formError = ref("");
const formSuccess = ref("");

const formData = ref({
  bank_name: "",
  account_number: "",
  account_name: "",
  account_type: "current",
  current_balance: 0,
  currency: "MYR",
  is_active: true,
  notes: "",
});

const accountTypes = [
  { value: "current", label: "Current Account" },
  { value: "savings", label: "Savings Account" },
  { value: "fixed_deposit", label: "Fixed Deposit" },
];

onMounted(async () => {
  try {
    await bankAccountsStore.fetchAccounts();
  } catch (err) {
    console.error("Error loading bank accounts:", err);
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

const resetForm = () => {
  formData.value = {
    bank_name: "",
    account_number: "",
    account_name: "",
    account_type: "current",
    current_balance: 0,
    currency: "MYR",
    is_active: true,
    notes: "",
  };
  formError.value = "";
};

const openCreateModal = () => {
  resetForm();
  isEditing.value = false;
  showModal.value = true;
};

const openEditModal = (account: BankAccount) => {
  formData.value = {
    bank_name: account.bank_name,
    account_number: account.account_number,
    account_name: account.account_name,
    account_type: account.account_type,
    current_balance: account.current_balance,
    currency: account.currency,
    is_active: account.is_active,
    notes: account.notes || "",
  };
  selectedAccount.value = account;
  isEditing.value = true;
  showModal.value = true;
};

const openDeleteModal = (account: BankAccount) => {
  selectedAccount.value = account;
  showDeleteModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.bank_name || !formData.value.account_number || !formData.value.account_name) {
    formError.value = "Bank name, account number, and account name are required";
    return;
  }

  formError.value = "";

  if (isEditing.value && selectedAccount.value) {
    const { error } = await bankAccountsStore.updateAccount(selectedAccount.value.id, formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Bank account updated successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
    const { error } = await bankAccountsStore.createAccount(formData.value);
    if (error) {
      formError.value = error;
    } else {
      showModal.value = false;
      formSuccess.value = "Bank account created successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  }
};

const handleDelete = async () => {
  if (!selectedAccount.value) return;

  const { error } = await bankAccountsStore.deleteAccount(selectedAccount.value.id);
  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Bank account deleted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Bank Accounts</h2>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Bank Account
      </Button>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Total Balance Card -->
    <div class="intro-y box p-5 mb-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center">
          <div class="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
            <Lucide icon="Landmark" class="w-7 h-7 text-white" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500">Total Balance (All Accounts)</div>
            <div class="text-3xl font-bold" :class="bankAccountsStore.totalBalance >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(bankAccountsStore.totalBalance) }}
            </div>
          </div>
        </div>
        <div class="text-right">
          <div class="text-slate-500">Active Accounts</div>
          <div class="text-2xl font-bold">{{ bankAccountsStore.activeAccounts.length }}</div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Bank Accounts Grid -->
    <div v-else-if="bankAccountsStore.accounts.length === 0" class="intro-y box p-10 text-center">
      <Lucide icon="CreditCard" class="w-16 h-16 mx-auto text-slate-300 mb-4" />
      <h3 class="text-lg font-medium mb-2">No Bank Accounts</h3>
      <p class="text-slate-500 mb-4">Add your company bank accounts to track balances and transactions.</p>
      <Button variant="primary" @click="openCreateModal">
        <Lucide icon="Plus" class="w-4 h-4 mr-2" />
        Add Bank Account
      </Button>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      <div
        v-for="account in bankAccountsStore.accounts"
        :key="account.id"
        class="intro-y box p-5"
        :class="{ 'opacity-60': !account.is_active }"
      >
        <div class="flex items-start justify-between mb-4">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <Lucide icon="Building2" class="w-6 h-6 text-primary" />
            </div>
            <div class="ml-3">
              <div class="font-medium">{{ account.bank_name }}</div>
              <div class="text-sm text-slate-500">{{ account.account_name }}</div>
            </div>
          </div>
          <div class="flex gap-1">
            <button
              type="button"
              class="p-1 text-slate-400 hover:text-primary"
              @click="openEditModal(account)"
            >
              <Lucide icon="Pencil" class="w-4 h-4" />
            </button>
            <button
              type="button"
              class="p-1 text-slate-400 hover:text-danger"
              @click="openDeleteModal(account)"
            >
              <Lucide icon="Trash2" class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex justify-between text-sm">
            <span class="text-slate-500">Account Number</span>
            <span class="font-mono">{{ account.account_number }}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-slate-500">Type</span>
            <span class="capitalize">{{ account.account_type.replace("_", " ") }}</span>
          </div>
          <div class="flex justify-between text-sm">
            <span class="text-slate-500">Status</span>
            <span
              :class="[
                'px-2 py-0.5 rounded-full text-xs',
                account.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
              ]"
            >
              {{ account.is_active ? "Active" : "Inactive" }}
            </span>
          </div>
        </div>

        <div class="mt-4 pt-4 border-t border-slate-200">
          <div class="text-sm text-slate-500">Current Balance</div>
          <div
            class="text-2xl font-bold"
            :class="account.current_balance >= 0 ? 'text-success' : 'text-danger'"
          >
            {{ formatCurrency(account.current_balance) }}
          </div>
        </div>
      </div>
    </div>

    <!-- Create/Edit Modal -->
    <Dialog :open="showModal" @close="showModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">
          {{ isEditing ? "Edit Bank Account" : "Add Bank Account" }}
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="space-y-4">
            <div>
              <FormLabel>Bank Name *</FormLabel>
              <FormInput v-model="formData.bank_name" type="text" placeholder="e.g., Maybank, CIMB" />
            </div>
            <div>
              <FormLabel>Account Number *</FormLabel>
              <FormInput v-model="formData.account_number" type="text" placeholder="Account number" />
            </div>
            <div>
              <FormLabel>Account Name *</FormLabel>
              <FormInput v-model="formData.account_name" type="text" placeholder="Account holder name" />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Account Type</FormLabel>
                <CustomDropdown
                  v-model="formData.account_type"
                  :options="accountTypes"
                  placeholder="Select type"
                  width="100%"
                />
              </div>
              <div>
                <FormLabel>Currency</FormLabel>
                <FormInput v-model="formData.currency" type="text" placeholder="MYR" />
              </div>
            </div>
            <div>
              <FormLabel>Current Balance</FormLabel>
              <FormInput v-model.number="formData.current_balance" type="number" step="0.01" />
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormTextarea v-model="formData.notes" placeholder="Additional notes" rows="2" />
            </div>
            <div>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" v-model="formData.is_active" class="form-checkbox" />
                <span>Active</span>
              </label>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-6">
          <Button variant="outline-secondary" @click="showModal = false">Cancel</Button>
          <Button variant="primary" @click="handleSubmit" :disabled="bankAccountsStore.loading">
            {{ isEditing ? "Update" : "Create" }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Modal -->
    <Dialog :open="showDeleteModal" @close="showDeleteModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <div class="text-center">
          <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
          <Dialog.Title class="text-lg font-medium mt-4">Delete Bank Account?</Dialog.Title>
          <Dialog.Description class="mt-2 text-slate-500">
            Are you sure you want to delete "{{ selectedAccount?.bank_name }} - {{ selectedAccount?.account_number }}"?
          </Dialog.Description>
          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showDeleteModal = false">Cancel</Button>
            <Button variant="danger" @click="handleDelete">Delete</Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
