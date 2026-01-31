<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { FormInput, FormCheck } from "@/components/Base/Form";
import Button from "@/components/Base/Button";
import Alert from "@/components/Base/Alert";
import logoUrl from "@/assets/images/logo.svg";
import illustrationUrl from "@/assets/images/illustration.svg";

const router = useRouter();
const authStore = useAuthStore();

const firstName = ref("");
const lastName = ref("");
const email = ref("");
const password = ref("");
const passwordConfirmation = ref("");
const userType = ref<"staff" | "internship" | "vendor">("staff");
const agreeToTerms = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const isLoading = ref(false);

// User type options
const userTypeOptions = [
  { value: "staff", label: "Staff", description: "Full-time or part-time employee" },
  { value: "internship", label: "Internship", description: "Intern or trainee" },
  { value: "vendor", label: "Vendor", description: "External vendor or supplier" },
];

// Password strength calculation
const passwordStrength = computed(() => {
  const pwd = password.value;
  let strength = 0;
  if (pwd.length >= 8) strength++;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++;
  if (/\d/.test(pwd)) strength++;
  if (/[^a-zA-Z0-9]/.test(pwd)) strength++;
  return strength;
});

const handleRegister = async () => {
  errorMessage.value = "";
  successMessage.value = "";

  // Validation
  if (password.value !== passwordConfirmation.value) {
    errorMessage.value = "Passwords do not match";
    return;
  }

  if (password.value.length < 6) {
    errorMessage.value = "Password must be at least 6 characters";
    return;
  }

  if (!agreeToTerms.value) {
    errorMessage.value = "You must agree to the terms and conditions";
    return;
  }

  isLoading.value = true;

  try {
    const { error } = await authStore.signUp(
      email.value,
      password.value,
      firstName.value,
      lastName.value,
      userType.value
    );

    if (error) {
      errorMessage.value = error;
    } else {
      successMessage.value = "Registration successful! Please check your email to verify your account.";
      // Clear form
      firstName.value = "";
      lastName.value = "";
      email.value = "";
      password.value = "";
      passwordConfirmation.value = "";
      userType.value = "staff";
      agreeToTerms.value = false;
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
        <!-- BEGIN: Register Info -->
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
              sign up to your account.
            </div>
            <div
              class="mt-5 text-lg text-white -intro-x text-opacity-70 dark:text-slate-400"
            >
              Manage your printing business efficiently
            </div>
          </div>
        </div>
        <!-- END: Register Info -->
        <!-- BEGIN: Register Form -->
        <div class="flex py-4 xl:h-auto xl:py-0 xl:my-0">
          <div
            class="w-full px-5 py-8 mx-auto my-auto bg-white rounded-md shadow-md xl:ml-20 dark:bg-darkmode-600 xl:bg-transparent sm:px-8 xl:p-0 xl:shadow-none sm:w-3/4 lg:w-2/4 xl:w-auto"
          >
            <h2
              class="text-2xl font-bold text-center intro-x xl:text-3xl xl:text-left"
            >
              Sign Up
            </h2>
            <div
              class="mt-2 text-center intro-x text-slate-400 dark:text-slate-400 xl:hidden"
            >
              A few more clicks to sign up to your account.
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
              dismissible
            >
              {{ errorMessage }}
            </Alert>

            <form @submit.prevent="handleRegister" class="mt-8 intro-x">
              <FormInput
                v-model="firstName"
                type="text"
                class="block px-4 py-3 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="First Name"
                required
              />
              <FormInput
                v-model="lastName"
                type="text"
                class="block px-4 py-3 mt-4 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="Last Name"
                required
              />
              
              <!-- User Type Selection -->
              <div class="mt-4 intro-x">
                <label class="block mb-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                  User Type <span class="text-danger">*</span>
                </label>
                <div class="grid grid-cols-3 gap-3">
                  <label
                    v-for="option in userTypeOptions"
                    :key="option.value"
                    :class="[
                      'relative flex flex-col items-center p-3 border-2 rounded-lg cursor-pointer transition-all',
                      userType === option.value
                        ? 'border-primary bg-primary/5 dark:bg-primary/10'
                        : 'border-slate-200 dark:border-darkmode-400 hover:border-primary/50'
                    ]"
                  >
                    <input
                      type="radio"
                      :value="option.value"
                      v-model="userType"
                      class="sr-only"
                    />
                    <span
                      :class="[
                        'text-sm font-medium',
                        userType === option.value ? 'text-primary' : 'text-slate-700 dark:text-slate-300'
                      ]"
                    >
                      {{ option.label }}
                    </span>
                    <span class="mt-1 text-xs text-center text-slate-500 dark:text-slate-400">
                      {{ option.description }}
                    </span>
                  </label>
                </div>
              </div>

              <FormInput
                v-model="email"
                type="email"
                class="block px-4 py-3 mt-4 intro-x login__input min-w-full xl:min-w-[350px]"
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
              <!-- Password Strength Indicator -->
              <div class="grid w-full h-1 grid-cols-12 gap-4 mt-3 intro-x">
                <div
                  class="h-full col-span-3 rounded"
                  :class="passwordStrength >= 1 ? 'bg-success' : 'bg-slate-100 dark:bg-darkmode-800'"
                ></div>
                <div
                  class="h-full col-span-3 rounded"
                  :class="passwordStrength >= 2 ? 'bg-success' : 'bg-slate-100 dark:bg-darkmode-800'"
                ></div>
                <div
                  class="h-full col-span-3 rounded"
                  :class="passwordStrength >= 3 ? 'bg-success' : 'bg-slate-100 dark:bg-darkmode-800'"
                ></div>
                <div
                  class="h-full col-span-3 rounded"
                  :class="passwordStrength >= 4 ? 'bg-success' : 'bg-slate-100 dark:bg-darkmode-800'"
                ></div>
              </div>
              <FormInput
                v-model="passwordConfirmation"
                type="password"
                class="block px-4 py-3 mt-4 intro-x login__input min-w-full xl:min-w-[350px]"
                placeholder="Password Confirmation"
                required
              />
              <div
                class="flex items-center mt-4 text-xs intro-x text-slate-600 dark:text-slate-500 sm:text-sm"
              >
                <FormCheck.Input
                  id="agree-terms"
                  v-model="agreeToTerms"
                  type="checkbox"
                  class="mr-2 border"
                />
                <label class="cursor-pointer select-none" for="agree-terms">
                  I agree to the
                </label>
                <router-link :to="{ name: 'terms-and-conditions' }" class="ml-1 text-primary dark:text-slate-200">
                  Terms and Conditions
                </router-link>
                &
                <router-link :to="{ name: 'privacy-policy' }" class="ml-1 text-primary dark:text-slate-200">
                  Privacy Policy
                </router-link>
              </div>
              <div class="mt-5 text-center intro-x xl:mt-8 xl:text-left">
                <Button
                  type="submit"
                  variant="primary"
                  class="w-full px-4 py-3 align-top xl:w-32 xl:mr-3"
                  :disabled="isLoading"
                >
                  {{ isLoading ? "Registering..." : "Register" }}
                </Button>
                <Button
                  type="button"
                  variant="outline-secondary"
                  class="w-full px-4 py-3 mt-3 align-top xl:w-32 xl:mt-0"
                  @click="goToLogin"
                >
                  Sign in
                </Button>
              </div>
            </form>
          </div>
        </div>
        <!-- END: Register Form -->
      </div>
    </div>
  </div>
</template>
