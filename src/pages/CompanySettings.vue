<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useAuthStore } from "@/stores/auth";
import { supabase } from "@/lib/supabase";
import Lucide from "@/components/Base/Lucide";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Alert from "@/components/Base/Alert";

const authStore = useAuthStore();

interface CompanySettings {
  id?: string;
  company_name: string;
  registration_number: string;
  tax_number: string;
  sst_number: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone: string;
  fax: string;
  email: string;
  website: string;
  logo_url: string | null;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_swift_code: string;
}

const settings = ref<CompanySettings>({
  company_name: "",
  registration_number: "",
  tax_number: "",
  sst_number: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  phone: "",
  fax: "",
  email: "",
  website: "",
  logo_url: null,
  bank_name: "",
  bank_account_name: "",
  bank_account_number: "",
  bank_swift_code: "",
});

const isLoading = ref(false);
const isSaving = ref(false);
const isUploadingLogo = ref(false);
const successMessage = ref("");
const errorMessage = ref("");
const fileInput = ref<HTMLInputElement | null>(null);

const fetchSettings = async () => {
  isLoading.value = true;
  try {
    const { data, error } = await supabase
      .from("company_settings")
      .select("*")
      .single();

    if (error && error.code !== "PGRST116") {
      throw error;
    }

    if (data) {
      settings.value = { ...settings.value, ...data };
    }
  } catch (err) {
    console.error("Error fetching company settings:", err);
  } finally {
    isLoading.value = false;
  }
};

const handleSave = async () => {
  isSaving.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    const payload = {
      ...settings.value,
      updated_at: new Date().toISOString(),
    };

    if (settings.value.id) {
      // Update existing
      const { error } = await supabase
        .from("company_settings")
        .update(payload)
        .eq("id", settings.value.id);

      if (error) throw error;
    } else {
      // Insert new
      const { data, error } = await supabase
        .from("company_settings")
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      if (data) settings.value.id = data.id;
    }

    successMessage.value = "Company settings saved successfully!";
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to save settings";
  } finally {
    isSaving.value = false;
  }
};

const triggerFileInput = () => {
  fileInput.value?.click();
};

const handleLogoChange = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  // Validate file type (including SVG)
  const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
  if (!validTypes.includes(file.type)) {
    errorMessage.value = "Please select an image file (JPG, PNG, GIF, WebP, or SVG)";
    return;
  }

  // Validate file size (max 2MB)
  if (file.size > 2 * 1024 * 1024) {
    errorMessage.value = "Image size must be less than 2MB";
    return;
  }

  isUploadingLogo.value = true;
  errorMessage.value = "";

  try {
    const fileExt = file.name.split(".").pop();
    const fileName = `company-logo-${Date.now()}.${fileExt}`;
    const filePath = `logos/${fileName}`;

    // Upload to Supabase storage
    const { error: uploadError } = await supabase.storage
      .from("company")
      .upload(filePath, file, { upsert: true });

    if (uploadError) throw uploadError;

    // Get public URL
    const { data: urlData } = supabase.storage
      .from("company")
      .getPublicUrl(filePath);

    settings.value.logo_url = urlData.publicUrl;
    
    // Auto-save to database after logo upload
    await handleSave();
    successMessage.value = "Logo uploaded and saved successfully!";
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to upload logo";
  } finally {
    isUploadingLogo.value = false;
    if (target) target.value = "";
  }
};

const removeLogo = async () => {
  settings.value.logo_url = null;
  // Auto-save to database after removing logo
  await handleSave();
};

onMounted(() => {
  fetchSettings();
});
</script>

