<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useGeneralSettingsStore } from "@/stores/generalSettings";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const generalSettingsStore = useGeneralSettingsStore();

const isLoading = ref(true);
const isSaving = ref(false);
const successMessage = ref("");
const errorMessage = ref("");

// Form data
const formData = ref({
  theme_color: "#1e40af",
  timezone: "Asia/Kuala_Lumpur",
  language: "en",
  date_format: "DD/MM/YYYY",
  time_format: "12h",
  currency: "MYR",
  currency_symbol: "RM",
  currency_position: "before" as "before" | "after",
  thousand_separator: ",",
  decimal_separator: ".",
  session_timeout: 30,
  items_per_page: 10,
  default_landing_page: "dashboard",
  email_notifications: true,
  auto_save_draft: true,
});

// Timezone options
const timezones = [
  { value: "Asia/Kuala_Lumpur", label: "Malaysia (GMT+8)" },
  { value: "Asia/Singapore", label: "Singapore (GMT+8)" },
  { value: "Asia/Jakarta", label: "Indonesia - Jakarta (GMT+7)" },
  { value: "Asia/Bangkok", label: "Thailand (GMT+7)" },
  { value: "Asia/Ho_Chi_Minh", label: "Vietnam (GMT+7)" },
  { value: "Asia/Manila", label: "Philippines (GMT+8)" },
  { value: "Asia/Tokyo", label: "Japan (GMT+9)" },
  { value: "Asia/Seoul", label: "South Korea (GMT+9)" },
  { value: "Asia/Shanghai", label: "China (GMT+8)" },
  { value: "Asia/Hong_Kong", label: "Hong Kong (GMT+8)" },
  { value: "Asia/Taipei", label: "Taiwan (GMT+8)" },
  { value: "Asia/Dubai", label: "UAE (GMT+4)" },
  { value: "Asia/Kolkata", label: "India (GMT+5:30)" },
  { value: "Europe/London", label: "UK (GMT+0/+1)" },
  { value: "Europe/Paris", label: "France (GMT+1/+2)" },
  { value: "America/New_York", label: "US Eastern (GMT-5/-4)" },
  { value: "America/Los_Angeles", label: "US Pacific (GMT-8/-7)" },
  { value: "Australia/Sydney", label: "Australia - Sydney (GMT+10/+11)" },
];

// Language options
const languages = [
  { value: "en", label: "English" },
  { value: "ms", label: "Bahasa Melayu" },
  { value: "zh", label: "中文 (Chinese)" },
];

// Date format options with current year
const currentYear = new Date().getFullYear();
const dateFormats = [
  { value: "DD/MM/YYYY", label: `DD/MM/YYYY (31/12/${currentYear})` },
  { value: "MM/DD/YYYY", label: `MM/DD/YYYY (12/31/${currentYear})` },
  { value: "YYYY-MM-DD", label: `YYYY-MM-DD (${currentYear}-12-31)` },
];

// Time format options
const timeFormats = [
  { value: "12h", label: "12-hour (2:30 PM)" },
  { value: "24h", label: "24-hour (14:30)" },
];

// Currency options
const currencies = [
  { value: "MYR", label: "Malaysian Ringgit (MYR)", symbol: "RM" },
  { value: "SGD", label: "Singapore Dollar (SGD)", symbol: "S$" },
  { value: "USD", label: "US Dollar (USD)", symbol: "$" },
  { value: "EUR", label: "Euro (EUR)", symbol: "€" },
  { value: "GBP", label: "British Pound (GBP)", symbol: "£" },
  { value: "IDR", label: "Indonesian Rupiah (IDR)", symbol: "Rp" },
  { value: "THB", label: "Thai Baht (THB)", symbol: "฿" },
  { value: "PHP", label: "Philippine Peso (PHP)", symbol: "₱" },
  { value: "VND", label: "Vietnamese Dong (VND)", symbol: "₫" },
  { value: "JPY", label: "Japanese Yen (JPY)", symbol: "¥" },
  { value: "CNY", label: "Chinese Yuan (CNY)", symbol: "¥" },
  { value: "AUD", label: "Australian Dollar (AUD)", symbol: "A$" },
  { value: "INR", label: "Indian Rupee (INR)", symbol: "₹" },
];

