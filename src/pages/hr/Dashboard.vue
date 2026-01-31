<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useLeaveStore } from "@/stores/leave";
import { useOvertimeStore } from "@/stores/overtime";
import { useBenefitsStore } from "@/stores/benefits";
import { useCompanyCalendarStore } from "@/stores/companyCalendar";
import { useUsersStore } from "@/stores/users";
import { useRouter } from "vue-router";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";

const router = useRouter();
const leaveStore = useLeaveStore();
const otStore = useOvertimeStore();
const benefitsStore = useBenefitsStore();
const calendarStore = useCompanyCalendarStore();
const usersStore = useUsersStore();

const loading = ref(true);

onMounted(async () => {
  try {
    await Promise.all([
      leaveStore.fetchAllRequests(),
      otStore.fetchAllRequests(),
      benefitsStore.fetchAllClaims(),
      calendarStore.fetchStaffBirthdays(),
      usersStore.fetchUsers(),
    ]);
  } catch (err) {
    console.error("Error loading HR data:", err);
  } finally {
    loading.value = false;
  }
});

const pendingLeave = computed(() => leaveStore.allLeaveRequests.filter((r) => r.status === "pending").length);
const pendingOT = computed(() => otStore.allOTRequests.filter((r) => r.status === "pending").length);
const pendingBenefits = computed(() => benefitsStore.allBenefitClaims.filter((c) => c.status === "pending").length);
const totalPending = computed(() => pendingLeave.value + pendingOT.value + pendingBenefits.value);

const totalStaff = computed(() => usersStore.users.filter((u) => u.is_active).length);

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const pendingOTAmount = computed(() =>
  otStore.allOTRequests
    .filter((r) => r.status === "pending")
    .reduce((sum, r) => sum + Number(r.total_amount), 0)
);

const pendingBenefitsAmount = computed(() =>
  benefitsStore.allBenefitClaims
    .filter((c) => c.status === "pending")
    .reduce((sum, c) => sum + Number(c.amount), 0)
);
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Human Resources Dashboard</h2>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <template v-else>
      <!-- Alert Banner for Pending Items -->
      <div v-if="totalPending > 0" class="intro-y box p-5 mb-5 bg-amber-50 border border-amber-200">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
              <Lucide icon="AlertCircle" class="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <h3 class="font-medium text-amber-800">{{ totalPending }} Pending Requests</h3>
              <p class="text-sm text-amber-700">
                {{ pendingLeave }} leave, {{ pendingOT }} OT, {{ pendingBenefits }} benefits
              </p>
            </div>
          </div>
          <Button variant="warning" @click="router.push('/hr/leave')">
            Review Now
          </Button>
        </div>
      </div>

      <!-- Today's Birthdays -->
      <div v-if="calendarStore.todaysBirthdays.length > 0" class="intro-y box p-5 mb-5 bg-gradient-to-r from-pink-500 to-purple-500 text-white">
        <div class="flex items-center">
          <div class="text-4xl mr-4">🎂</div>
          <div class="flex-1">
            <h3 class="text-lg font-bold">Happy Birthday!</h3>
            <div class="flex flex-wrap gap-3 mt-2">
              <div
                v-for="staff in calendarStore.todaysBirthdays"
                :key="staff.id"
                class="flex items-center gap-2 bg-white/20 px-3 py-1.5 rounded-full"
              >
                <img
                  :src="staff.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(staff.first_name + ' ' + staff.last_name)}&background=random`"
                  class="w-6 h-6 rounded-full"
                  :alt="staff.first_name"
                />
                <span class="font-medium">{{ staff.first_name }} {{ staff.last_name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Summary Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-5">
        <div class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow" @click="router.push('/hr/leave')">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
              <Lucide icon="Calendar" class="w-6 h-6 text-blue-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Leave Requests</div>
              <div class="text-xl font-bold">{{ pendingLeave }} pending</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow" @click="router.push('/hr/overtime')">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
              <Lucide icon="Clock" class="w-6 h-6 text-orange-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">OT Requests</div>
              <div class="text-xl font-bold">{{ formatCurrency(pendingOTAmount) }}</div>
              <div class="text-xs text-slate-400">{{ pendingOT }} pending</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow" @click="router.push('/hr/benefits')">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-pink-100 flex items-center justify-center">
              <Lucide icon="Heart" class="w-6 h-6 text-pink-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Benefit Claims</div>
              <div class="text-xl font-bold">{{ formatCurrency(pendingBenefitsAmount) }}</div>
              <div class="text-xs text-slate-400">{{ pendingBenefits }} pending</div>
            </div>
          </div>
        </div>

        <div class="intro-y box p-5 cursor-pointer hover:shadow-lg transition-shadow" @click="router.push('/hr/balances')">
          <div class="flex items-center">
            <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <Lucide icon="Users" class="w-6 h-6 text-green-600" />
            </div>
            <div class="ml-4">
              <div class="text-slate-500 text-sm">Active Staff</div>
              <div class="text-xl font-bold">{{ totalStaff }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="intro-y box p-5 mb-5">
        <h3 class="font-medium mb-4">Quick Actions</h3>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Button variant="outline-primary" class="justify-start" @click="router.push('/hr/leave')">
            <Lucide icon="Calendar" class="w-4 h-4 mr-2" />
            Manage Leave
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/hr/overtime')">
            <Lucide icon="Clock" class="w-4 h-4 mr-2" />
            Manage OT
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/hr/benefits')">
            <Lucide icon="Heart" class="w-4 h-4 mr-2" />
            Manage Benefits
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/hr/calendar')">
            <Lucide icon="CalendarDays" class="w-4 h-4 mr-2" />
            Manage Calendar
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/hr/balances')">
            <Lucide icon="Wallet" class="w-4 h-4 mr-2" />
            Staff Balances
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/users')">
            <Lucide icon="UserPlus" class="w-4 h-4 mr-2" />
            Manage Users
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/departments')">
            <Lucide icon="Building2" class="w-4 h-4 mr-2" />
            Departments
          </Button>
          <Button variant="outline-primary" class="justify-start" @click="router.push('/positions')">
            <Lucide icon="Briefcase" class="w-4 h-4 mr-2" />
            Positions
          </Button>
        </div>
      </div>

      <!-- Upcoming Birthdays -->
      <div v-if="calendarStore.upcomingBirthdays.length > 0" class="intro-y box p-5">
        <h3 class="font-medium mb-4 flex items-center">
          <Lucide icon="Cake" class="w-5 h-5 mr-2 text-pink-500" />
          Upcoming Birthdays (Next 30 Days)
        </h3>
        <div class="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <div
            v-for="staff in calendarStore.upcomingBirthdays"
            :key="staff.id"
            class="flex items-center gap-3 bg-slate-50 px-3 py-2 rounded-lg"
          >
            <img
              :src="staff.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(staff.first_name + ' ' + staff.last_name)}&background=random`"
              class="w-10 h-10 rounded-full"
              :alt="staff.first_name"
            />
            <div class="min-w-0">
              <div class="font-medium text-sm truncate">{{ staff.first_name }}</div>
              <div class="text-xs text-pink-600">
                {{ new Date(staff.birthday).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
