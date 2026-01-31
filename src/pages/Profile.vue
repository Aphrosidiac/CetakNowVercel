<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { supabase } from "@/lib/supabase";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const authStore = useAuthStore();

// Active tab: 'profile' or 'password'
const activeTab = ref<"profile" | "password">("profile");

const firstName = ref("");
const lastName = ref("");
const phone = ref("");
// Additional fields
const address = ref("");
const city = ref("");
const state = ref("");
const postalCode = ref("");
const country = ref("Malaysia");
const birthday = ref("");
const icNumber = ref("");
const race = ref("");
const religion = ref("");
const firstWorkingDate = ref("");
const kwspNumber = ref("");

// Social media list (multiple entries)
interface SocialMediaEntry {
  platform: string;
  url: string;
}
const socialMediaList = ref<SocialMediaEntry[]>([]);

// Education list (multiple entries)
interface EducationEntry {
  level: string;
  field: string;
  institution: string;
  year: string;
}
const educationList = ref<EducationEntry[]>([]);

// Emergency contact list (multiple entries)
interface EmergencyContactEntry {
  name: string;
  relationship: string;
  phone: string;
}
const emergencyContactList = ref<EmergencyContactEntry[]>([]);

// Social media platform options
const socialPlatformOptions = ["Facebook", "Instagram", "Twitter/X", "LinkedIn", "TikTok", "YouTube", "WhatsApp", "Telegram", "Others"];

// Relationship options
const relationshipOptions = ["Spouse", "Parent", "Sibling", "Child", "Friend", "Relative", "Others"];

const isLoading = ref(false);
const successMessage = ref("");
const errorMessage = ref("");
const fileInput = ref<HTMLInputElement | null>(null);
const isUploadingAvatar = ref(false);

// Options for dropdowns
const raceOptions = ["Malay", "Chinese", "Indian", "Others"];
const religionOptions = ["Islam", "Buddhism", "Christianity", "Hinduism", "Others"];
const educationOptions = [
  "SPM",
  "STPM",
  "Diploma",
  "Bachelor's Degree",
  "Master's Degree",
  "PhD",
  "Others"
];

// Change Password
const newPassword = ref("");
const confirmPassword = ref("");
const isChangingPassword = ref(false);
const passwordSuccessMessage = ref("");
const passwordErrorMessage = ref("");

// CV Preview
const showCVPreview = ref(false);
const cvRef = ref<HTMLElement | null>(null);
const cvPdfRef = ref<HTMLElement | null>(null);
const companyLogo = ref<string | null>(null);
const companyName = ref("");
const profilePhotoBase64 = ref<string | null>(null);
const isPdfMode = ref(false);

// Convert SVG to PNG using canvas (for PDF compatibility)
const svgToPng = (svgUrl: string): Promise<string | null> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      // Use original dimensions to avoid stretching
      const scale = 2; // Scale up for better quality
      canvas.width = img.naturalWidth * scale;
      canvas.height = img.naturalHeight * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      console.error("Failed to load SVG image");
      resolve(null);
    };
    img.src = svgUrl;
  });
};

// Convert image URL to base64 for PDF rendering
const convertToBase64 = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      console.error("Failed to fetch image:", response.status);
      return null;
    }
    const blob = await response.blob();
    
    // For SVG, convert to PNG for PDF compatibility
    if (blob.type === 'image/svg+xml' || url.toLowerCase().endsWith('.svg')) {
      console.log("Converting SVG to PNG...");
      const pngDataUrl = await svgToPng(url);
      console.log("SVG to PNG result:", pngDataUrl ? "Success" : "Failed");
      return pngDataUrl;
    }
    
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => {
        console.error("FileReader error");
        resolve(null);
      };
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.error("convertToBase64 error:", err);
    return null;
  }
};

const fetchCompanySettings = async () => {
  try {
    const { data, error } = await supabase
      .from("company_settings")
      .select("logo_url, company_name")
      .maybeSingle();
    
    console.log("Company settings data:", data);
    console.log("Logo URL from DB:", data?.logo_url);
    
    if (error) {
      console.error("Error fetching company settings:", error);
      return;
    }
    
    if (data) {
      companyName.value = data.company_name || "";
      // Convert logo to base64 for PDF compatibility
      if (data.logo_url) {
        try {
          const base64Logo = await convertToBase64(data.logo_url);
          console.log("Base64 logo result:", base64Logo ? "Success (length: " + base64Logo.length + ")" : "Failed");
          companyLogo.value = base64Logo || data.logo_url; // Use original URL as fallback
        } catch (e) {
          console.error("Failed to convert logo:", e);
          companyLogo.value = data.logo_url; // Fallback to URL
        }
      } else {
        companyLogo.value = null;
      }
    }
  } catch (err) {
    console.error("Error fetching company settings:", err);
  }
};