// Number format options
const thousandSeparators = [
  { value: ",", label: "Comma (1,234,567.89)" },
  { value: ".", label: "Dot (1.234.567,89)" },
  { value: " ", label: "Space (1 234 567.89)" },
  { value: "", label: "None (1234567.89)" },
];

const decimalSeparators = [
  { value: ".", label: "Dot (0.99)" },
  { value: ",", label: "Comma (0,99)" },
];

// Session timeout options
const sessionTimeouts = [
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes" },
  { value: 60, label: "1 hour" },
  { value: 120, label: "2 hours" },
  { value: 480, label: "8 hours" },
  { value: 0, label: "Never" },
];

// Items per page options
const itemsPerPageOptions = [
  { value: 10, label: "10 items" },
  { value: 25, label: "25 items" },
  { value: 50, label: "50 items" },
  { value: 100, label: "100 items" },
];

// Landing page options
const landingPages = [
  { value: "dashboard", label: "Dashboard" },
  { value: "orders", label: "Orders" },
  { value: "customers", label: "Customers" },
  { value: "products", label: "Products" },
];

// Preset theme colors
const presetColors = [
  { name: "Blue", value: "#1e40af" },
  { name: "Indigo", value: "#4338ca" },
  { name: "Purple", value: "#7c3aed" },
  { name: "Pink", value: "#db2777" },
  { name: "Red", value: "#dc2626" },
  { name: "Orange", value: "#ea580c" },
  { name: "Amber", value: "#d97706" },
  { name: "Green", value: "#16a34a" },
  { name: "Teal", value: "#0d9488" },
  { name: "Cyan", value: "#0891b2" },
  { name: "Slate", value: "#475569" },
];

// Currency symbol preview
// Format number with separators
const formatNumber = (num: number) => {
  const thousandSep = formData.value.thousand_separator;
  const decimalSep = formData.value.decimal_separator;
  
  const parts = num.toFixed(2).split(".");
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep);
  const decPart = parts[1];
  
  return `${intPart}${decimalSep}${decPart}`;
};

const currencyPreview = computed(() => {
  const amount = 1234567.89;
  const symbol = formData.value.currency_symbol;
  const position = formData.value.currency_position;
  const formatted = formatNumber(amount);
  return position === "before" ? `${symbol}${formatted}` : `${formatted}${symbol}`;
});

// Handle currency change
const handleCurrencyChange = (currencyCode: string) => {
  const currency = currencies.find(c => c.value === currencyCode);
  if (currency) {
    formData.value.currency = currencyCode;
    formData.value.currency_symbol = currency.symbol;
  }
};

// Apply theme color preview
const applyThemePreview = (color: string) => {
  formData.value.theme_color = color;
  generalSettingsStore.applyThemeColor(color);
};

const fetchSettings = async () => {
  isLoading.value = true;
  const { data } = await generalSettingsStore.fetchSettings();
  
  if (data) {
    formData.value = {
      theme_color: data.theme_color || "#1e40af",
      timezone: data.timezone || "Asia/Kuala_Lumpur",
      language: data.language || "en",
      date_format: data.date_format || "DD/MM/YYYY",
      time_format: data.time_format || "12h",
      currency: data.currency || "MYR",
      currency_symbol: data.currency_symbol || "RM",
      currency_position: data.currency_position || "before",
      thousand_separator: data.thousand_separator || ",",
      decimal_separator: data.decimal_separator || ".",
      session_timeout: data.session_timeout || 30,
      items_per_page: data.items_per_page || 10,
      default_landing_page: data.default_landing_page || "dashboard",
      email_notifications: data.email_notifications ?? true,
      auto_save_draft: data.auto_save_draft ?? true,
    };
    
    // Apply saved theme color
    if (data.theme_color) {
      generalSettingsStore.applyThemeColor(data.theme_color);
    }
  }
  
  isLoading.value = false;
};

