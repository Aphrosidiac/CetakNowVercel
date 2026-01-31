<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { supabase } from "@/lib/supabase";
import { FormInput } from "@/components/Base/Form";
import Button from "@/components/Base/Button";
import Alert from "@/components/Base/Alert";
import logoUrl from "@/assets/images/logo.svg";
import illustrationUrl from "@/assets/images/illustration.svg";

const router = useRouter();
const authStore = useAuthStore();

const newPassword = ref("");
const confirmPassword = ref("");
const errorMessage = ref("");
const successMessage = ref("");
const isLoading = ref(false);
const isValidSession = ref(false);
const isCheckingSession = ref(true);

onMounted(async () => {
  try {
    // Check if we have a valid recovery session from the URL hash or existing session
    const hash = window.location.hash;
    
    if (hash && hash.includes("type=recovery")) {
      // Wait a moment for Supabase to process the token
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        isValidSession.value = true;
      } else {
        errorMessage.value = "Invalid or expired password reset link. Please request a new one.";
      }
    } else {
      // Check if user came here with an existing recovery session
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        isValidSession.value = true;
      } else {
        errorMessage.value = "Invalid or expired password reset link. Please request a new one.";
      }
    }
  } catch (err) {
    errorMessage.value = "An error occurred while verifying your session.";
  } finally {
    isCheckingSession.value = false;
  }
});

const handleResetPassword = async () => {
  errorMessage.value = "";
  successMessage.value = "";

  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = "Passwords do not match";
    return;
  }

  if (newPassword.value.length < 6) {
    errorMessage.value = "Password must be at least 6 characters";
    return;
  }

  isLoading.value = true;

  try {
    const { error } = await authStore.updatePassword(newPassword.value);
    
    if (error) {
      errorMessage.value = error;
    } else {
      successMessage.value = "Password updated successfully! Redirecting to login...";
      // Sign out and redirect to login
      await authStore.signOut();
      setTimeout(() => {
        router.push({ name: "login" });
      }, 2000);
    }
  } catch (err) {
    errorMessage.value = "An unexpected error occurred";
  } finally {
    isLoading.value = false;
  }
};

const goToLogin = () => {
  router.push({ name: "login" });
};
</script>

<template>
  <div
    :class="[
      'p-3 sm:px-8 relative h-screen lg:overflow-hidden bg-primary xl:bg-white dark:bg-darkmode-800 xl:dark:bg-darkmode-600',
      'before:hidden before:xl:block before:content-[\'\'] before:w-[57%] before:-mt-[28%] before:-mb-[16%] before:-ml-[13%] before:absolute before:inset-y-0 before:left-0 before:transform before:rotate-[-4.5deg] before:bg-primary/20 before:rounded-[100%] before:dark:bg-darkmode-400',
      'after:hidden after:xl:block after:content-[\'\'] after:w-[57%] after:-mt-[20%] after:-mb-[13%] after:-ml-[13%] after:absolute after:inset-y-0 after:left-0 after:transform after:rotate-[-4.5deg] after:bg-primary after:rounded-[100%] after:dark:bg-darkmode-700',
    ]"
  >
    <div class="container relative z-10 sm:px-10">
      <div class="block grid-cols-2 gap-4 xl:grid">
        <!-- BEGIN: Info -->
        <div class="flex-col hidden min-h-screen xl:flex">
          <a href="" class="flex items-center pt-5 -intro-x">
            <img
              alt="CetakNow Logo"
              class="h-6"
              :src="logoUrl"
            />
          </a>
          <div class="my-auto">
            <img
              alt="CetakNow Illustration"
              class="w-1/2 -mt-16 -intro-x"
              :src="illustrationUrl"
            />
            <div
              class="mt-10 text-4xl font-medium leading-tight text-white -intro-x"
            >
              Reset your password <br />
              and get back to work.
            </div>
            <div
              class="mt-5 text-lg text-white -intro-x text-opacity-70 dark:text-slate-400"
            >
              Enter your new password below
            </div>
          </div>
        </div>
        <!-- END: Info -->
        <!-- BEGIN: Form -->
        <div class="flex h-screen py-5 my-10 xl:h-auto xl:py-0 xl:my-0">
          <div
            class="w-full px-5 py-8 mx-auto my-auto bg-white rounded-md shadow-md xl:ml-20 dark:bg-darkmode-600 xl:bg-transparent sm:px-8 xl:p-0 xl:shadow-none sm:w-3/4 lg:w-2/4 xl:w-auto"
          >
            <h2
              class="text-2xl font-bold text-center intro-x xl:text-3xl xl:text-left"
            >
              Reset Password
            </h2>
            <div class="mt-2 text-center intro-x text-slate-400 xl:hidden">
              Enter your new password below.
            </div>

            <!-- Success Alert -->
            <Alert
              v-if="successMessage"
              variant="soft-success"
              class="mt-5 intro-x"
            >
              {{ successMessage }}
            </Alert>

            <!-- Error Alert -->
            <Alert
              v-if="errorMessage"
              variant="soft-danger"
              class="mt-5 intro-x"
            >
              {{ errorMessage }}
            </Alert>

            <!-- Loading state -->
            <div v-if="isCheckingSession" class="mt-8 intro-x text-center">
              <div class="text-slate-500">Verifying your session...</div>
            </div>

            <form v-else-if="isValidSession && !successMessage" @submit.prevent="handleResetPassword" class="mt-8 intro-x">
              <FormInput
                v-model="newPassword"
                type="password"
                class="block px-4 py-3 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="New Password"
                required
              />
              <FormInput
                v-model="confirmPassword"
                type="password"
                class="block px-4 py-3 mt-4 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="Confirm New Password"
                required
              />
              <div class="mt-5 text-center intro-x xl:mt-8 xl:text-left">
                <Button
                  type="submit"
                  variant="primary"
                  class="w-full px-4 py-3 align-top xl:w-40 xl:mr-3"
                  :disabled="isLoading"
                >
                  {{ isLoading ? "Updating..." : "Update Password" }}
                </Button>
                <Button
                  type="button"
                  variant="outline-secondary"
                  class="w-full px-4 py-3 mt-3 align-top xl:w-32 xl:mt-0"
                  @click="goToLogin"
                >
                  Cancel
                </Button>
              </div>
            </form>

            <div v-else-if="!isValidSession && !isCheckingSession" class="mt-8 intro-x">
              <Button
                variant="primary"
                class="w-full px-4 py-3"
                @click="goToLogin"
              >
                Back to Login
              </Button>
            </div>
          </div>
        </div>
        <!-- END: Form -->
      </div>
    </div>
  </div>
</template>