const openCVPreview = async () => {
  await fetchCompanySettings();
  // Convert profile photo to base64 for PDF
  if (authStore.profile?.avatar_url) {
    profilePhotoBase64.value = await convertToBase64(authStore.profile.avatar_url);
  }
  showCVPreview.value = true;
};

const closeCVPreview = () => {
  showCVPreview.value = false;
};

const downloadPDF = async () => {
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");
  
  // Enable PDF mode for adjusted styles
  isPdfMode.value = true;
  
  // Wait for Vue to update the DOM
  await new Promise(resolve => setTimeout(resolve, 100));
  
  const element = cvRef.value;
  if (!element) {
    isPdfMode.value = false;
    return;
  }

  // Render to canvas with high quality
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    logging: false,
  });

  // Disable PDF mode
  isPdfMode.value = false;

  // A4 dimensions in mm
  const imgWidth = 210;
  const pageHeight = 297;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const imgData = canvas.toDataURL("image/png", 1.0);
  
  // Add image to PDF, fitting to A4
  pdf.addImage(imgData, "PNG", 0, 0, imgWidth, Math.min(imgHeight, pageHeight));

  const filename = `CV_${firstName.value.replace(/\s+/g, '_')}_${lastName.value.replace(/\s+/g, '_')}.pdf`;
  pdf.save(filename);
};

// Format date for display
const formatDate = (dateStr: string) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" });
};

// Calculate age from birthday
const calculateAge = (birthDate: string) => {
  if (!birthDate) return "";
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
};

