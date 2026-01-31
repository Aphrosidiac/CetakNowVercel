<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useAuthStore } from "@/stores/auth";
import { useCompanyCalendarStore } from "@/stores/companyCalendar";
import Lucide from "@/components/Base/Lucide";
import Button from "@/components/Base/Button";
import { Dialog } from "@/components/Base/Headless";

const authStore = useAuthStore();
const calendarStore = useCompanyCalendarStore();

const showBirthdayPopup = ref(false);
const birthdayPopupDismissed = ref(false);

onMounted(async () => {
  await calendarStore.fetchStaffBirthdays();
  
  // Show birthday popup if there are birthdays today and not dismissed
  if (calendarStore.todaysBirthdays.length > 0 && !birthdayPopupDismissed.value) {
    showBirthdayPopup.value = true;
  }
});

const dismissBirthdayPopup = () => {
  showBirthdayPopup.value = false;
  birthdayPopupDismissed.value = true;
};
</script>

<template>
  <div class="intro-y">
    <div class="flex items-center mt-8">
      <h2 class="mr-auto text-lg font-medium">Dashboard</h2>
    </div>
    
    <!-- Welcome Card -->
    <div class="mt-5 box p-5">
      <div class="flex items-center">
        <div class="w-16 h-16 image-fit rounded-full overflow-hidden border-2 border-slate-200 dark:border-darkmode-400">
          <img
            v-if="authStore.profile?.avatar_url"
            :src="authStore.profile.avatar_url"
            alt="Profile"
            class="w-full h-full object-cover"
          />
          <div
            v-else
            class="w-full h-full bg-primary flex items-center justify-center text-white text-xl font-bold"
          >
            {{ authStore.fullName?.charAt(0)?.toUpperCase() || 'U' }}
          </div>
        </div>
        <div class="ml-4">
          <div class="text-lg font-medium">
            Welcome back, {{ authStore.fullName || 'User' }}!
          </div>
          <div class="text-slate-500 mt-1">
            {{ authStore.profile?.email }}
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Stats -->
    <div class="grid grid-cols-12 gap-6 mt-5">
      <div class="col-span-12 sm:col-span-6 xl:col-span-3 intro-y">
        <div class="box p-5">
          <div class="flex">
            <Lucide icon="ShoppingCart" class="w-12 h-12 text-primary" />
            <div class="ml-auto">
              <div class="text-3xl font-medium">0</div>
              <div class="text-slate-500 mt-1">Orders</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 sm:col-span-6 xl:col-span-3 intro-y">
        <div class="box p-5">
          <div class="flex">
            <Lucide icon="CreditCard" class="w-12 h-12 text-pending" />
            <div class="ml-auto">
              <div class="text-3xl font-medium">$0</div>
              <div class="text-slate-500 mt-1">Revenue</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 sm:col-span-6 xl:col-span-3 intro-y">
        <div class="box p-5">
          <div class="flex">
            <Lucide icon="Users" class="w-12 h-12 text-warning" />
            <div class="ml-auto">
              <div class="text-3xl font-medium">0</div>
              <div class="text-slate-500 mt-1">Customers</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 sm:col-span-6 xl:col-span-3 intro-y">
        <div class="box p-5">
          <div class="flex">
            <Lucide icon="Package" class="w-12 h-12 text-success" />
            <div class="ml-auto">
              <div class="text-3xl font-medium">0</div>
              <div class="text-slate-500 mt-1">Products</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Today's Birthdays Banner -->
    <div
      v-if="calendarStore.todaysBirthdays.length > 0"
      class="mt-5 box p-5 intro-y bg-gradient-to-r from-pink-500 to-purple-500 text-white"
    >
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
        <div class="text-6xl">🎉</div>
      </div>
    </div>

    <!-- Upcoming Birthdays -->
    <div v-if="calendarStore.upcomingBirthdays.length > 0" class="mt-5 box p-5 intro-y">
      <h3 class="text-lg font-medium mb-4 flex items-center">
        <Lucide icon="Cake" class="w-5 h-5 mr-2 text-pink-500" />
        Upcoming Birthdays
      </h3>
      <div class="flex flex-wrap gap-3">
        <div
          v-for="staff in calendarStore.upcomingBirthdays.slice(0, 6)"
          :key="staff.id"
          class="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-lg"
        >
          <img
            :src="staff.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(staff.first_name + ' ' + staff.last_name)}&background=random`"
            class="w-10 h-10 rounded-full"
            :alt="staff.first_name"
          />
          <div>
            <div class="font-medium">{{ staff.first_name }} {{ staff.last_name }}</div>
            <div class="text-sm text-pink-600">
              {{ new Date(staff.birthday).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Getting Started -->
    <div class="mt-5 box p-5 intro-y">
      <h3 class="text-lg font-medium mb-4">Getting Started</h3>
      <div class="text-slate-500">
        <p>Welcome to CetakNow! Here are some things you can do:</p>
        <ul class="list-disc list-inside mt-3 space-y-2">
          <li>Update your profile and add a photo</li>
          <li>Set up your business information</li>
          <li>Add your first product</li>
          <li>Configure your printing options</li>
        </ul>
      </div>
    </div>

    <!-- Birthday Popup Dialog -->
    <Dialog :open="showBirthdayPopup" @close="dismissBirthdayPopup">
      <Dialog.Panel class="!bg-gradient-to-br !from-pink-500 !to-purple-600">
        <div class="text-center text-white py-6">
          <div class="text-6xl mb-4">🎂🎉</div>
          <h2 class="text-2xl font-bold mb-2">Happy Birthday!</h2>
          <p class="text-white/80 mb-6">Today we celebrate:</p>
          <div class="space-y-3">
            <div
              v-for="staff in calendarStore.todaysBirthdays"
              :key="staff.id"
              class="flex items-center justify-center gap-3 bg-white/20 px-4 py-3 rounded-lg mx-auto max-w-xs"
            >
              <img
                :src="staff.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(staff.first_name + ' ' + staff.last_name)}&background=random`"
                class="w-12 h-12 rounded-full border-2 border-white"
                :alt="staff.first_name"
              />
              <div class="text-left">
                <div class="font-bold text-lg">{{ staff.first_name }} {{ staff.last_name }}</div>
              </div>
            </div>
          </div>
          <Button
            variant="outline-secondary"
            class="mt-6 !bg-white !text-purple-600 !border-white hover:!bg-white/90"
            @click="dismissBirthdayPopup"
          >
            🎊 Celebrate!
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