const handleSave = async () => {
  isSaving.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  const { error } = await generalSettingsStore.updateSettings(formData.value);

  if (error) {
    errorMessage.value = error;
  } else {
    successMessage.value = "Settings saved successfully!";
    setTimeout(() => (successMessage.value = ""), 3000);
  }

  isSaving.value = false;
};

onMounted(() => {
  fetchSettings();
});
</script>

<template>
  <div>
    <div class="flex items-center mt-8 intro-y">
      <h2 class="mr-auto text-lg font-medium">General Settings</h2>
    </div>

    <!-- Alerts -->
    <Alert
      v-if="successMessage"
      variant="soft-success"
      class="mt-5 intro-y"
      dismissible
    >
      <Lucide icon="CheckCircle" class="w-4 h-4 mr-2" />
      {{ successMessage }}
    </Alert>
    <Alert
      v-if="errorMessage"
      variant="soft-danger"
      class="mt-5 intro-y"
      dismissible
    >
      <Lucide icon="AlertCircle" class="w-4 h-4 mr-2" />
      {{ errorMessage }}
    </Alert>

    <!-- Loading State -->
    <div v-if="isLoading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else class="grid grid-cols-12 gap-6 mt-5">
      <!-- Theme Color -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="Palette" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">Theme Color</h3>
          </div>

          <!-- Color Picker -->
          <div class="mb-4">
            <FormLabel>Custom Color</FormLabel>
            <div class="flex items-center gap-3">
              <input
                type="color"
                v-model="formData.theme_color"
                @input="applyThemePreview(formData.theme_color)"
                class="w-12 h-12 rounded-lg cursor-pointer border-2 border-slate-200"
              />
              <FormInput
                v-model="formData.theme_color"
                @input="applyThemePreview(formData.theme_color)"
                class="w-32"
                placeholder="#1e40af"
              />
            </div>
          </div>

          <!-- Preset Colors -->
          <div>
            <FormLabel>Preset Colors</FormLabel>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="color in presetColors"
                :key="color.value"
                @click="applyThemePreview(color.value)"
                :style="{ backgroundColor: color.value }"
                :class="[
                  'w-10 h-10 rounded-lg transition-all hover:scale-110',
                  formData.theme_color === color.value ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                ]"
                :title="color.name"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Currency Settings -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="DollarSign" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">Currency Settings</h3>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Currency -->
            <div class="sm:col-span-2">
              <FormLabel>Currency</FormLabel>
              <select v-model="formData.currency" @change="handleCurrencyChange(formData.currency)" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="curr in currencies" :key="curr.value" :value="curr.value">
                  {{ curr.label }}
                </option>
              </select>
            </div>

            <!-- Currency Symbol -->
            <div>
              <FormLabel class="block mb-1">Currency Symbol</FormLabel>
              <FormInput v-model="formData.currency_symbol" class="w-24" />
            </div>

            <!-- Currency Position -->
            <div>
              <FormLabel>Symbol Position</FormLabel>
              <select v-model="formData.currency_position" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option value="before">Before ({{ formData.currency_symbol }}100)</option>
                <option value="after">After (100{{ formData.currency_symbol }})</option>
              </select>
            </div>

            <!-- Thousand Separator -->
            <div>
              <FormLabel>Thousand Separator</FormLabel>
              <select v-model="formData.thousand_separator" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="sep in thousandSeparators" :key="sep.value" :value="sep.value">
                  {{ sep.label }}
                </option>
              </select>
            </div>

            <!-- Decimal Separator -->
            <div>
              <FormLabel>Decimal Separator</FormLabel>
              <select v-model="formData.decimal_separator" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="sep in decimalSeparators" :key="sep.value" :value="sep.value">
                  {{ sep.label }}
                </option>
              </select>
            </div>

            <!-- Preview -->
            <div class="sm:col-span-2 p-3 bg-slate-100 dark:bg-darkmode-400 rounded-lg">
              <span class="text-xs text-slate-500">Preview:</span>
              <p class="text-lg font-semibold text-primary">{{ currencyPreview }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Regional Settings -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="Globe" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">Regional Settings</h3>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Timezone -->
            <div>
              <FormLabel>Timezone</FormLabel>
              <select v-model="formData.timezone" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="tz in timezones" :key="tz.value" :value="tz.value">
                  {{ tz.label }}
                </option>
              </select>
            </div>

            <!-- Language -->
            <div>
              <FormLabel>Language</FormLabel>
              <select v-model="formData.language" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="lang in languages" :key="lang.value" :value="lang.value">
                  {{ lang.label }}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Date & Time Format -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="Calendar" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">Date & Time Format</h3>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Date Format -->
            <div>
              <FormLabel>Date Format</FormLabel>
              <select v-model="formData.date_format" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="format in dateFormats" :key="format.value" :value="format.value">
                  {{ format.label }}
                </option>
              </select>
            </div>

            <!-- Time Format -->
            <div>
              <FormLabel>Time Format</FormLabel>
              <select v-model="formData.time_format" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="format in timeFormats" :key="format.value" :value="format.value">
                  {{ format.label }}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- System Settings -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="Settings2" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">System Settings</h3>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <!-- Session Timeout -->
            <div>
              <FormLabel>Session Timeout</FormLabel>
              <select v-model="formData.session_timeout" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="timeout in sessionTimeouts" :key="timeout.value" :value="timeout.value">
                  {{ timeout.label }}
                </option>
              </select>
              <p class="text-xs text-slate-500 mt-1">Auto-logout after inactivity</p>
            </div>

            <!-- Items Per Page -->
            <div>
              <FormLabel>Items Per Page</FormLabel>
              <select v-model="formData.items_per_page" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="option in itemsPerPageOptions" :key="option.value" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </div>

            <!-- Default Landing Page -->
            <div class="sm:col-span-2">
              <FormLabel>Default Landing Page</FormLabel>
              <select v-model="formData.default_landing_page" class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent">
                <option v-for="page in landingPages" :key="page.value" :value="page.value">
                  {{ page.label }}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Preferences -->
      <div class="col-span-12 lg:col-span-6 intro-y flex">
        <div class="box p-5 flex-1">
          <div class="flex items-center gap-3 mb-5">
            <Lucide icon="ToggleLeft" class="w-5 h-5 text-primary" />
            <h3 class="text-base font-medium">Preferences</h3>
          </div>

          <div class="space-y-4">
            <!-- Email Notifications -->
            <div class="flex items-center justify-between p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
              <div>
                <p class="font-medium">Email Notifications</p>
                <p class="text-xs text-slate-500">Receive email alerts for important events</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" v-model="formData.email_notifications" class="sr-only peer" />
                <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <!-- Auto-save Draft -->
            <div class="flex items-center justify-between p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
              <div>
                <p class="font-medium">Auto-save Drafts</p>
                <p class="text-xs text-slate-500">Automatically save documents as drafts</p>
              </div>
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" v-model="formData.auto_save_draft" class="sr-only peer" />
                <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Save Button -->
    <div class="flex justify-end mt-5 intro-y">
      <Button
        variant="primary"
        class="w-full sm:w-auto"
        :disabled="isSaving"
        @click="handleSave"
      >
        <Lucide v-if="isSaving" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
        <Lucide v-else icon="Save" class="w-4 h-4 mr-2" />
        {{ isSaving ? "Saving..." : "Save Settings" }}
      </Button>
    </div>
  </div>
</template>