<template>
  <div>
    <div class="flex items-center mt-8 intro-y">
      <h2 class="mr-auto text-lg font-medium">Company Settings</h2>
    </div>

    <!-- Alerts -->
    <Alert
      v-if="successMessage"
      variant="soft-success"
      class="mt-5 intro-y"
      dismissible
    >
      {{ successMessage }}
    </Alert>
    <Alert
      v-if="errorMessage"
      variant="soft-danger"
      class="mt-5 intro-y"
      dismissible
    >
      {{ errorMessage }}
    </Alert>

    <div class="grid grid-cols-12 gap-6 mt-5">
      <!-- Company Logo -->
      <div class="col-span-12 lg:col-span-4 2xl:col-span-3">
        <div class="intro-y box p-5">
          <div class="flex items-center gap-3 mb-4">
            <h3 class="text-sm font-medium text-primary uppercase tracking-wide">Company Logo</h3>
            <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
          </div>
          
          <div class="border-2 border-dashed rounded-md p-5 border-slate-200/60 dark:border-darkmode-400">
            <div class="relative h-32 mx-auto flex items-center justify-center">
              <img
                v-if="settings.logo_url"
                :src="settings.logo_url"
                alt="Company Logo"
                class="max-h-full max-w-full object-contain"
              />
              <div
                v-else
                class="w-full h-full bg-slate-100 dark:bg-darkmode-400 flex items-center justify-center rounded-md"
              >
                <Lucide icon="Building2" class="w-16 h-16 text-slate-400" />
              </div>
            </div>
            <div class="mt-4 flex gap-2">
              <Button
                type="button"
                variant="primary"
                class="flex-1"
                :disabled="isUploadingLogo"
                @click="triggerFileInput"
              >
                {{ isUploadingLogo ? "Uploading..." : "Upload Logo" }}
              </Button>
              <Button
                v-if="settings.logo_url"
                type="button"
                variant="outline-danger"
                @click="removeLogo"
              >
                <Lucide icon="Trash2" class="w-4 h-4" />
              </Button>
            </div>
            <input
              ref="fileInput"
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml,.svg"
              class="hidden"
              @change="handleLogoChange"
            />
            <p class="mt-2 text-xs text-slate-500 text-center">
              Recommended: 300x100px, PNG, JPG or SVG, max 2MB
            </p>
          </div>
        </div>
      </div>

      <!-- Company Details Form -->
      <div class="col-span-12 lg:col-span-8 2xl:col-span-9">
        <div class="intro-y box">
          <div class="flex items-center p-5 border-b border-slate-200/60 dark:border-darkmode-400">
            <h2 class="mr-auto text-base font-medium">Company Details</h2>
          </div>
          <div class="p-5">
            <form @submit.prevent="handleSave">
              <!-- Basic Information -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Basic Information</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="company-name">Company Name <span class="text-danger">*</span></FormLabel>
                  <FormInput
                    id="company-name"
                    v-model="settings.company_name"
                    type="text"
                    placeholder="Enter company name"
                    required
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="registration-number">Registration Number (SSM)</FormLabel>
                  <FormInput
                    id="registration-number"
                    v-model="settings.registration_number"
                    type="text"
                    placeholder="e.g. 123456-A"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="tax-number">Tax Identification Number (TIN)</FormLabel>
                  <FormInput
                    id="tax-number"
                    v-model="settings.tax_number"
                    type="text"
                    placeholder="e.g. C12345678901"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="sst-number">SST Registration Number</FormLabel>
                  <FormInput
                    id="sst-number"
                    v-model="settings.sst_number"
                    type="text"
                    placeholder="e.g. W10-1234-56789012"
                  />
                </div>
              </div>

              <!-- Contact Information -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Contact Information</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                <div class="col-span-12">
                  <FormLabel for="address">Address</FormLabel>
                  <FormTextarea
                    id="address"
                    v-model="settings.address"
                    placeholder="Enter street address"
                    rows="2"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-4">
                  <FormLabel for="city">City</FormLabel>
                  <FormInput
                    id="city"
                    v-model="settings.city"
                    type="text"
                    placeholder="City"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-4">
                  <FormLabel for="state">State</FormLabel>
                  <FormInput
                    id="state"
                    v-model="settings.state"
                    type="text"
                    placeholder="State"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-4">
                  <FormLabel for="postal-code">Postal Code</FormLabel>
                  <FormInput
                    id="postal-code"
                    v-model="settings.postal_code"
                    type="text"
                    placeholder="Postal code"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="country">Country</FormLabel>
                  <FormInput
                    id="country"
                    v-model="settings.country"
                    type="text"
                    placeholder="Country"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="phone">Phone</FormLabel>
                  <FormInput
                    id="phone"
                    v-model="settings.phone"
                    type="tel"
                    placeholder="e.g. +60 3-1234 5678"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="fax">Fax</FormLabel>
                  <FormInput
                    id="fax"
                    v-model="settings.fax"
                    type="tel"
                    placeholder="e.g. +60 3-1234 5679"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="email">Email</FormLabel>
                  <FormInput
                    id="email"
                    v-model="settings.email"
                    type="email"
                    placeholder="e.g. info@company.com"
                  />
                </div>
                <div class="col-span-12">
                  <FormLabel for="website">Website</FormLabel>
                  <FormInput
                    id="website"
                    v-model="settings.website"
                    type="url"
                    placeholder="e.g. https://www.company.com"
                  />
                </div>
              </div>

              <!-- Bank Information -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Bank Information</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="bank-name">Bank Name</FormLabel>
                  <FormInput
                    id="bank-name"
                    v-model="settings.bank_name"
                    type="text"
                    placeholder="e.g. Maybank"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="bank-account-name">Account Name</FormLabel>
                  <FormInput
                    id="bank-account-name"
                    v-model="settings.bank_account_name"
                    type="text"
                    placeholder="Account holder name"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="bank-account-number">Account Number</FormLabel>
                  <FormInput
                    id="bank-account-number"
                    v-model="settings.bank_account_number"
                    type="text"
                    placeholder="e.g. 1234567890"
                  />
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <FormLabel for="bank-swift-code">SWIFT Code</FormLabel>
                  <FormInput
                    id="bank-swift-code"
                    v-model="settings.bank_swift_code"
                    type="text"
                    placeholder="e.g. MABORB2X"
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                class="mt-6"
                :disabled="isSaving"
              >
                {{ isSaving ? "Saving..." : "Save Changes" }}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
