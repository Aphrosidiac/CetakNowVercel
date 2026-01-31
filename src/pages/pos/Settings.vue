<script setup lang="ts">
import { ref, onMounted } from "vue";
import { usePosSettingsStore } from "@/stores/posSettings";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const posSettings = usePosSettingsStore();
const authStore = useAuthStore();

const loading = ref(true);
const saving = ref(false);
const formError = ref("");
const formSuccess = ref("");

// Form data
const formData = ref({
  tax_enabled: true,
  tax_rate: "6",
  tax_name: "SST",
  currency: "MYR",
  currency_symbol: "RM",
  receipt_header: "",
  receipt_footer: "",
  receipt_address: "",
  receipt_phone: "",
});

onMounted(async () => {
  try {
    await posSettings.fetchSettings();
    
    // Populate form with current settings
    formData.value = {
      tax_enabled: posSettings.settings.tax_enabled === "true",
      tax_rate: posSettings.settings.tax_rate || "6",
      tax_name: posSettings.settings.tax_name || "SST",
      currency: posSettings.settings.currency || "MYR",
      currency_symbol: posSettings.settings.currency_symbol || "RM",
      receipt_header: posSettings.settings.receipt_header || "",
      receipt_footer: posSettings.settings.receipt_footer || "",
      receipt_address: posSettings.settings.receipt_address || "",
      receipt_phone: posSettings.settings.receipt_phone || "",
    };
  } catch (err) {
    console.error("Error loading POS settings:", err);
    formError.value = "Failed to load settings";
  } finally {
    loading.value = false;
  }
});

const saveSettings = async () => {
  saving.value = true;
  formError.value = "";

  const updates: Record<string, string> = {
    tax_enabled: formData.value.tax_enabled ? "true" : "false",
    tax_rate: formData.value.tax_rate,
    tax_name: formData.value.tax_name,
    currency: formData.value.currency,
    currency_symbol: formData.value.currency_symbol,
    receipt_header: formData.value.receipt_header,
    receipt_footer: formData.value.receipt_footer,
    receipt_address: formData.value.receipt_address,
    receipt_phone: formData.value.receipt_phone,
  };

  const { error } = await posSettings.updateMultipleSettings(updates);

  saving.value = false;

  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Settings saved successfully!";
    setTimeout(() => formSuccess.value = "", 3000);
  }
};

