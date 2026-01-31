<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useLeaveStore, type LeaveBalance } from "@/stores/leave";
import { useBenefitsStore, type BenefitBalance } from "@/stores/benefits";
import { useUsersStore } from "@/stores/users";
import { supabase } from "@/lib/supabase";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const leaveStore = useLeaveStore();
const benefitsStore = useBenefitsStore();
const usersStore = useUsersStore();

const loading = ref(true);
const showInitModal = ref(false);
const selectedUserId = ref("");
const formError = ref("");
const formSuccess = ref("");
const activeTab = ref<"leave" | "benefits">("leave");

// Edit balance modal state
const showEditLeaveModal = ref(false);
const showEditBenefitModal = ref(false);
const editingLeaveBalance = ref<{
  userId: string;
  userName: string;
  leaveTypeId: string;
  leaveTypeName: string;
  entitled: number;
  used: number;
  carriedForward: number;
} | null>(null);
const editingBenefitBalance = ref<{
  userId: string;
  userName: string;
  benefitTypeId: string;
  benefitTypeName: string;
  limit: number;
  used: number;
} | null>(null);

interface UserLeaveBalance {
  userId: string;
  userName: string;
  balances: Array<{
    leaveTypeName: string;
    entitled: number;
    used: number;
    remaining: number;
  }>;
}

interface UserBenefitBalance {
  userId: string;
  userName: string;
  balances: Array<{
    benefitTypeName: string;
    limit: number;
    used: number;
    remaining: number;
  }>;
}

const allLeaveBalances = ref<UserLeaveBalance[]>([]);
const allBenefitBalances = ref<UserBenefitBalance[]>([]);

const userOptions = computed(() =>
  usersStore.users
    .filter((u) => u.is_active)
    .map((u) => ({
      value: u.id,
      label: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email,
    }))
);

onMounted(async () => {
  try {
    await Promise.all([
      leaveStore.fetchLeaveTypes(),
      benefitsStore.fetchBenefitTypes(),
      usersStore.fetchUsers(),
    ]);
    await loadAllBalances();
  } catch (err) {
    console.error("Error loading data:", err);
  } finally {
    loading.value = false;
  }
});

const loadAllBalances = async () => {
  const currentYear = new Date().getFullYear();
  
  // Fetch all leave balances
  const { data: leaveData } = await supabase
    .from("leave_balances")
    .select("*, leave_type:leave_types(name)")
    .eq("year", currentYear);

  // Fetch all benefit balances
  const { data: benefitData } = await supabase
    .from("benefit_balances")
    .select("*, benefit_type:benefit_types(name)")
    .eq("year", currentYear);

  // Group leave balances by user
  const leaveByUser = new Map<string, UserLeaveBalance>();
  for (const balance of leaveData || []) {
    const user = usersStore.users.find((u) => u.id === balance.user_id);
    if (!user) continue;
    
    const userName = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email;
    
    if (!leaveByUser.has(balance.user_id)) {
      leaveByUser.set(balance.user_id, {
        userId: balance.user_id,
        userName,
        balances: [],
      });
    }
    
    leaveByUser.get(balance.user_id)!.balances.push({
      leaveTypeName: balance.leave_type?.name || "Unknown",
      entitled: balance.entitled_days + (balance.carried_forward || 0),
      used: balance.used_days,
      remaining: balance.entitled_days + (balance.carried_forward || 0) - balance.used_days,
    });
  }
  allLeaveBalances.value = Array.from(leaveByUser.values());

  // Group benefit balances by user
  const benefitByUser = new Map<string, UserBenefitBalance>();
  for (const balance of benefitData || []) {
    const user = usersStore.users.find((u) => u.id === balance.user_id);
    if (!user) continue;
    
    const userName = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email;
    
    if (!benefitByUser.has(balance.user_id)) {
      benefitByUser.set(balance.user_id, {
        userId: balance.user_id,
        userName,
        balances: [],
      });
    }
    
    benefitByUser.get(balance.user_id)!.balances.push({
      benefitTypeName: balance.benefit_type?.name || "Unknown",
      limit: balance.limit_amount,
      used: balance.used_amount,
      remaining: balance.limit_amount - balance.used_amount,
    });
  }
  allBenefitBalances.value = Array.from(benefitByUser.values());
};

