<script setup lang="ts">
import { useAuthStore } from "@/stores/auth";
import { useRouter } from "vue-router";
import Lucide from "@/components/Base/Lucide";
import Button from "@/components/Base/Button";

const authStore = useAuthStore();
const router = useRouter();

const handleStopImpersonating = () => {
  authStore.stopImpersonating();
  router.push({ name: "users" });
};

const getAvatar = (avatarUrl: string | null, firstName: string | null, lastName: string | null) => {
  return avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent((firstName || '') + ' ' + (lastName || ''))}&background=random`;
};
</script>

<template>
  <Teleport to="body">
    <!-- Desktop View -->
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      leave-active-class="transition-all duration-200 ease-in"
      enter-from-class="opacity-0 translate-y-4"
      enter-to-class="opacity-100 translate-y-0"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-4"
    >
      <div
        v-if="authStore.isImpersonating"
        class="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] hidden sm:flex items-center gap-4 px-5 py-3 bg-primary rounded-full shadow-2xl border-2 border-primary/50 impersonation-banner"
        style="background: linear-gradient(135deg, rgb(var(--color-primary)) 0%, rgb(var(--color-theme-2)) 100%);"
      >
        <!-- Impersonation Icon -->
        <div class="flex items-center gap-2">
          <div class="relative">
            <Lucide icon="Eye" class="w-5 h-5 text-white animate-pulse" />
          </div>
          <span class="text-white font-medium text-sm">Viewing as:</span>
        </div>

        <!-- Impersonated User Info -->
        <div class="flex items-center gap-2 px-3 py-1 bg-white/20 rounded-full">
          <img
            :src="getAvatar(authStore.profile?.avatar_url || null, authStore.profile?.first_name || null, authStore.profile?.last_name || null)"
            :alt="authStore.profile?.first_name || 'User'"
            class="w-7 h-7 rounded-full object-cover border-2 border-white/50"
          />
          <div class="text-white">
            <span class="font-semibold text-sm">
              {{ authStore.profile?.first_name }} {{ authStore.profile?.last_name }}
            </span>
            <span class="text-white/70 text-xs ml-1">({{ authStore.profile?.role }})</span>
          </div>
        </div>

        <!-- Back Button -->
        <Button
          variant="primary"
          size="sm"
          class="!bg-white !text-primary hover:!bg-white/90 !border-0 !shadow-lg flex items-center gap-2 !rounded-full !px-4"
          @click="handleStopImpersonating"
        >
          <Lucide icon="ArrowLeft" class="w-4 h-4" />
          <span class="font-medium">Back to Admin</span>
        </Button>
      </div>
    </Transition>

    <!-- Mobile View -->
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      leave-active-class="transition-all duration-200 ease-in"
      enter-from-class="opacity-0 translate-y-4"
      enter-to-class="opacity-100 translate-y-0"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-4"
    >
      <div
        v-if="authStore.isImpersonating"
        class="fixed bottom-4 z-[9999] flex sm:hidden items-center justify-between px-4 py-3 bg-primary rounded-2xl shadow-2xl border-2 border-primary/50 impersonation-banner"
        style="background: linear-gradient(135deg, rgb(var(--color-primary)) 0%, rgb(var(--color-theme-2)) 100%); left: 28px; right: 28px;"
      >
        <!-- Impersonated User Info -->
        <div class="flex items-center gap-3">
          <img
            :src="getAvatar(authStore.profile?.avatar_url || null, authStore.profile?.first_name || null, authStore.profile?.last_name || null)"
            :alt="authStore.profile?.first_name || 'User'"
            class="w-10 h-10 rounded-full object-cover border-2 border-white/50 flex-shrink-0"
          />
          <div class="text-white">
            <div class="font-semibold text-sm">{{ authStore.profile?.first_name }} {{ authStore.profile?.last_name }}</div>
            <div class="text-white/70 text-xs">Viewing as {{ authStore.profile?.role }}</div>
          </div>
        </div>

        <!-- Back Button -->
        <Button
          variant="primary"
          size="sm"
          class="!bg-white !text-primary hover:!bg-white/90 !border-0 !shadow-lg flex items-center gap-2 !rounded-full !px-4 !py-2 flex-shrink-0"
          @click="handleStopImpersonating"
        >
          <Lucide icon="ArrowLeft" class="w-4 h-4" />
          <span class="font-medium">Back</span>
        </Button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
@keyframes pulse-glow {
  0%, 100% {
    box-shadow: 0 0 20px rgba(30, 58, 138, 0.4);
  }
  50% {
    box-shadow: 0 0 30px rgba(30, 58, 138, 0.6);
  }
}

.impersonation-banner {
  animation: pulse-glow 2s ease-in-out infinite;
}
</style>
