<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import Lucide from "@/components/Base/Lucide";
import { useAuthStore } from "@/stores/auth";

const router = useRouter();
const authStore = useAuthStore();
const isProfileMenuOpen = ref(false);
const profileMenuRef = ref<HTMLElement | null>(null);
let closeTimeout: ReturnType<typeof setTimeout> | null = null;

const openProfileMenu = () => {
  // Cancel any pending close
  if (closeTimeout) {
    clearTimeout(closeTimeout);
    closeTimeout = null;
  }
  isProfileMenuOpen.value = true;
};

const closeProfileMenu = () => {
  // Add small delay before closing to prevent blinking
  closeTimeout = setTimeout(() => {
    isProfileMenuOpen.value = false;
  }, 100);
};

// Close menu when clicking outside
const handleClickOutside = (event: MouseEvent) => {
  if (profileMenuRef.value && !profileMenuRef.value.contains(event.target as Node)) {
    closeProfileMenu();
  }
};

onMounted(() => {
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const handleLogout = async () => {
  await authStore.signOut();
  router.push({ name: "login" });
};
</script>

<template>
  <!-- BEGIN: Top Bar -->
  <div
    class="relative z-[51] flex h-[67px] items-center border-b border-slate-200 dark:border-darkmode-400"
  >
    <!-- BEGIN: Breadcrumb -->
    <nav class="hidden mr-auto sm:flex" aria-label="breadcrumb">
      <ol class="flex items-center text-primary dark:text-slate-300">
        <li>
          <a href="#">Application</a>
        </li>
        <li
          class="relative ml-5 pl-0.5 before:content-[''] before:w-[14px] before:h-[14px] before:bg-chevron-black before:transform before:rotate-[-90deg] before:bg-[length:100%] before:-ml-[1.125rem] before:absolute before:my-auto before:inset-y-0 dark:before:bg-chevron-white text-slate-600 cursor-text dark:text-slate-400"
        >
          <a href="#">Dashboard</a>
        </li>
      </ol>
    </nav>
    <!-- END: Breadcrumb -->

    <!-- BEGIN: Account Menu -->
    <div 
      ref="profileMenuRef"
      class="relative ml-auto"
      @mouseenter="openProfileMenu"
      @mouseleave="closeProfileMenu"
    >
      <button class="flex items-center space-x-3">
        <div class="relative w-10 h-10 flex items-center justify-center">
          <!-- Animated ring -->
          <div class="absolute inset-1 rounded-full border border-primary animate-pulse"></div>
          <div class="absolute inset-1 rounded-full border border-primary/50 animate-ping"></div>
          <!-- Profile image -->
          <div class="w-8 h-8 rounded-full overflow-hidden shadow-lg image-fit zoom-in ring-2 ring-primary ring-offset-2 ring-offset-slate-100 dark:ring-offset-darkmode-700">
            <img
              v-if="authStore.profile?.avatar_url"
              :src="authStore.profile.avatar_url"
              alt="Profile"
              class="w-full h-full object-cover"
            />
            <div
              v-else
              class="w-full h-full bg-primary flex items-center justify-center text-white text-sm font-bold"
            >
              {{ authStore.fullName?.charAt(0)?.toUpperCase() || 'U' }}
            </div>
          </div>
        </div>
      </button>

      <!-- Dropdown Menu with Animation -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 scale-95 -translate-y-1"
        enter-to-class="opacity-100 scale-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 scale-100 translate-y-0"
        leave-to-class="opacity-0 scale-95 -translate-y-1"
      >
        <div
          v-if="isProfileMenuOpen"
          class="absolute right-0 pt-2 z-50 origin-top-right"
        >
          <!-- Invisible bridge to prevent gap -->
          <div class="absolute -top-2 right-0 w-12 h-4"></div>
          <div class="w-56 bg-primary text-white rounded-md shadow-lg py-1">
            <div class="px-4 py-3 border-b border-white/[0.08]">
              <div class="font-medium">{{ authStore.fullName || 'User' }}</div>
              <div class="text-xs text-white/70 mt-0.5">
                {{ authStore.user?.email }}
              </div>
            </div>
            <RouterLink
              :to="{ name: 'profile' }"
              class="flex items-center px-4 py-2 text-sm hover:bg-white/5"
              @click="closeProfileMenu"
            >
              <Lucide icon="User" class="w-4 h-4 mr-2" />
              Profile
            </RouterLink>
            <RouterLink
              :to="{ name: 'profile', hash: '#change-password' }"
              class="flex items-center px-4 py-2 text-sm hover:bg-white/5"
              @click="closeProfileMenu"
            >
              <Lucide icon="Lock" class="w-4 h-4 mr-2" />
              Change Password
            </RouterLink>
            <hr class="my-1 border-white/[0.08]" />
            <button
              class="flex items-center w-full px-4 py-2 text-sm hover:bg-white/5"
              @click="handleLogout"
            >
              <Lucide icon="ToggleRight" class="w-4 h-4 mr-2" />
              Logout
            </button>
          </div>
        </div>
      </Transition>
    </div>
    <!-- END: Account Menu -->
  </div>
  <!-- END: Top Bar -->
</template>