// Watch for hash changes to switch tabs
watch(
  () => route.hash,
  (hash) => {
    if (hash === "#change-password") {
      activeTab.value = "password";
    } else {
      activeTab.value = "profile";
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (authStore.profile) {
    firstName.value = authStore.profile.first_name || "";
    lastName.value = authStore.profile.last_name || "";
    phone.value = authStore.profile.phone || "";
    address.value = authStore.profile.address || "";
    city.value = authStore.profile.city || "";
    state.value = authStore.profile.state || "";
    postalCode.value = authStore.profile.postal_code || "";
    country.value = authStore.profile.country || "Malaysia";
    birthday.value = authStore.profile.birthday || "";
    icNumber.value = authStore.profile.ic_number || "";
    race.value = authStore.profile.race || "";
    religion.value = authStore.profile.religion || "";
    firstWorkingDate.value = authStore.profile.first_working_date || "";
    kwspNumber.value = authStore.profile.kwsp_number || "";
    
    // Parse social media JSON
    try {
      const socialData = authStore.profile.social_media;
      if (socialData) {
        socialMediaList.value = JSON.parse(socialData);
      }
    } catch {
      socialMediaList.value = [];
    }
    
    // Parse education JSON
    try {
      const eduData = authStore.profile.education;
      if (eduData) {
        educationList.value = JSON.parse(eduData);
      }
    } catch {
      educationList.value = [];
    }
    
    // Parse emergency contacts JSON
    try {
      const emergencyData = authStore.profile.emergency_contacts;
      if (emergencyData) {
        emergencyContactList.value = JSON.parse(emergencyData);
      }
    } catch {
      emergencyContactList.value = [];
    }
  }
});

// Social media list management
const addSocialMedia = () => {
  socialMediaList.value.push({ platform: "", url: "" });
};

const removeSocialMedia = (index: number) => {
  socialMediaList.value.splice(index, 1);
};

// Education list management
const addEducation = () => {
  educationList.value.push({ level: "", field: "", institution: "", year: "" });
};

const removeEducation = (index: number) => {
  educationList.value.splice(index, 1);
};

// Emergency contact list management
const addEmergencyContact = () => {
  emergencyContactList.value.push({ name: "", relationship: "", phone: "" });
};

const removeEmergencyContact = (index: number) => {
  emergencyContactList.value.splice(index, 1);
};

// Validation function
const validateForm = (): string | null => {
  // Basic Information
  if (!firstName.value.trim()) return "First Name is required";
  if (!lastName.value.trim()) return "Last Name is required";
  if (!phone.value.trim()) return "Phone Number is required";
  if (!icNumber.value.trim()) return "Identification Number is required";
  if (!birthday.value) return "Birthday is required";
  if (!race.value) return "Race is required";
  if (!religion.value) return "Religion is required";
  
  // Address
  if (!address.value.trim()) return "Address is required";
  if (!city.value.trim()) return "City is required";
  if (!state.value.trim()) return "State is required";
  if (!postalCode.value.trim()) return "Postal Code is required";
  if (!country.value.trim()) return "Country is required";
  
  // Social Media - at least one entry required
  const validSocialMedia = socialMediaList.value.filter(s => s.platform && s.url);
  if (validSocialMedia.length === 0) return "At least one Social Media entry is required";
  
  // Education - at least one entry required
  const validEducation = educationList.value.filter(e => e.level && e.institution);
  if (validEducation.length === 0) return "At least one Education entry is required";
  
  // Emergency Contacts - at least one entry required
  const validEmergencyContacts = emergencyContactList.value.filter(c => c.name && c.relationship && c.phone);
  if (validEmergencyContacts.length === 0) return "At least one Emergency Contact with name, relationship, and phone is required";
  
  // Employment
  if (!firstWorkingDate.value) return "First Working Day is required";
  
  // Profile Photo
  if (!authStore.profile?.avatar_url) return "Profile Photo is required. Please upload a photo.";
  
  return null;
};

const handleSave = async () => {
  isLoading.value = true;
  successMessage.value = "";
  errorMessage.value = "";

  // Validate form
  const validationError = validateForm();
  if (validationError) {
    errorMessage.value = validationError;
    isLoading.value = false;
    return;
  }

  try {
    // Filter out empty entries
    const filteredSocialMedia = socialMediaList.value.filter(s => s.platform && s.url);
    const filteredEducation = educationList.value.filter(e => e.level && e.institution);
    const filteredEmergencyContacts = emergencyContactList.value.filter(c => c.name && c.phone);

    const { error } = await authStore.updateProfile({
      first_name: firstName.value,
      last_name: lastName.value,
      phone: phone.value,
      address: address.value,
      city: city.value,
      state: state.value,
      postal_code: postalCode.value,
      country: country.value,
      birthday: birthday.value || null,
      ic_number: icNumber.value,
      race: race.value,
      religion: religion.value,
      social_media: filteredSocialMedia.length > 0 ? JSON.stringify(filteredSocialMedia) : null,
      education: filteredEducation.length > 0 ? JSON.stringify(filteredEducation) : null,
      emergency_contacts: filteredEmergencyContacts.length > 0 ? JSON.stringify(filteredEmergencyContacts) : null,
      first_working_date: firstWorkingDate.value || null,
      kwsp_number: kwspNumber.value,
    });

    if (error) {
      errorMessage.value = error;
    } else {
      successMessage.value = "Profile updated successfully!";
    }
  } catch (err) {
    errorMessage.value = "Failed to update profile";
  } finally {
    isLoading.value = false;
  }
};

const triggerFileInput = () => {
  fileInput.value?.click();
};

const handleFileChange = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  // Validate file type
  if (!file.type.startsWith("image/")) {
    errorMessage.value = "Please select an image file";
    return;
  }

  // Validate file size (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value = "Image size must be less than 5MB";
    return;
  }

  isUploadingAvatar.value = true;
  errorMessage.value = "";

  try {
    const { error } = await authStore.uploadAvatar(file);

    if (error) {
      errorMessage.value = error;
    } else {
      successMessage.value = "Profile photo updated!";
    }
  } catch (err) {
    errorMessage.value = "Failed to upload photo";
  } finally {
    isUploadingAvatar.value = false;
    // Reset file input
    if (target) target.value = "";
  }
};

const handleChangePassword = async () => {
  passwordSuccessMessage.value = "";
  passwordErrorMessage.value = "";

  if (!newPassword.value) {
    passwordErrorMessage.value = "New password is required";
    return;
  }

  if (newPassword.value.length < 6) {
    passwordErrorMessage.value = "Password must be at least 6 characters";
    return;
  }

  if (newPassword.value !== confirmPassword.value) {
    passwordErrorMessage.value = "Passwords do not match";
    return;
  }

  isChangingPassword.value = true;

  try {
    const { error } = await authStore.updatePassword(newPassword.value);

    if (error) {
      passwordErrorMessage.value = error;
    } else {
      passwordSuccessMessage.value = "Password updated successfully!";
      newPassword.value = "";
      confirmPassword.value = "";
    }
  } catch (err) {
    passwordErrorMessage.value = "An unexpected error occurred";
  } finally {
    isChangingPassword.value = false;
  }
};
</script>

