<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { FormInput, FormCheck } from "@/components/Base/Form";
import Button from "@/components/Base/Button";
import Alert from "@/components/Base/Alert";
import logoUrl from "@/assets/images/logo.svg";
import illustrationUrl from "@/assets/images/illustration.svg";

const router = useRouter();
const authStore = useAuthStore();

const email = ref("");
const password = ref("");
const rememberMe = ref(false);
const errorMessage = ref("");
const isLoading = ref(false);

// Check if user is already logged in and redirect immediately
onMounted(async () => {
  try {
    // Wait for auth to initialize if needed
    if (authStore.loading) {
      await authStore.initialize();
    }
    
    // If already authenticated, redirect to dashboard
    if (authStore.isAuthenticated && authStore.profile) {
      console.log("Already logged in, redirecting to dashboard");
      router.replace({ name: "dashboard" });
    } else if (!authStore.isAuthenticated) {
      // Clear any stale error messages
      errorMessage.value = "";
    }
  } catch (err) {
    console.error("Error checking auth status on login page:", err);
    // Clear auth state on error
    errorMessage.value = "";
  }
});

const handleLogin = async () => {
  errorMessage.value = "";
  isLoading.value = true;

  try {
    // If already authenticated, just redirect
    if (authStore.isAuthenticated && authStore.profile) {
      console.log("Already authenticated, redirecting...");
      router.replace({ name: "dashboard" });
      return;
    }

    const { error } = await authStore.signIn(email.value, password.value);
    
    if (error) {
      errorMessage.value = error;
    } else {
      router.push({ name: "dashboard" });
    }
  } catch (err) {
    console.error("Login error:", err);
    errorMessage.value = "An unexpected error occurred";
  } finally {
    isLoading.value = false;
  }
};

const goToRegister = () => {
  router.push({ name: "register" });
};
</script>

<template>
  <div
    :class="[
      'fixed inset-0 overflow-auto xl:relative xl:min-h-screen w-full xl:overflow-hidden bg-primary xl:bg-white dark:bg-darkmode-800 xl:dark:bg-darkmode-600',
      'before:hidden before:xl:block before:content-[\'\'] before:w-[57%] before:-mt-[28%] before:-mb-[16%] before:-ml-[13%] before:absolute before:inset-y-0 before:left-0 before:transform before:rotate-[-4.5deg] before:bg-primary/20 before:rounded-[100%] before:dark:bg-darkmode-400',
      'after:hidden after:xl:block after:content-[\'\'] after:w-[57%] after:-mt-[20%] after:-mb-[13%] after:-ml-[13%] after:absolute after:inset-y-0 after:left-0 after:transform after:rotate-[-4.5deg] after:bg-primary after:rounded-[100%] after:dark:bg-darkmode-700',
    ]"
  >
    <div class="relative z-10 px-4 sm:px-10 xl:container">
      <!-- Mobile Logo -->
      <div class="flex justify-center pt-6 pb-4 xl:hidden">
        <a href="" class="flex items-center -intro-x">
          <img
            alt="CetakNow Logo"
            class="h-10"
            :src="logoUrl"
          />
        </a>
      </div>
      <div class="block grid-cols-2 gap-4 xl:grid">
        <!-- BEGIN: Login Info -->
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
              A few more clicks to <br />
              sign in to your account.
            </div>
            <div
              class="mt-5 text-lg text-white -intro-x text-opacity-70 dark:text-slate-400"
            >
              Manage your printing business efficiently
            </div>
          </div>
        </div>
        <!-- END: Login Info -->
        <!-- BEGIN: Login Form -->
        <div class="flex py-4 xl:h-auto xl:py-0 xl:my-0">
          <div
            class="w-full px-5 py-8 mx-auto my-auto bg-white rounded-md shadow-md xl:ml-20 dark:bg-darkmode-600 xl:bg-transparent sm:px-8 xl:p-0 xl:shadow-none sm:w-3/4 lg:w-2/4 xl:w-auto"
          >
            <h2
              class="text-2xl font-bold text-center intro-x xl:text-3xl xl:text-left"
            >
              Sign In
            </h2>
            <div class="mt-2 text-center intro-x text-slate-400 xl:hidden">
              A few more clicks to sign in to your account.
            </div>

            <!-- Error Alert -->
            <Alert
              v-if="errorMessage"
              variant="soft-danger"
              class="mt-5 intro-x"
              dismissible
            >
              {{ errorMessage }}
            </Alert>

            <form @submit.prevent="handleLogin" class="mt-8 intro-x">
              <FormInput
                v-model="email"
                type="email"
                class="block px-4 py-3 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="Email"
                required
              />
              <FormInput
                v-model="password"
                type="password"
                class="block px-4 py-3 mt-4 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="Password"
                required
              />
              <div
                class="flex mt-4 text-xs intro-x text-slate-600 dark:text-slate-500 sm:text-sm"
              >
                <div class="flex items-center mr-auto">
                  <FormCheck.Input
                    id="remember-me"
                    v-model="rememberMe"
                    type="checkbox"
                    class="mr-2 border"
                  />
                  <label class="cursor-pointer select-none" for="remember-me">
                    Remember me
                  </label>
                </div>
                <router-link :to="{ name: 'forgot-password' }" class="text-primary">Forgot Password?</router-link>
              </div>
              <div class="mt-5 text-center intro-x xl:mt-8 xl:text-left">
                <Button
                  type="submit"
                  variant="primary"
                  class="w-full px-4 py-3 align-top xl:w-32 xl:mr-3"
                  :disabled="isLoading"
                >
                  {{ isLoading ? "Signing in..." : "Login" }}
                </Button>
                <Button
                  type="button"
                  variant="outline-secondary"
                  class="w-full px-4 py-3 mt-3 align-top xl:w-32 xl:mt-0"
                  @click="goToRegister"
                >
                  Register
                </Button>
              </div>
            </form>
            <div
              class="mt-10 text-center intro-x xl:mt-24 text-slate-600 dark:text-slate-500 xl:text-left"
            >
              By signing in, you agree to our
              <router-link :to="{ name: 'terms-and-conditions' }" class="text-primary dark:text-slate-200">
                Terms and Conditions
              </router-link>
              &
              <router-link :to="{ name: 'privacy-policy' }" class="text-primary dark:text-slate-200">
                Privacy Policy
              </router-link>
            </div>
          </div>
        </div>
        <!-- END: Login Form -->
      </div>
    </div>
  </div>
</template>