const handleInitializeBalances = async () => {
  if (!selectedUserId.value) {
    formError.value = "Please select a user";
    return;
  }

  try {
    loading.value = true;
    
    // Initialize leave balances
    const leaveResult = await leaveStore.initializeBalances(selectedUserId.value);
    if (leaveResult.error) {
      formError.value = leaveResult.error;
      return;
    }

    // Initialize benefit balances
    const benefitResult = await benefitsStore.initializeBalances(selectedUserId.value);
    if (benefitResult.error) {
      formError.value = benefitResult.error;
      return;
    }

    showInitModal.value = false;
    formSuccess.value = "Balances initialized successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
    
    await loadAllBalances();
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "Failed to initialize balances";
  } finally {
    loading.value = false;
  }
};

const handleInitializeAll = async () => {
  try {
    loading.value = true;
    let successCount = 0;
    let errorCount = 0;

    for (const user of usersStore.users.filter((u) => u.is_active)) {
      const leaveResult = await leaveStore.initializeBalances(user.id);
      const benefitResult = await benefitsStore.initializeBalances(user.id);
      
      if (!leaveResult.error && !benefitResult.error) {
        successCount++;
      } else {
        errorCount++;
      }
    }

    formSuccess.value = `Initialized balances for ${successCount} users${errorCount > 0 ? ` (${errorCount} errors)` : ""}`;
    setTimeout(() => (formSuccess.value = ""), 5000);
    
    await loadAllBalances();
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "Failed to initialize balances";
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

const usersWithoutLeaveBalances = computed(() => {
  const usersWithBalances = new Set(allLeaveBalances.value.map((b) => b.userId));
  return usersStore.users.filter((u) => u.is_active && !usersWithBalances.has(u.id));
});

const usersWithoutBenefitBalances = computed(() => {
  const usersWithBalances = new Set(allBenefitBalances.value.map((b) => b.userId));
  return usersStore.users.filter((u) => u.is_active && !usersWithBalances.has(u.id));
});

// Open edit leave balance modal
const openEditLeaveModal = async (userId: string, userName: string, leaveTypeName: string) => {
  const currentYear = new Date().getFullYear();
  const leaveType = leaveStore.leaveTypes.find(lt => lt.name === leaveTypeName);
  if (!leaveType) return;

  // Fetch the actual balance record
  const { data } = await supabase
    .from("leave_balances")
    .select("*")
    .eq("user_id", userId)
    .eq("leave_type_id", leaveType.id)
    .eq("year", currentYear)
    .single();

  if (data) {
    editingLeaveBalance.value = {
      userId,
      userName,
      leaveTypeId: leaveType.id,
      leaveTypeName,
      entitled: data.entitled_days,
      used: data.used_days,
      carriedForward: data.carried_forward || 0,
    };
    showEditLeaveModal.value = true;
  }
};

// Open edit benefit balance modal
const openEditBenefitModal = async (userId: string, userName: string, benefitTypeName: string) => {
  const currentYear = new Date().getFullYear();
  const benefitType = benefitsStore.benefitTypes.find(bt => bt.name === benefitTypeName);
  if (!benefitType) return;

  // Fetch the actual balance record
  const { data } = await supabase
    .from("benefit_balances")
    .select("*")
    .eq("user_id", userId)
    .eq("benefit_type_id", benefitType.id)
    .eq("year", currentYear)
    .single();

  if (data) {
    editingBenefitBalance.value = {
      userId,
      userName,
      benefitTypeId: benefitType.id,
      benefitTypeName,
      limit: data.limit_amount,
      used: data.used_amount,
    };
    showEditBenefitModal.value = true;
  }
};

// Save leave balance changes
const handleSaveLeaveBalance = async () => {
  if (!editingLeaveBalance.value) return;
  formError.value = "";

  // Validation
  const { entitled, used, carriedForward } = editingLeaveBalance.value;
  const totalEntitled = entitled + carriedForward;

  if (entitled < 0 || used < 0 || carriedForward < 0) {
    formError.value = "Values cannot be negative";
    return;
  }

  if (used > totalEntitled) {
    formError.value = `Used days (${used}) cannot exceed total entitled days (${totalEntitled})`;
    return;
  }

  try {
    loading.value = true;
    const currentYear = new Date().getFullYear();

    const { error: updateError } = await supabase
      .from("leave_balances")
      .update({
        entitled_days: editingLeaveBalance.value.entitled,
        used_days: editingLeaveBalance.value.used,
        carried_forward: editingLeaveBalance.value.carriedForward,
      })
      .eq("user_id", editingLeaveBalance.value.userId)
      .eq("leave_type_id", editingLeaveBalance.value.leaveTypeId)
      .eq("year", currentYear);

    if (updateError) throw updateError;

    showEditLeaveModal.value = false;
    editingLeaveBalance.value = null;
    formSuccess.value = "Leave balance updated successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
    await loadAllBalances();
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "Failed to update leave balance";
  } finally {
    loading.value = false;
  }
};

// Save benefit balance changes
const handleSaveBenefitBalance = async () => {
  if (!editingBenefitBalance.value) return;
  formError.value = "";

  // Validation
  const { limit, used } = editingBenefitBalance.value;

  if (limit < 0 || used < 0) {
    formError.value = "Values cannot be negative";
    return;
  }

  if (used > limit) {
    formError.value = `Used amount (RM ${used.toFixed(2)}) cannot exceed limit (RM ${limit.toFixed(2)})`;
    return;
  }

  try {
    loading.value = true;
    const currentYear = new Date().getFullYear();

    const { error: updateError } = await supabase
      .from("benefit_balances")
      .update({
        limit_amount: editingBenefitBalance.value.limit,
        used_amount: editingBenefitBalance.value.used,
      })
      .eq("user_id", editingBenefitBalance.value.userId)
      .eq("benefit_type_id", editingBenefitBalance.value.benefitTypeId)
      .eq("year", currentYear);

    if (updateError) throw updateError;

    showEditBenefitModal.value = false;
    editingBenefitBalance.value = null;
    formSuccess.value = "Benefit balance updated successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
    await loadAllBalances();
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "Failed to update benefit balance";
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Staff Balances</h2>
      <div class="flex items-center gap-3">
        <Button variant="outline-secondary" @click="showInitModal = true">
          <Lucide icon="UserPlus" class="w-4 h-4 mr-2" />
          Initialize User
        </Button>
        <Button variant="primary" @click="handleInitializeAll" :disabled="loading">
          <Lucide icon="Users" class="w-4 h-4 mr-2" />
          Initialize All Users
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
      <button @click="formError = ''" class="ml-2 font-bold">×</button>
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Info Box -->
    <div class="intro-y box p-5 mb-5 bg-blue-50 border border-blue-200">
      <div class="flex items-start gap-3">
        <Lucide icon="Info" class="w-5 h-5 text-blue-600 mt-0.5" />
        <div>
          <h4 class="font-medium text-blue-800">About Staff Balances</h4>
          <p class="text-sm text-blue-700 mt-1">
            Initialize balances for new staff members to set up their leave entitlements and benefit limits for the current year.
            This creates default balances based on the configured leave types and benefit types.
          </p>
        </div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex gap-2 mb-5">
      <Button
        :variant="activeTab === 'leave' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'leave'"
      >
        <Lucide icon="Calendar" class="w-4 h-4 mr-2" />
        Leave Balances
      </Button>
      <Button
        :variant="activeTab === 'benefits' ? 'primary' : 'outline-secondary'"
        @click="activeTab = 'benefits'"
      >
        <Lucide icon="Heart" class="w-4 h-4 mr-2" />
        Benefit Balances
      </Button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Leave Balances Tab -->
    <div v-else-if="activeTab === 'leave'" class="space-y-5">
      <!-- Users without balances warning -->
      <div v-if="usersWithoutLeaveBalances.length > 0" class="intro-y box p-4 bg-amber-50 border border-amber-200">
        <div class="flex items-center gap-2 text-amber-700">
          <Lucide icon="AlertTriangle" class="w-5 h-5" />
          <span class="font-medium">{{ usersWithoutLeaveBalances.length }} users have no leave balances</span>
        </div>
        <p class="text-sm text-amber-600 mt-1">
          Click "Initialize All Users" to set up balances for: 
          {{ usersWithoutLeaveBalances.slice(0, 3).map(u => u.first_name || u.email).join(', ') }}
          {{ usersWithoutLeaveBalances.length > 3 ? `and ${usersWithoutLeaveBalances.length - 3} more` : '' }}
        </p>
      </div>

      <!-- Staff Leave Balances -->
      <div class="intro-y box overflow-hidden">
        <div class="p-5 border-b flex items-center justify-between">
          <h3 class="font-medium">Staff Leave Balances ({{ new Date().getFullYear() }})</h3>
          <span class="text-sm text-slate-500">{{ allLeaveBalances.length }} staff with balances</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Staff Name</th>
                <th v-for="leaveType in leaveStore.activeLeaveTypes" :key="leaveType.id" class="px-5 py-3 font-medium text-center">
                  {{ leaveType.name }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="userBalance in allLeaveBalances"
                :key="userBalance.userId"
                class="border-b border-slate-100 hover:bg-slate-50"
              >
                <td class="px-5 py-3 font-medium">{{ userBalance.userName }}</td>
                <td 
                  v-for="leaveType in leaveStore.activeLeaveTypes" 
                  :key="leaveType.id" 
                  class="px-5 py-3 text-center"
                >
                  <template v-if="userBalance.balances.find(b => b.leaveTypeName === leaveType.name)">
                    <div class="group relative inline-block">
                      <div class="text-sm">
                        <span class="font-bold text-primary">
                          {{ userBalance.balances.find(b => b.leaveTypeName === leaveType.name)?.remaining }}
                        </span>
                        <span class="text-slate-400"> / {{ userBalance.balances.find(b => b.leaveTypeName === leaveType.name)?.entitled }}</span>
                      </div>
                      <div class="text-xs text-slate-500">
                        Used: {{ userBalance.balances.find(b => b.leaveTypeName === leaveType.name)?.used }}
                      </div>
                      <button
                        @click="openEditLeaveModal(userBalance.userId, userBalance.userName, leaveType.name)"
                        class="absolute -top-1 -right-5 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-slate-200 rounded"
                        title="Edit balance"
                      >
                        <Lucide icon="Pencil" class="w-3 h-3 text-slate-500" />
                      </button>
                    </div>
                  </template>
                  <span v-else class="text-slate-300">-</span>
                </td>
              </tr>
              <tr v-if="allLeaveBalances.length === 0">
                <td :colspan="leaveStore.activeLeaveTypes.length + 1" class="px-5 py-10 text-center text-slate-500">
                  No leave balances found. Click "Initialize All Users" to set up balances.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Leave Types Config (collapsed) -->
      <details class="intro-y box">
        <summary class="p-5 cursor-pointer font-medium flex items-center gap-2">
          <Lucide icon="Settings" class="w-4 h-4" />
          Leave Types Configuration
        </summary>
        <div class="border-t">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Leave Type</th>
                <th class="px-5 py-3 font-medium">Default Days</th>
                <th class="px-5 py-3 font-medium">Paid</th>
                <th class="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="leaveType in leaveStore.leaveTypes" :key="leaveType.id" class="border-b border-slate-100">
                <td class="px-5 py-3">{{ leaveType.name }}</td>
                <td class="px-5 py-3">{{ leaveType.default_days }} days</td>
                <td class="px-5 py-3">{{ leaveType.is_paid ? 'Yes' : 'No' }}</td>
                <td class="px-5 py-3">
                  <span :class="['px-2 py-1 rounded-full text-xs', leaveType.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500']">
                    {{ leaveType.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>

    <!-- Benefit Balances Tab -->
    <div v-else-if="activeTab === 'benefits'" class="space-y-5">
      <!-- Users without balances warning -->
      <div v-if="usersWithoutBenefitBalances.length > 0" class="intro-y box p-4 bg-amber-50 border border-amber-200">
        <div class="flex items-center gap-2 text-amber-700">
          <Lucide icon="AlertTriangle" class="w-5 h-5" />
          <span class="font-medium">{{ usersWithoutBenefitBalances.length }} users have no benefit balances</span>
        </div>
      </div>

      <!-- Staff Benefit Balances -->
      <div class="intro-y box overflow-hidden">
        <div class="p-5 border-b flex items-center justify-between">
          <h3 class="font-medium">Staff Benefit Balances ({{ new Date().getFullYear() }})</h3>
          <span class="text-sm text-slate-500">{{ allBenefitBalances.length }} staff with balances</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Staff Name</th>
                <th v-for="benefitType in benefitsStore.activeBenefitTypes" :key="benefitType.id" class="px-5 py-3 font-medium text-center">
                  {{ benefitType.name }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="userBalance in allBenefitBalances"
                :key="userBalance.userId"
                class="border-b border-slate-100 hover:bg-slate-50"
              >
                <td class="px-5 py-3 font-medium">{{ userBalance.userName }}</td>
                <td 
                  v-for="benefitType in benefitsStore.activeBenefitTypes" 
                  :key="benefitType.id" 
                  class="px-5 py-3 text-center"
                >
                  <template v-if="userBalance.balances.find(b => b.benefitTypeName === benefitType.name)">
                    <div class="group relative inline-block">
                      <div class="text-sm">
                        <span class="font-bold text-primary">
                          {{ formatCurrency(userBalance.balances.find(b => b.benefitTypeName === benefitType.name)?.remaining || 0) }}
                        </span>
                      </div>
                      <div class="text-xs text-slate-500">
                        Used: {{ formatCurrency(userBalance.balances.find(b => b.benefitTypeName === benefitType.name)?.used || 0) }}
                      </div>
                      <button
                        @click="openEditBenefitModal(userBalance.userId, userBalance.userName, benefitType.name)"
                        class="absolute -top-1 -right-5 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-slate-200 rounded"
                        title="Edit balance"
                      >
                        <Lucide icon="Pencil" class="w-3 h-3 text-slate-500" />
                      </button>
                    </div>
                  </template>
                  <span v-else class="text-slate-300">-</span>
                </td>
              </tr>
              <tr v-if="allBenefitBalances.length === 0">
                <td :colspan="benefitsStore.activeBenefitTypes.length + 1" class="px-5 py-10 text-center text-slate-500">
                  No benefit balances found. Click "Initialize All Users" to set up balances.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Benefit Types Config (collapsed) -->
      <details class="intro-y box">
        <summary class="p-5 cursor-pointer font-medium flex items-center gap-2">
          <Lucide icon="Settings" class="w-4 h-4" />
          Benefit Types Configuration
        </summary>
        <div class="border-t">
          <table class="w-full text-left">
            <thead>
              <tr class="bg-slate-50">
                <th class="px-5 py-3 font-medium">Benefit Type</th>
                <th class="px-5 py-3 font-medium">Annual Limit</th>
                <th class="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="benefitType in benefitsStore.benefitTypes" :key="benefitType.id" class="border-b border-slate-100">
                <td class="px-5 py-3">{{ benefitType.name }}</td>
                <td class="px-5 py-3">{{ formatCurrency(benefitType.annual_limit) }}</td>
                <td class="px-5 py-3">
                  <span :class="['px-2 py-1 rounded-full text-xs', benefitType.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500']">
                    {{ benefitType.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>

    <!-- Initialize User Modal -->
    <Dialog :open="showInitModal" @close="showInitModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Initialize User Balances</h2>
        </Dialog.Title>
        <Dialog.Description class="space-y-4">
          <p class="text-slate-600">
            This will create leave and benefit balances for the selected user based on the default configurations.
          </p>
          <div>
            <FormLabel>Select User</FormLabel>
            <CustomDropdown
              v-model="selectedUserId"
              :options="userOptions"
              placeholder="Select a user"
            />
          </div>
          <div class="p-3 bg-amber-50 rounded-lg text-sm text-amber-700">
            <strong>Note:</strong> If the user already has balances for this year, they will be updated with the default values.
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showInitModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="primary" @click="handleInitializeBalances" :disabled="loading">
            Initialize Balances
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Leave Balance Modal -->
    <Dialog :open="showEditLeaveModal" @close="showEditLeaveModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Edit Leave Balance</h2>
        </Dialog.Title>
        <Dialog.Description v-if="editingLeaveBalance" class="space-y-4">
          <div class="p-3 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-500">Staff Member</div>
            <div class="font-medium">{{ editingLeaveBalance.userName }}</div>
          </div>
          <div class="p-3 bg-primary/5 rounded-lg">
            <div class="text-sm text-primary/70">Leave Type</div>
            <div class="font-medium text-primary">{{ editingLeaveBalance.leaveTypeName }}</div>
          </div>
          <div class="grid grid-cols-3 gap-4">
            <div>
              <FormLabel>Entitled Days</FormLabel>
              <FormInput v-model.number="editingLeaveBalance.entitled" type="number" min="0" />
            </div>
            <div>
              <FormLabel>Used Days</FormLabel>
              <FormInput v-model.number="editingLeaveBalance.used" type="number" min="0" />
            </div>
            <div>
              <FormLabel>Carried Forward</FormLabel>
              <FormInput v-model.number="editingLeaveBalance.carriedForward" type="number" min="0" />
            </div>
          </div>
          <div class="p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
            <strong>Remaining:</strong> {{ editingLeaveBalance.entitled + editingLeaveBalance.carriedForward - editingLeaveBalance.used }} days
          </div>
          <Alert v-if="formError" variant="soft-danger" class="mt-2">
            {{ formError }}
          </Alert>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showEditLeaveModal = false; formError = ''" class="mr-2">
            Cancel
          </Button>
          <Button variant="primary" @click="handleSaveLeaveBalance" :disabled="loading">
            <Lucide v-if="loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Save Changes
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Edit Benefit Balance Modal -->
    <Dialog :open="showEditBenefitModal" @close="showEditBenefitModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Edit Benefit Balance</h2>
        </Dialog.Title>
        <Dialog.Description v-if="editingBenefitBalance" class="space-y-4">
          <div class="p-3 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-500">Staff Member</div>
            <div class="font-medium">{{ editingBenefitBalance.userName }}</div>
          </div>
          <div class="p-3 bg-primary/5 rounded-lg">
            <div class="text-sm text-primary/70">Benefit Type</div>
            <div class="font-medium text-primary">{{ editingBenefitBalance.benefitTypeName }}</div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <FormLabel>Annual Limit (RM)</FormLabel>
              <FormInput v-model.number="editingBenefitBalance.limit" type="number" min="0" step="0.01" />
            </div>
            <div>
              <FormLabel>Used Amount (RM)</FormLabel>
              <FormInput v-model.number="editingBenefitBalance.used" type="number" min="0" step="0.01" />
            </div>
          </div>
          <div class="p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
            <strong>Remaining:</strong> {{ formatCurrency(editingBenefitBalance.limit - editingBenefitBalance.used) }}
          </div>
          <Alert v-if="formError" variant="soft-danger" class="mt-2">
            {{ formError }}
          </Alert>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showEditBenefitModal = false; formError = ''" class="mr-2">
            Cancel
          </Button>
          <Button variant="primary" @click="handleSaveBenefitBalance" :disabled="loading">
            <Lucide v-if="loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Save Changes
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