<template>
  <div>
    <div class="flex items-center mt-8 intro-y">
      <h2 class="mr-auto text-lg font-medium">Update Profile</h2>
    </div>

    <!-- Profile Completion Warning -->
    <Alert
      v-if="!authStore.isProfileComplete"
      variant="soft-danger"
      class="mt-5 intro-y"
    >
      <div class="flex items-start">
        <Lucide icon="AlertCircle" class="w-6 h-6 mr-3 flex-shrink-0" />
        <div>
          <div class="font-medium">Complete Your Profile</div>
          <div class="mt-1 text-sm">
            Please complete all required fields (marked with <span class="text-danger">*</span>) including your profile photo before you can access other areas of the application.
          </div>
        </div>
      </div>
    </Alert>

    <div class="grid grid-cols-12 gap-6 mt-5">
      <!-- BEGIN: Profile Menu -->
      <div
        class="flex flex-col-reverse col-span-12 lg:col-span-4 2xl:col-span-3 lg:block"
      >
        <div class="mt-5 intro-y box">
          <div class="relative flex items-center p-5">
            <div class="w-12 h-12 image-fit rounded-full overflow-hidden">
              <img
                v-if="authStore.profile?.avatar_url"
                :src="authStore.profile.avatar_url"
                alt="Profile"
                class="w-full h-full object-cover"
              />
              <div
                v-else
                class="w-full h-full bg-primary flex items-center justify-center text-white text-xl font-bold rounded-full"
              >
                {{ authStore.fullName?.charAt(0)?.toUpperCase() || 'U' }}
              </div>
            </div>
            <div class="ml-4 mr-auto">
              <div class="text-base font-medium">
                {{ authStore.fullName || 'User' }}
              </div>
              <div class="text-slate-500">{{ authStore.profile?.email }}</div>
            </div>
          </div>
          <div class="p-5 border-t border-slate-200/60 dark:border-darkmode-400">
            <a
              href="#"
              @click.prevent="activeTab = 'profile'"
              :class="[
                'flex items-center',
                activeTab === 'profile' ? 'font-medium text-primary' : 'text-slate-500 hover:text-primary'
              ]"
            >
              <Lucide icon="User" class="w-4 h-4 mr-2" /> Personal Information
            </a>
            <a
              href="#"
              @click.prevent="activeTab = 'password'"
              :class="[
                'flex items-center mt-5',
                activeTab === 'password' ? 'font-medium text-primary' : 'text-slate-500 hover:text-primary'
              ]"
            >
              <Lucide icon="Lock" class="w-4 h-4 mr-2" /> Change Password
            </a>
            <div class="mt-5 pt-5 border-t border-slate-200/60 dark:border-darkmode-400">
              <Button
                variant="primary"
                class="w-full"
                @click="openCVPreview"
              >
                <Lucide icon="FileText" class="w-4 h-4 mr-2" /> CV Preview
              </Button>
            </div>
          </div>
        </div>
      </div>
      <!-- END: Profile Menu -->

      <div class="col-span-12 lg:col-span-8 2xl:col-span-9">
        <!-- Alerts -->
        <Alert
          v-if="successMessage"
          variant="soft-success"
          class="mb-5 intro-y"
          dismissible
        >
          {{ successMessage }}
        </Alert>
        <Alert
          v-if="errorMessage"
          variant="soft-danger"
          class="mb-5 intro-y"
          dismissible
        >
          {{ errorMessage }}
        </Alert>

        <!-- BEGIN: Display Information -->
        <div v-if="activeTab === 'profile'" class="intro-y box lg:mt-5">
          <div
            class="flex items-center p-5 border-b border-slate-200/60 dark:border-darkmode-400"
          >
            <h2 class="mr-auto text-base font-medium">Display Information</h2>
          </div>
          <div class="p-5">
            <div class="flex flex-col xl:flex-row">
              <div class="flex-1 mt-6 xl:mt-0">
                <form @submit.prevent="handleSave">
                  <!-- Basic Information -->
                  <div class="flex items-center gap-3 mb-4">
                    <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Basic Information</h3>
                    <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                  </div>
                  <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="first-name">First Name <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="first-name"
                        v-model="firstName"
                        type="text"
                        placeholder="Enter first name"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="last-name">Last Name <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="last-name"
                        v-model="lastName"
                        type="text"
                        placeholder="Enter last name"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="email">Email</FormLabel>
                      <FormInput
                        id="email"
                        type="email"
                        :value="authStore.profile?.email"
                        disabled
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="phone">Phone Number <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="phone"
                        v-model="phone"
                        type="tel"
                        placeholder="Enter phone number"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="ic-number">Identification Number (IC/Passport) <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="ic-number"
                        v-model="icNumber"
                        type="text"
                        placeholder="e.g. 901234-56-7890"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="birthday">Birthday <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="birthday"
                        v-model="birthday"
                        type="date"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="race">Race <span class="text-danger">*</span></FormLabel>
                      <select
                        id="race"
                        v-model="race"
                        class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                      >
                        <option value="">Select race</option>
                        <option v-for="opt in raceOptions" :key="opt" :value="opt">{{ opt }}</option>
                      </select>
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="religion">Religion <span class="text-danger">*</span></FormLabel>
                      <select
                        id="religion"
                        v-model="religion"
                        class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                      >
                        <option value="">Select religion</option>
                        <option v-for="opt in religionOptions" :key="opt" :value="opt">{{ opt }}</option>
                      </select>
                    </div>
                  </div>

                  <!-- Address Information -->
                  <div class="flex items-center gap-3 mt-8 mb-4">
                    <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Address</h3>
                    <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                  </div>
                  <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                    <div class="col-span-12">
                      <FormLabel for="address">Street Address <span class="text-danger">*</span></FormLabel>
                      <FormTextarea
                        id="address"
                        v-model="address"
                        placeholder="Enter street address"
                        rows="2"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-4">
                      <FormLabel for="city">City <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="city"
                        v-model="city"
                        type="text"
                        placeholder="City"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-4">
                      <FormLabel for="state">State <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="state"
                        v-model="state"
                        type="text"
                        placeholder="State"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-4">
                      <FormLabel for="postal-code">Postal Code <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="postal-code"
                        v-model="postalCode"
                        type="text"
                        placeholder="Postal code"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="country">Country <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="country"
                        v-model="country"
                        type="text"
                        placeholder="Country"
                      />
                    </div>
                  </div>

                  <!-- Social Media -->
                  <div class="mt-8">
                    <div class="flex items-center gap-3 mb-4">
                      <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Social Media <span class="text-danger">*</span></h3>
                      <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                      <button
                        type="button"
                        class="text-primary hover:text-primary/80 text-sm font-medium flex items-center"
                        @click="addSocialMedia"
                      >
                        <Lucide icon="Plus" class="w-4 h-4 mr-1" />
                        Add
                      </button>
                    </div>
                    <div v-if="socialMediaList.length === 0" class="text-sm text-slate-400 italic">
                      No social media added. Click "Add" to add one.
                    </div>
                    <div
                      v-for="(social, index) in socialMediaList"
                      :key="index"
                      class="flex items-start gap-3 mb-3 p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg"
                    >
                      <div class="flex-1 grid grid-cols-12 gap-3">
                        <div class="col-span-12 sm:col-span-4">
                          <select
                            v-model="social.platform"
                            class="w-full px-3 py-2 border border-slate-200 rounded-md text-sm dark:bg-darkmode-800 dark:border-transparent"
                          >
                            <option value="">Select platform</option>
                            <option v-for="opt in socialPlatformOptions" :key="opt" :value="opt">{{ opt }}</option>
                          </select>
                        </div>
                        <div class="col-span-12 sm:col-span-8">
                          <FormInput
                            v-model="social.url"
                            type="text"
                            placeholder="URL or username"
                            class="text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        class="p-2 text-danger hover:text-danger/80 hover:bg-danger/10 rounded-lg transition-colors"
                        title="Remove"
                        @click="removeSocialMedia(index)"
                      >
                        <Lucide icon="Trash2" class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <!-- Education -->
                  <div class="mt-8">
                    <div class="flex items-center gap-3 mb-4">
                      <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Education <span class="text-danger">*</span></h3>
                      <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                      <button
                        type="button"
                        class="text-primary hover:text-primary/80 text-sm font-medium flex items-center"
                        @click="addEducation"
                      >
                        <Lucide icon="Plus" class="w-4 h-4 mr-1" />
                        Add
                      </button>
                    </div>
                    <div v-if="educationList.length === 0" class="text-sm text-slate-400 italic">
                      No education history added. Click "Add" to add one.
                    </div>
                    <div
                      v-for="(edu, index) in educationList"
                      :key="index"
                      class="flex items-start gap-3 mb-3 p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg"
                    >
                      <div class="flex-1 grid grid-cols-12 gap-3">
                        <div class="col-span-12 sm:col-span-3">
                          <select
                            v-model="edu.level"
                            class="w-full px-3 py-2 border border-slate-200 rounded-md text-sm dark:bg-darkmode-800 dark:border-transparent"
                          >
                            <option value="">Select level</option>
                            <option v-for="opt in educationOptions" :key="opt" :value="opt">{{ opt }}</option>
                          </select>
                        </div>
                        <div class="col-span-12 sm:col-span-3">
                          <FormInput
                            v-model="edu.field"
                            type="text"
                            placeholder="Field of Study"
                            class="text-sm"
                          />
                        </div>
                        <div class="col-span-12 sm:col-span-4">
                          <FormInput
                            v-model="edu.institution"
                            type="text"
                            placeholder="Institution / University"
                            class="text-sm"
                          />
                        </div>
                        <div class="col-span-12 sm:col-span-2">
                          <FormInput
                            v-model="edu.year"
                            type="text"
                            placeholder="Year"
                            class="text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        class="p-2 text-danger hover:text-danger/80 hover:bg-danger/10 rounded-lg transition-colors"
                        title="Remove"
                        @click="removeEducation(index)"
                      >
                        <Lucide icon="Trash2" class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <!-- Emergency Contacts -->
                  <div class="mt-8">
                    <div class="flex items-center gap-3 mb-4">
                      <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Emergency Contacts <span class="text-danger">*</span></h3>
                      <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                      <button
                        type="button"
                        class="text-primary hover:text-primary/80 text-sm font-medium flex items-center"
                        @click="addEmergencyContact"
                      >
                        <Lucide icon="Plus" class="w-4 h-4 mr-1" />
                        Add
                      </button>
                    </div>
                    <div v-if="emergencyContactList.length === 0" class="text-sm text-slate-400 italic">
                      No emergency contacts added. Click "Add" to add one.
                    </div>
                    <div
                      v-for="(contact, index) in emergencyContactList"
                      :key="index"
                      class="flex items-start gap-3 mb-3 p-3 bg-slate-50 dark:bg-darkmode-400 rounded-lg"
                    >
                      <div class="flex-1 grid grid-cols-12 gap-3">
                        <div class="col-span-12 sm:col-span-4">
                          <FormInput
                            v-model="contact.name"
                            type="text"
                            placeholder="Contact name"
                            class="text-sm"
                          />
                        </div>
                        <div class="col-span-12 sm:col-span-4">
                          <select
                            v-model="contact.relationship"
                            class="w-full px-3 py-2 border border-slate-200 rounded-md text-sm dark:bg-darkmode-800 dark:border-transparent"
                          >
                            <option value="">Select relationship</option>
                            <option v-for="opt in relationshipOptions" :key="opt" :value="opt">{{ opt }}</option>
                          </select>
                        </div>
                        <div class="col-span-12 sm:col-span-4">
                          <FormInput
                            v-model="contact.phone"
                            type="tel"
                            placeholder="Phone number"
                            class="text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        class="p-2 text-danger hover:text-danger/80 hover:bg-danger/10 rounded-lg transition-colors"
                        title="Remove"
                        @click="removeEmergencyContact(index)"
                      >
                        <Lucide icon="Trash2" class="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <!-- Employment Information -->
                  <div class="flex items-center gap-3 mt-8 mb-4">
                    <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Employment Information</h3>
                    <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
                  </div>
                  <div class="grid grid-cols-12 gap-x-5 gap-y-3">
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="first-working-date">First Working Day <span class="text-danger">*</span></FormLabel>
                      <FormInput
                        id="first-working-date"
                        v-model="firstWorkingDate"
                        type="date"
                      />
                    </div>
                    <div class="col-span-12 2xl:col-span-6">
                      <FormLabel for="kwsp-number">KWSP Number (EPF)</FormLabel>
                      <FormInput
                        id="kwsp-number"
                        v-model="kwspNumber"
                        type="text"
                        placeholder="Enter KWSP number"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    class="mt-6"
                    :disabled="isLoading"
                  >
                    {{ isLoading ? "Saving..." : "Save Changes" }}
                  </Button>
                </form>
              </div>
              <div class="mx-auto w-52 xl:mr-0 xl:ml-6">
                <div class="text-center mb-2">
                  <span class="text-sm font-medium">Profile Photo <span class="text-danger">*</span></span>
                </div>
                <div
                  class="p-5 border-2 border-dashed rounded-md shadow-sm border-slate-200/60 dark:border-darkmode-400"
                >
                  <div
                    class="relative h-40 mx-auto cursor-pointer image-fit zoom-in rounded-md overflow-hidden"
                  >
                    <img
                      v-if="authStore.profile?.avatar_url"
                      :src="authStore.profile.avatar_url"
                      alt="Profile"
                      class="w-full h-full object-cover rounded-md"
                    />
                    <div
                      v-else
                      class="w-full h-full bg-slate-100 dark:bg-darkmode-400 flex items-center justify-center rounded-md"
                    >
                      <Lucide icon="User" class="w-16 h-16 text-slate-400" />
                    </div>
                  </div>
                  <div class="relative mx-auto mt-5 cursor-pointer">
                    <Button
                      type="button"
                      variant="primary"
                      class="w-full"
                      :disabled="isUploadingAvatar"
                      @click="triggerFileInput"
                    >
                      {{ isUploadingAvatar ? "Uploading..." : "Change Photo" }}
                    </Button>
                    <input
                      ref="fileInput"
                      type="file"
                      accept="image/*"
                      class="hidden"
                      @change="handleFileChange"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- END: Display Information -->

        <!-- BEGIN: Change Password -->
        <div v-if="activeTab === 'password'" class="intro-y box lg:mt-5">
          <div
            class="flex items-center p-5 border-b border-slate-200/60 dark:border-darkmode-400"
          >
            <h2 class="mr-auto text-base font-medium">Change Password</h2>
          </div>
          <div class="p-5">
            <!-- Password Alerts -->
            <Alert
              v-if="passwordSuccessMessage"
              variant="soft-success"
              class="mb-5 flex items-center"
            >
              <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
              {{ passwordSuccessMessage }}
            </Alert>
            <Alert
              v-if="passwordErrorMessage"
              variant="soft-danger"
              class="mb-5 flex items-center"
            >
              <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
              {{ passwordErrorMessage }}
            </Alert>

            <form @submit.prevent="handleChangePassword">
              <div class="grid grid-cols-12 gap-x-5">
                <div class="col-span-12 2xl:col-span-6">
                  <div>
                    <FormLabel for="new-password">New Password</FormLabel>
                    <FormInput
                      id="new-password"
                      v-model="newPassword"
                      type="password"
                      placeholder="Enter new password"
                      :disabled="isChangingPassword"
                    />
                    <p class="mt-1 text-xs text-slate-500">
                      Password must be at least 6 characters
                    </p>
                  </div>
                </div>
                <div class="col-span-12 2xl:col-span-6">
                  <div class="mt-3 2xl:mt-0">
                    <FormLabel for="confirm-password">Confirm New Password</FormLabel>
                    <FormInput
                      id="confirm-password"
                      v-model="confirmPassword"
                      type="password"
                      placeholder="Confirm new password"
                      :disabled="isChangingPassword"
                    />
                  </div>
                </div>
              </div>
              <Button
                type="submit"
                variant="primary"
                class="mt-5"
                :disabled="isChangingPassword"
              >
                <Lucide
                  v-if="isChangingPassword"
                  icon="Loader2"
                  class="w-4 h-4 mr-2 animate-spin"
                />
                {{ isChangingPassword ? "Updating..." : "Change Password" }}
              </Button>
            </form>
          </div>
        </div>
        <!-- END: Change Password -->
      </div>
    </div>

    <!-- CV Preview Modal -->
    <Transition
      enter-active-class="transition duration-200"
      leave-active-class="transition duration-200"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="showCVPreview" class="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto p-4 print:p-0 print:block">
        <div class="fixed inset-0 bg-black/60 print:hidden" @click="closeCVPreview"></div>
        
        <!-- Modal Container -->
        <div class="relative bg-white rounded-lg shadow-2xl w-full max-w-[900px] my-8 z-10 print:m-0 print:shadow-none print:max-w-none print:rounded-none">
          <!-- Modal Header (hidden when printing) -->
          <div class="flex items-center justify-between p-4 border-b print:hidden">
            <h3 class="text-lg font-medium">CV Preview</h3>
            <div class="flex items-center gap-2">
              <Button variant="primary" size="sm" @click="downloadPDF">
                <Lucide icon="Download" class="w-4 h-4 mr-2" /> Download PDF
              </Button>
              <button @click="closeCVPreview" class="ml-2">
                <Lucide icon="X" class="w-5 h-5" />
              </button>
            </div>
          </div>

          <!-- CV Content (A4 size: 210mm x 297mm) -->
          <div ref="cvRef" class="cv-container bg-white" style="width: 210mm; min-height: 297mm; margin: 0 auto;">
            <!-- Company Logo Header -->
            <div class="flex items-center justify-between px-8 py-4 border-b border-slate-200" style="min-height: 60px;">
              <div class="flex items-center gap-3">
                <img
                  v-if="companyLogo"
                  :src="companyLogo"
                  alt="Company Logo"
                  style="max-height: 45px; max-width: 200px; width: auto; height: auto; object-fit: contain;"
                />
                <span v-else-if="companyName" class="text-lg font-bold text-slate-700">{{ companyName }}</span>
              </div>
              <div class="text-right text-xs text-slate-400">
                <span class="font-medium uppercase tracking-wider">Curriculum Vitae</span>
              </div>
            </div>

            <!-- Header Section -->
            <div class="bg-gradient-to-r from-primary to-primary/80 text-white p-6">
              <div class="flex items-start gap-6">
                <!-- Profile Photo -->
                <div class="w-32 h-32 rounded-full overflow-hidden border-4 border-white/30 flex-shrink-0">
                  <img
                    v-if="profilePhotoBase64"
                    :src="profilePhotoBase64"
                    alt="Profile"
                    class="w-full h-full object-cover"
                  />
                  <div
                    v-else
                    class="w-full h-full bg-white/20 flex items-center justify-center text-4xl font-bold"
                  >
                    {{ firstName?.charAt(0)?.toUpperCase() || 'U' }}
                  </div>
                </div>
                <!-- Name & Contact -->
                <div class="flex-1">
                  <h1 class="text-3xl font-bold mb-1">{{ firstName }} {{ lastName }}</h1>
                  <p class="text-white/80 text-lg mb-4">{{ authStore.profile?.user_type === 'staff' ? 'Staff' : authStore.profile?.user_type === 'internship' ? 'Intern' : 'Vendor' }}</p>
                  <div class="grid grid-cols-2 gap-2 text-sm">
                    <div class="flex items-center gap-2">
                      <Lucide icon="Mail" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                      <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ authStore.profile?.email }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <Lucide icon="Phone" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                      <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ phone }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                      <Lucide icon="MapPin" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                      <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ city }}, {{ state }}</span>
                    </div>
                    <div v-if="birthday" class="flex items-center gap-2">
                      <Lucide icon="Calendar" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                      <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ formatDate(birthday) }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Main Content -->
            <div class="p-6">
              <div class="grid grid-cols-3 gap-6">
                <!-- Left Column (1/3) -->
                <div class="col-span-1 space-y-4">
                  <!-- Personal Details -->
                  <div>
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Personal Details</h2>
                    <div class="space-y-2 text-sm">
                      <div>
                        <span class="text-slate-500">IC Number:</span>
                        <p class="font-medium">{{ icNumber }}</p>
                      </div>
                      <div v-if="birthday">
                        <span class="text-slate-500">Age:</span>
                        <p class="font-medium">{{ calculateAge(birthday) }} years old</p>
                      </div>
                      <div>
                        <span class="text-slate-500">Race:</span>
                        <p class="font-medium">{{ race }}</p>
                      </div>
                      <div>
                        <span class="text-slate-500">Religion:</span>
                        <p class="font-medium">{{ religion }}</p>
                      </div>
                    </div>
                  </div>

                  <!-- Address -->
                  <div>
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Address</h2>
                    <p class="text-sm">
                      {{ address }}<br>
                      {{ postalCode }} {{ city }}<br>
                      {{ state }}, {{ country }}
                    </p>
                  </div>

                  <!-- Social Media -->
                  <div v-if="socialMediaList.length > 0">
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Social Media</h2>
                    <div class="space-y-2 text-sm">
                      <div v-for="(social, idx) in socialMediaList" :key="idx">
                        <span class="font-medium">{{ social.platform }}:</span>
                        <p class="text-slate-600 break-all text-xs mt-0.5">{{ social.url }}</p>
                      </div>
                    </div>
                  </div>

                  <!-- Emergency Contact -->
                  <div v-if="emergencyContactList.length > 0">
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Emergency Contact</h2>
                    <div class="space-y-3 text-sm">
                      <div v-for="(contact, idx) in emergencyContactList" :key="idx">
                        <p class="font-medium">{{ contact.name }}</p>
                        <p class="text-slate-500">{{ contact.relationship }}</p>
                        <p>{{ contact.phone }}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Right Column (2/3) -->
                <div class="col-span-2 space-y-4">
                  <!-- Education -->
                  <div v-if="educationList.length > 0">
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Education</h2>
                    <div class="space-y-4">
                      <div v-for="(edu, idx) in educationList" :key="idx" class="flex gap-3">
                        <span class="text-primary mt-1.5">●</span>
                        <div>
                          <h3 class="font-semibold">{{ edu.level }}{{ edu.field ? ' in ' + edu.field : '' }}</h3>
                          <p class="text-slate-600">{{ edu.institution }}</p>
                          <p v-if="edu.year" class="text-sm text-slate-500">{{ edu.year }}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Employment Information -->
                  <div v-if="firstWorkingDate">
                    <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Employment</h2>
                    <div class="space-y-2">
                      <div>
                        <span class="text-slate-500 text-sm">First Working Day:</span>
                        <p class="font-medium">{{ formatDate(firstWorkingDate) }}</p>
                      </div>
                      <div v-if="kwspNumber">
                        <span class="text-slate-500 text-sm">KWSP Number:</span>
                        <p class="font-medium">{{ kwspNumber }}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Footer -->
            <div class="px-6 pb-4">
              <div class="border-t pt-3 text-center text-xs text-slate-400">
                Last updated: {{ authStore.profile?.updated_at ? formatDate(authStore.profile.updated_at) : formatDate(new Date().toISOString()) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style>
/* Print styles */
@media print {
  body * {
    visibility: hidden;
  }
  .cv-container, .cv-container * {
    visibility: visible;
  }
  .cv-container {
    position: absolute;
    left: 0;
    top: 0;
    width: 210mm !important;
    min-height: 297mm !important;
  }
}
</style>