const isAdmin = authStore.isAdmin;
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <h2 class="text-lg font-medium">POS Settings</h2>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mt-5">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5">
      {{ formSuccess }}
    </Alert>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Settings Form -->
    <div v-else class="mt-5 space-y-5">
      <!-- Tax Settings -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4 flex items-center gap-2">
          <Lucide icon="Percent" class="w-5 h-5 text-primary" />
          Tax Settings
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="flex items-center gap-3">
            <label class="flex items-center cursor-pointer">
              <input
                type="checkbox"
                v-model="formData.tax_enabled"
                class="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary"
                :disabled="!isAdmin"
              />
              <span class="ml-2 text-sm">Enable Tax</span>
            </label>
          </div>
          
          <div>
            <FormLabel>Tax Name</FormLabel>
            <FormInput
              v-model="formData.tax_name"
              placeholder="e.g., SST, GST, VAT"
              :disabled="!isAdmin || !formData.tax_enabled"
            />
          </div>
          
          <div>
            <FormLabel>Tax Rate (%)</FormLabel>
            <FormInput
              v-model="formData.tax_rate"
              type="number"
              step="0.01"
              min="0"
              max="100"
              placeholder="e.g., 6"
              :disabled="!isAdmin || !formData.tax_enabled"
            />
          </div>
        </div>
      </div>

      <!-- Currency Settings -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4 flex items-center gap-2">
          <Lucide icon="DollarSign" class="w-5 h-5 text-primary" />
          Currency Settings
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FormLabel>Currency Code</FormLabel>
            <FormInput
              v-model="formData.currency"
              placeholder="e.g., MYR, USD, SGD"
              :disabled="!isAdmin"
            />
          </div>
          
          <div>
            <FormLabel>Currency Symbol</FormLabel>
            <FormInput
              v-model="formData.currency_symbol"
              placeholder="e.g., RM, $, S$"
              :disabled="!isAdmin"
            />
          </div>
        </div>
      </div>

      <!-- Receipt Settings -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4 flex items-center gap-2">
          <Lucide icon="Receipt" class="w-5 h-5 text-primary" />
          Receipt Settings
        </h3>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FormLabel>Receipt Header (Business Name)</FormLabel>
            <FormInput
              v-model="formData.receipt_header"
              placeholder="e.g., CetakNow Printing Services"
              :disabled="!isAdmin"
            />
          </div>
          
          <div>
            <FormLabel>Phone Number</FormLabel>
            <FormInput
              v-model="formData.receipt_phone"
              placeholder="e.g., +60 12-345 6789"
              :disabled="!isAdmin"
            />
          </div>
          
          <div class="md:col-span-2">
            <FormLabel>Business Address</FormLabel>
            <FormTextarea
              v-model="formData.receipt_address"
              placeholder="Enter your business address..."
              rows="2"
              :disabled="!isAdmin"
            />
          </div>
          
          <div class="md:col-span-2">
            <FormLabel>Receipt Footer Message</FormLabel>
            <FormInput
              v-model="formData.receipt_footer"
              placeholder="e.g., Thank you for your business!"
              :disabled="!isAdmin"
            />
          </div>
        </div>
      </div>

      <!-- Preview -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4 flex items-center gap-2">
          <Lucide icon="Eye" class="w-5 h-5 text-primary" />
          Receipt Preview
        </h3>
        
        <div class="max-w-xs mx-auto bg-white border border-slate-200 rounded-lg p-4 font-mono text-sm">
          <div class="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
            <div class="font-bold">{{ formData.receipt_header || 'Business Name' }}</div>
            <div v-if="formData.receipt_address" class="text-xs text-slate-500 mt-1 whitespace-pre-line">
              {{ formData.receipt_address }}
            </div>
            <div v-if="formData.receipt_phone" class="text-xs text-slate-500">
              {{ formData.receipt_phone }}
            </div>
          </div>
          
          <div class="space-y-1 text-xs">
            <div class="flex justify-between">
              <span>Sample Item</span>
              <span>{{ formData.currency_symbol }} 10.00</span>
            </div>
            <div class="flex justify-between">
              <span>Another Item x2</span>
              <span>{{ formData.currency_symbol }} 20.00</span>
            </div>
          </div>
          
          <div class="border-t border-dashed border-slate-300 mt-3 pt-3 space-y-1 text-xs">
            <div class="flex justify-between">
              <span>Subtotal</span>
              <span>{{ formData.currency_symbol }} 30.00</span>
            </div>
            <div v-if="formData.tax_enabled" class="flex justify-between">
              <span>{{ formData.tax_name }} ({{ formData.tax_rate }}%)</span>
              <span>{{ formData.currency_symbol }} {{ (30 * parseFloat(formData.tax_rate || '0') / 100).toFixed(2) }}</span>
            </div>
            <div class="flex justify-between font-bold">
              <span>Total</span>
              <span>{{ formData.currency_symbol }} {{ formData.tax_enabled ? (30 + 30 * parseFloat(formData.tax_rate || '0') / 100).toFixed(2) : '30.00' }}</span>
            </div>
          </div>
          
          <div class="text-center text-xs text-slate-500 mt-3 pt-3 border-t border-dashed border-slate-300">
            {{ formData.receipt_footer || 'Thank you!' }}
          </div>
        </div>
      </div>

      <!-- Save Button -->
      <div v-if="isAdmin" class="flex justify-end">
        <Button
          variant="primary"
          :disabled="saving"
          @click="saveSettings"
        >
          <Lucide v-if="saving" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          <Lucide v-else icon="Save" class="w-4 h-4 mr-2" />
          Save Settings
        </Button>
      </div>

      <Alert v-if="!isAdmin" variant="soft-warning" class="mt-5">
        <div class="flex items-center gap-2">
          <Lucide icon="Lock" class="w-4 h-4" />
          Only administrators can modify POS settings.
        </div>
      </Alert>
    </div>
  </div>
</template>
