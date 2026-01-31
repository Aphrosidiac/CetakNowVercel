<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useUsersStore } from "@/stores/users";
import { useAuthStore, type Profile } from "@/stores/auth";
import { useDepartmentsStore } from "@/stores/departments";
import { supabase } from "@/lib/supabase";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const router = useRouter();

const usersStore = useUsersStore();
const authStore = useAuthStore();
const departmentsStore = useDepartmentsStore();

const searchQuery = ref("");
const showAddModal = ref(false);
const showEditModal = ref(false);
const showDeleteModal = ref(false);
const showCVPreviewModal = ref(false);
const selectedUser = ref<Profile | null>(null);
const cvPreviewUser = ref<Profile | null>(null);
const newPassword = ref("");
const sendingResetEmail = ref(false);

// CV Preview state
const cvRef = ref<HTMLElement | null>(null);
const windowWidth = ref(window.innerWidth);

// CV scale based on window width
const cvScale = computed(() => {
  if (windowWidth.value < 500) return 0.38;
  if (windowWidth.value < 700) return 0.55;
  if (windowWidth.value < 920) return 0.75;
  return 1;
});

const cvScaleStyle = computed(() => {
  if (cvScale.value === 1) return {};
  return {
    transform: `scale(${cvScale.value})`,
    transformOrigin: 'top left',
    width: `${100 / cvScale.value}%`,
  };
});
const companyLogo = ref<string | null>(null);
const companyName = ref("");
const profilePhotoBase64 = ref<string | null>(null);
const isPdfMode = ref(false);

// Education entry type (matches Profile.vue structure)
interface EducationEntry {
  level: string;
  field: string;
  institution: string;
  year: string;
}

// Emergency contact type
interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

// Social media type
interface SocialMedia {
  platform: string;
  url: string;
}

// Form data
const formData = ref({
  email: "",
  password: "",
  first_name: "",
  last_name: "",
  phone: "",
  role: "staff",
  department_id: "",
  position_id: "",
  is_active: true,
  // Extended profile fields
  user_type: "staff" as "staff" | "internship" | "vendor",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  birthday: "",
  ic_number: "",
  race: "",
  religion: "",
  first_working_date: "",
  kwsp_number: "",
  // JSON fields
  education: [] as EducationEntry[],
  emergency_contacts: [] as EmergencyContact[],
  social_media: [] as SocialMedia[],
});

const formError = ref("");
const formSuccess = ref("");

// Get positions for selected department
const availablePositions = computed(() => {
  if (!formData.value.department_id) return [];
  return departmentsStore.positions.filter(
    (p) => p.department_id === formData.value.department_id
  );
});

// Reset position when department changes
watch(() => formData.value.department_id, () => {
  formData.value.position_id = "";
});

// Filter users based on search
const filteredUsers = computed(() => {
  if (!searchQuery.value) return usersStore.users;
  
  const query = searchQuery.value.toLowerCase();
  return usersStore.users.filter(
    (user) =>
      user.email.toLowerCase().includes(query) ||
      user.first_name?.toLowerCase().includes(query) ||
      user.last_name?.toLowerCase().includes(query) ||
      user.role?.toLowerCase().includes(query)
  );
});

// Handle visibility change to re-fetch data when tab becomes visible
const handleVisibilityChange = async () => {
  if (document.visibilityState === "visible") {
    // Force re-fetch when returning to tab to ensure fresh data
    await usersStore.fetchUsers();
  }
};

const handleResize = () => {
  windowWidth.value = window.innerWidth;
};

onMounted(async () => {
  await usersStore.fetchUsers();
  await usersStore.fetchRoles();
  await departmentsStore.fetchDepartments();
  await departmentsStore.fetchPositions();
  // Listen for visibility changes
  document.addEventListener("visibilitychange", handleVisibilityChange);
  // Listen for resize
  window.addEventListener("resize", handleResize);
});

onUnmounted(() => {
  // Clean up event listeners
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("resize", handleResize);
});

const resetForm = () => {
  formData.value = {
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    phone: "",
    role: "staff",
    department_id: "",
    position_id: "",
    is_active: true,
    user_type: "staff",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    birthday: "",
    ic_number: "",
    race: "",
    religion: "",
    first_working_date: "",
    kwsp_number: "",
    education: [],
    emergency_contacts: [],
    social_media: [],
  };
  newPassword.value = "";
  formError.value = "";
  formSuccess.value = "";
};

const openAddModal = () => {
  resetForm();
  showAddModal.value = true;
};

// Parse JSON fields safely
const parseJsonField = <T>(jsonStr: string | null, defaultValue: T[]): T[] => {
  if (!jsonStr) return defaultValue;
  try {
    return JSON.parse(jsonStr);
  } catch {
    return defaultValue;
  }
};

const openEditModal = (user: Profile) => {
  selectedUser.value = user;
  formData.value = {
    email: user.email,
    password: "",
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    phone: user.phone || "",
    role: user.role || "staff",
    department_id: user.department_id || "",
    position_id: user.position_id || "",
    is_active: user.is_active ?? true,
    user_type: user.user_type || "staff",
    address: user.address || "",
    city: user.city || "",
    state: user.state || "",
    postal_code: user.postal_code || "",
    country: user.country || "Malaysia",
    birthday: user.birthday || "",
    ic_number: user.ic_number || "",
    race: user.race || "",
    religion: user.religion || "",
    first_working_date: user.first_working_date || "",
    kwsp_number: user.kwsp_number || "",
    education: parseJsonField<EducationEntry>(user.education, []),
    emergency_contacts: parseJsonField<EmergencyContact>(user.emergency_contacts, []),
    social_media: parseJsonField<SocialMedia>(user.social_media, []),
  };
  newPassword.value = "";
  formError.value = "";
  showEditModal.value = true;
};

const openDeleteModal = (user: Profile) => {
  selectedUser.value = user;
  showDeleteModal.value = true;
};

// Impersonation handler - switch to view app as another user
const handleImpersonate = async (user: Profile) => {
  const { error } = await authStore.impersonateUser(user.id);
  if (error) {
    formError.value = error;
    setTimeout(() => (formError.value = ""), 3000);
  } else {
    // Navigate to dashboard as the impersonated user
    router.push({ name: "dashboard" });
  }
};

const handleAddUser = async () => {
  formError.value = "";

  if (!formData.value.email || !formData.value.password) {
    formError.value = "Email and password are required";
    return;
  }

  if (formData.value.password.length < 6) {
    formError.value = "Password must be at least 6 characters";
    return;
  }

  const { error } = await usersStore.createUser({
    email: formData.value.email,
    password: formData.value.password,
    first_name: formData.value.first_name,
    last_name: formData.value.last_name,
    phone: formData.value.phone,
    role: formData.value.role,
  });

  if (error) {
    formError.value = error;
  } else {
    showAddModal.value = false;
    formSuccess.value = "User created successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleEditUser = async () => {
  if (!selectedUser.value) return;
  formError.value = "";

  const { error } = await usersStore.updateUser(selectedUser.value.id, {
    first_name: formData.value.first_name,
    last_name: formData.value.last_name,
    phone: formData.value.phone,
    role: formData.value.role,
    department_id: formData.value.department_id || null,
    position_id: formData.value.position_id || null,
    is_active: formData.value.is_active,
    user_type: formData.value.user_type,
    address: formData.value.address || null,
    city: formData.value.city || null,
    state: formData.value.state || null,
    postal_code: formData.value.postal_code || null,
    country: formData.value.country || null,
    birthday: formData.value.birthday || null,
    ic_number: formData.value.ic_number || null,
    race: formData.value.race || null,
    religion: formData.value.religion || null,
    first_working_date: formData.value.first_working_date || null,
    kwsp_number: formData.value.kwsp_number || null,
    education: JSON.stringify(formData.value.education),
    emergency_contacts: JSON.stringify(formData.value.emergency_contacts),
    social_media: JSON.stringify(formData.value.social_media),
  });

  if (error) {
    formError.value = error;
  } else {
    showEditModal.value = false;
    formSuccess.value = "User updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDeleteUser = async () => {
  if (!selectedUser.value) return;

  const { error } = await usersStore.deleteUser(selectedUser.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "User deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

// SVG to PNG conversion for PDF compatibility
const svgToPng = (svgUrl: string): Promise<string | null> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width || 200;
      canvas.height = img.height || 60;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgUrl;
  });
};

// Convert image URL to base64
const convertToBase64 = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    const blob = await response.blob();
    
    if (blob.type === "image/svg+xml" || url.toLowerCase().endsWith(".svg")) {
      return await svgToPng(url);
    }
    
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

// Fetch company settings for CV
const fetchCompanySettings = async () => {
  try {
    const { data } = await supabase
      .from("company_settings")
      .select("logo_url, company_name")
      .maybeSingle();
    
    if (data) {
      companyName.value = data.company_name || "";
      if (data.logo_url) {
        const base64Logo = await convertToBase64(data.logo_url);
        companyLogo.value = base64Logo || data.logo_url;
      }
    }
  } catch (err) {
    console.error("Error fetching company settings:", err);
  }
};

// CV Preview and Download functions
const previewUserCV = async (user: Profile) => {
  // Update window width when opening modal
  windowWidth.value = window.innerWidth;
  cvPreviewUser.value = user;
  await fetchCompanySettings();
  if (user.avatar_url) {
    profilePhotoBase64.value = await convertToBase64(user.avatar_url);
  } else {
    profilePhotoBase64.value = null;
  }
  showCVPreviewModal.value = true;
};

const closeCVPreview = () => {
  showCVPreviewModal.value = false;
  cvPreviewUser.value = null;
};

const downloadUserCV = async (user: Profile) => {
  // Set up user for CV generation
  cvPreviewUser.value = user;
  await fetchCompanySettings();
  if (user.avatar_url) {
    profilePhotoBase64.value = await convertToBase64(user.avatar_url);
  } else {
    profilePhotoBase64.value = null;
  }
  
  // Show preview modal first to render the CV
  showCVPreviewModal.value = true;
  
  // Wait for DOM to render
  await new Promise(resolve => setTimeout(resolve, 200));
  
  // Then trigger download
  await downloadCVPDF();
};

const downloadCVPDF = async () => {
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");
  
  isPdfMode.value = true;
  await new Promise(resolve => setTimeout(resolve, 100));
  
  const element = cvRef.value;
  if (!element) {
    isPdfMode.value = false;
    return;
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    logging: false,
  });

  isPdfMode.value = false;

  const imgWidth = 210;
  const pageHeight = 297;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const imgData = canvas.toDataURL("image/png", 1.0);
  pdf.addImage(imgData, "PNG", 0, 0, imgWidth, Math.min(imgHeight, pageHeight));

  const user = cvPreviewUser.value;
  const filename = `CV_${(user?.first_name || "User").replace(/\s+/g, "_")}_${(user?.last_name || "").replace(/\s+/g, "_")}.pdf`;
  pdf.save(filename);
};

// Password management functions
const handleChangePassword = async () => {
  if (!selectedUser.value || !newPassword.value) {
    formError.value = "Please enter a new password";
    return;
  }

  if (newPassword.value.length < 6) {
    formError.value = "Password must be at least 6 characters";
    return;
  }

  const { error } = await usersStore.updateUserPassword(selectedUser.value.id, newPassword.value);

  if (error) {
    formError.value = error;
  } else {
    newPassword.value = "";
    formSuccess.value = "Password updated successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleSendPasswordReset = async () => {
  if (!selectedUser.value) return;

  sendingResetEmail.value = true;
  const { error } = await usersStore.sendPasswordResetEmail(selectedUser.value.email);
  sendingResetEmail.value = false;

  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = `Password reset email sent to ${selectedUser.value.email}`;
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

// Education management
const addEducation = () => {
  formData.value.education.push({
    level: "",
    field: "",
    institution: "",
    year: "",
  });
};

const removeEducation = (index: number) => {
  formData.value.education.splice(index, 1);
};

// Emergency contact management
const addEmergencyContact = () => {
  formData.value.emergency_contacts.push({
    name: "",
    relationship: "",
    phone: "",
  });
};

const removeEmergencyContact = (index: number) => {
  formData.value.emergency_contacts.splice(index, 1);
};

// Social media management
const addSocialMedia = () => {
  formData.value.social_media.push({
    platform: "",
    url: "",
  });
};

const removeSocialMedia = (index: number) => {
  formData.value.social_media.splice(index, 1);
};

const getDepartmentName = (departmentId: string | null) => {
  if (!departmentId) return "-";
  const dept = departmentsStore.departments.find((d) => d.id === departmentId);
  return dept?.name || "-";
};

const getPositionName = (positionId: string | null) => {
  if (!positionId) return "-";
  const pos = departmentsStore.positions.find((p) => p.id === positionId);
  return pos?.name || "-";
};

const getRoleBadgeClass = (role: string) => {
  switch (role) {
    case "admin":
      return "bg-danger/20 text-danger";
    case "manager":
      return "bg-warning/20 text-warning";
    case "staff":
      return "bg-primary/20 text-primary";
    default:
      return "bg-slate-200 text-slate-600 dark:bg-darkmode-400 dark:text-slate-300";
  }
};

const getStatusBadgeClass = (isActive: boolean) => {
  return isActive
    ? "bg-success/20 text-success"
    : "bg-danger/20 text-danger";
};

// Calculate age from birthday
const calculateAge = (birthDate: string | null) => {
  if (!birthDate) return "-";
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
};

// Format date for display
const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
};

// Format date for CV (longer format)
const formatDateLong = (dateStr: string | null) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" });
};

// Computed properties for CV preview user data
const cvEducationList = computed(() => {
  if (!cvPreviewUser.value?.education) return [];
  try {
    return JSON.parse(cvPreviewUser.value.education);
  } catch {
    return [];
  }
});

const cvEmergencyContactList = computed(() => {
  if (!cvPreviewUser.value?.emergency_contacts) return [];
  try {
    return JSON.parse(cvPreviewUser.value.emergency_contacts);
  } catch {
    return [];
  }
});

const cvSocialMediaList = computed(() => {
  if (!cvPreviewUser.value?.social_media) return [];
  try {
    return JSON.parse(cvPreviewUser.value.social_media);
  } catch {
    return [];
  }
});
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">User Management</h2>
      <div class="w-full sm:w-auto flex mt-4 sm:mt-0">
        <Button variant="primary" class="shadow-md" @click="openAddModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add New User
        </Button>
      </div>
    </div>

    <!-- Success Alert -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Search & Filter -->
    <div class="intro-y box p-5 mt-5">
      <div class="flex flex-col sm:flex-row sm:items-end gap-5">
        <div class="flex-1">
          <FormLabel>Search</FormLabel>
          <div class="relative">
            <Lucide
              icon="Search"
              class="absolute inset-y-0 left-0 w-4 h-4 my-auto ml-3 text-slate-500"
            />
            <FormInput
              v-model="searchQuery"
              type="text"
              class="pl-10"
              placeholder="Search users..."
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Users Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">User</th>
            <th class="px-5 py-3 font-medium">Email</th>
            <th class="px-5 py-3 font-medium">Age</th>
            <th class="px-5 py-3 font-medium">Start Date</th>
            <th class="px-5 py-3 font-medium">Department</th>
            <th class="px-5 py-3 font-medium">Position</th>
            <th class="px-5 py-3 font-medium">Role</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="user in filteredUsers"
            :key="user.id"
            class="border-b border-slate-200 dark:border-darkmode-400"
          >
            <td class="px-5 py-4">
              <div class="flex items-center">
                <div class="w-10 h-10 rounded-full overflow-hidden flex-shrink-0">
                  <img
                    v-if="user.avatar_url"
                    :src="user.avatar_url"
                    alt=""
                    class="w-full h-full object-cover"
                  />
                  <div
                    v-else
                    class="w-full h-full bg-primary flex items-center justify-center text-white font-bold"
                  >
                    {{ (user.first_name?.charAt(0) || user.email.charAt(0)).toUpperCase() }}
                  </div>
                </div>
                <div class="ml-3">
                  <div class="font-medium">
                    {{ user.first_name }} {{ user.last_name }}
                  </div>
                  <div class="text-slate-500 text-xs">{{ user.phone || 'No phone' }}</div>
                </div>
              </div>
            </td>
            <td class="px-5 py-4">{{ user.email }}</td>
            <td class="px-5 py-4 text-slate-600 dark:text-slate-400">
              {{ calculateAge(user.birthday) }}
            </td>
            <td class="px-5 py-4 text-slate-600 dark:text-slate-400">
              {{ formatDate(user.first_working_date) }}
            </td>
            <td class="px-5 py-4 text-slate-600 dark:text-slate-400">
              {{ getDepartmentName(user.department_id) }}
            </td>
            <td class="px-5 py-4 text-slate-600 dark:text-slate-400">
              {{ getPositionName(user.position_id) }}
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium capitalize',
                  getRoleBadgeClass(user.role),
                ]"
              >
                {{ user.role }}
              </span>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusBadgeClass(user.is_active),
                ]"
              >
                {{ user.is_active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <!-- Switch/Impersonate Button - Only for real admins, not for self -->
                <button
                  v-if="authStore.isRealAdmin && user.id !== authStore.user?.id && !authStore.isImpersonating"
                  class="text-primary hover:text-primary/80"
                  title="Switch to this user"
                  @click="handleImpersonate(user)"
                >
                  <Lucide icon="UserCog" class="w-4 h-4" />
                </button>
                <button
                  class="text-slate-600 hover:text-primary"
                  title="Preview CV"
                  @click="previewUserCV(user)"
                >
                  <Lucide icon="Eye" class="w-4 h-4" />
                </button>
                <button
                  class="text-primary hover:text-primary/80"
                  title="Edit"
                  @click="openEditModal(user)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
                <button
                  v-if="user.id !== authStore.user?.id"
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="openDeleteModal(user)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="filteredUsers.length === 0">
            <td colspan="9" class="px-5 py-10 text-center text-slate-500">
              <Lucide icon="Users" class="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>No users found</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Add User Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="showAddModal"
          class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto"
        >
          <div class="fixed inset-0 bg-black/60" @click="showAddModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-lg mx-4 p-6 z-10 transform transition-all duration-200 scale-100 animate-modal-in">
        <div class="flex items-center justify-between mb-5">
          <h3 class="text-lg font-medium">Add New User</h3>
          <button @click="showAddModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </button>
        </div>

        <Alert v-if="formError" variant="soft-danger" class="mb-5">
          {{ formError }}
        </Alert>

        <form @submit.prevent="handleAddUser">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <FormLabel>First Name</FormLabel>
              <FormInput v-model="formData.first_name" type="text" placeholder="First name" />
            </div>
            <div>
              <FormLabel>Last Name</FormLabel>
              <FormInput v-model="formData.last_name" type="text" placeholder="Last name" />
            </div>
          </div>
          <div class="mt-3">
            <FormLabel>Email *</FormLabel>
            <FormInput v-model="formData.email" type="email" placeholder="Email address" />
          </div>
          <div class="mt-3">
            <FormLabel>Password *</FormLabel>
            <FormInput v-model="formData.password" type="password" placeholder="Password (min 6 chars)" />
          </div>
          <div class="mt-3">
            <FormLabel>Phone</FormLabel>
            <FormInput v-model="formData.phone" type="tel" placeholder="Phone number" />
          </div>
          <div class="mt-3">
            <FormLabel>Role</FormLabel>
            <select
              v-model="formData.role"
              class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
            >
              <option v-for="role in usersStore.roles" :key="role.id" :value="role.name">
                {{ role.name }} - {{ role.description }}
              </option>
            </select>
          </div>
          <div class="mt-5 flex justify-end gap-3">
            <Button type="button" variant="outline-secondary" @click="showAddModal = false">
              Cancel
            </Button>
            <Button type="submit" variant="primary" :disabled="usersStore.loading">
              {{ usersStore.loading ? 'Creating...' : 'Create User' }}
            </Button>
          </div>
        </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Edit User Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="showEditModal"
          class="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto py-8"
        >
          <div class="fixed inset-0 bg-black/60" @click="showEditModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-3xl mx-4 p-6 z-10 transform transition-all duration-200 scale-100 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">Edit User</h3>
              <button @click="showEditModal = false">
                <Lucide icon="X" class="w-5 h-5" />
              </button>
            </div>

            <Alert v-if="formError" variant="soft-danger" class="mb-5">
              {{ formError }}
            </Alert>

            <form @submit.prevent="handleEditUser" class="max-h-[70vh] overflow-y-auto pr-2">
              <!-- Basic Info Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mb-3">Basic Information</h4>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>First Name</FormLabel>
                  <FormInput v-model="formData.first_name" type="text" placeholder="First name" />
                </div>
                <div>
                  <FormLabel>Last Name</FormLabel>
                  <FormInput v-model="formData.last_name" type="text" placeholder="Last name" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Email</FormLabel>
                  <FormInput :value="formData.email" type="email" disabled />
                  <p class="text-xs text-slate-500 mt-1">Email cannot be changed</p>
                </div>
                <div>
                  <FormLabel>Phone</FormLabel>
                  <FormInput v-model="formData.phone" type="tel" placeholder="Phone number" />
                </div>
              </div>

              <!-- Personal Details Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary">Personal Details</h4>
              <div class="grid grid-cols-3 gap-4">
                <div>
                  <FormLabel>IC Number</FormLabel>
                  <FormInput v-model="formData.ic_number" type="text" placeholder="IC Number" />
                </div>
                <div>
                  <FormLabel>Birthday</FormLabel>
                  <FormInput v-model="formData.birthday" type="date" />
                </div>
                <div>
                  <FormLabel>User Type</FormLabel>
                  <select
                    v-model="formData.user_type"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option value="staff">Staff</option>
                    <option value="internship">Internship</option>
                    <option value="vendor">Vendor</option>
                  </select>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Race</FormLabel>
                  <select
                    v-model="formData.race"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option value="">Select Race</option>
                    <option value="Malay">Malay</option>
                    <option value="Chinese">Chinese</option>
                    <option value="Indian">Indian</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div>
                  <FormLabel>Religion</FormLabel>
                  <select
                    v-model="formData.religion"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option value="">Select Religion</option>
                    <option value="Islam">Islam</option>
                    <option value="Buddhism">Buddhism</option>
                    <option value="Christianity">Christianity</option>
                    <option value="Hinduism">Hinduism</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
              </div>

              <!-- Address Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary">Address</h4>
              <div>
                <FormLabel>Address</FormLabel>
                <FormInput v-model="formData.address" type="text" placeholder="Street address" />
              </div>
              <div class="grid grid-cols-3 gap-4 mt-3">
                <div>
                  <FormLabel>City</FormLabel>
                  <FormInput v-model="formData.city" type="text" placeholder="City" />
                </div>
                <div>
                  <FormLabel>State</FormLabel>
                  <FormInput v-model="formData.state" type="text" placeholder="State" />
                </div>
                <div>
                  <FormLabel>Postal Code</FormLabel>
                  <FormInput v-model="formData.postal_code" type="text" placeholder="Postal code" />
                </div>
              </div>
              <div class="mt-3">
                <FormLabel>Country</FormLabel>
                <FormInput v-model="formData.country" type="text" placeholder="Country" />
              </div>

              <!-- Employment Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary">Employment</h4>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>Department</FormLabel>
                  <select
                    v-model="formData.department_id"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option value="">No Department</option>
                    <option v-for="dept in departmentsStore.departments" :key="dept.id" :value="dept.id">
                      {{ dept.name }}
                    </option>
                  </select>
                </div>
                <div>
                  <FormLabel>Position</FormLabel>
                  <select
                    v-model="formData.position_id"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                    :disabled="!formData.department_id"
                  >
                    <option value="">No Position</option>
                    <option v-for="pos in availablePositions" :key="pos.id" :value="pos.id">
                      {{ pos.name }} (Level {{ pos.level }})
                    </option>
                  </select>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>First Working Date</FormLabel>
                  <FormInput v-model="formData.first_working_date" type="date" />
                </div>
                <div>
                  <FormLabel>KWSP Number</FormLabel>
                  <FormInput v-model="formData.kwsp_number" type="text" placeholder="KWSP Number" />
                </div>
              </div>

              <!-- Role & Status Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary">Role & Status</h4>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>Role</FormLabel>
                  <select
                    v-model="formData.role"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option v-for="role in usersStore.roles" :key="role.id" :value="role.name">
                      {{ role.name }} - {{ role.description }}
                    </option>
                  </select>
                </div>
                <div>
                  <FormLabel>Status</FormLabel>
                  <div class="flex items-center gap-4 mt-2">
                    <label class="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        v-model="formData.is_active"
                        :value="true"
                        class="w-4 h-4 text-primary border-slate-300 focus:ring-primary"
                      />
                      <span class="ml-2 text-sm">Active</span>
                    </label>
                    <label class="flex items-center cursor-pointer">
                      <input
                        type="radio"
                        v-model="formData.is_active"
                        :value="false"
                        class="w-4 h-4 text-danger border-slate-300 focus:ring-danger"
                      />
                      <span class="ml-2 text-sm">Inactive</span>
                    </label>
                  </div>
                </div>
              </div>

              <!-- Education Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary flex items-center justify-between">
                Education
                <Button type="button" variant="outline-primary" size="sm" @click="addEducation">
                  <Lucide icon="Plus" class="w-3 h-3 mr-1" /> Add
                </Button>
              </h4>
              <div v-for="(edu, index) in formData.education" :key="index" class="border rounded-lg p-3 mb-3 relative">
                <button type="button" class="absolute top-2 right-2 text-danger" @click="removeEducation(index)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
                <div class="grid grid-cols-4 gap-3">
                  <div>
                    <FormLabel class="text-xs">Level/Degree</FormLabel>
                    <FormInput v-model="edu.level" type="text" placeholder="SPM, Diploma, etc." />
                  </div>
                  <div>
                    <FormLabel class="text-xs">Field of Study</FormLabel>
                    <FormInput v-model="edu.field" type="text" placeholder="Computer Science, etc." />
                  </div>
                  <div>
                    <FormLabel class="text-xs">Institution</FormLabel>
                    <FormInput v-model="edu.institution" type="text" placeholder="University/School" />
                  </div>
                  <div>
                    <FormLabel class="text-xs">Year</FormLabel>
                    <FormInput v-model="edu.year" type="text" placeholder="2020" />
                  </div>
                </div>
              </div>
              <p v-if="formData.education.length === 0" class="text-sm text-slate-500 italic">No education entries</p>

              <!-- Emergency Contacts Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary flex items-center justify-between">
                Emergency Contacts
                <Button type="button" variant="outline-primary" size="sm" @click="addEmergencyContact">
                  <Lucide icon="Plus" class="w-3 h-3 mr-1" /> Add
                </Button>
              </h4>
              <div v-for="(contact, index) in formData.emergency_contacts" :key="index" class="border rounded-lg p-3 mb-3 relative">
                <button type="button" class="absolute top-2 right-2 text-danger" @click="removeEmergencyContact(index)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
                <div class="grid grid-cols-3 gap-3">
                  <div>
                    <FormLabel class="text-xs">Name</FormLabel>
                    <FormInput v-model="contact.name" type="text" placeholder="Contact name" />
                  </div>
                  <div>
                    <FormLabel class="text-xs">Relationship</FormLabel>
                    <FormInput v-model="contact.relationship" type="text" placeholder="Parent, Spouse, etc." />
                  </div>
                  <div>
                    <FormLabel class="text-xs">Phone</FormLabel>
                    <FormInput v-model="contact.phone" type="tel" placeholder="Phone number" />
                  </div>
                </div>
              </div>
              <p v-if="formData.emergency_contacts.length === 0" class="text-sm text-slate-500 italic">No emergency contacts</p>

              <!-- Social Media Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary flex items-center justify-between">
                Social Media
                <Button type="button" variant="outline-primary" size="sm" @click="addSocialMedia">
                  <Lucide icon="Plus" class="w-3 h-3 mr-1" /> Add
                </Button>
              </h4>
              <div v-for="(social, index) in formData.social_media" :key="index" class="border rounded-lg p-3 mb-3 relative">
                <button type="button" class="absolute top-2 right-2 text-danger" @click="removeSocialMedia(index)">
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <FormLabel class="text-xs">Platform</FormLabel>
                    <select
                      v-model="social.platform"
                      class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent text-sm"
                    >
                      <option value="">Select Platform</option>
                      <option value="LinkedIn">LinkedIn</option>
                      <option value="GitHub">GitHub</option>
                      <option value="Twitter">Twitter</option>
                      <option value="Facebook">Facebook</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Website">Website</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <FormLabel class="text-xs">URL</FormLabel>
                    <FormInput v-model="social.url" type="url" placeholder="https://..." />
                  </div>
                </div>
              </div>
              <p v-if="formData.social_media.length === 0" class="text-sm text-slate-500 italic">No social media links</p>

              <!-- Password Management Section -->
              <h4 class="font-medium text-slate-700 dark:text-slate-300 mt-5 mb-3 pt-3 border-t border-primary">Password Management</h4>
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>New Password</FormLabel>
                  <FormInput v-model="newPassword" type="password" placeholder="Enter new password" />
                </div>
                <div class="flex items-end gap-2">
                  <Button type="button" variant="primary" size="sm" @click="handleChangePassword" :disabled="!newPassword">
                    Change Password
                  </Button>
                  <Button type="button" variant="outline-primary" size="sm" @click="handleSendPasswordReset" :disabled="sendingResetEmail">
                    {{ sendingResetEmail ? 'Sending...' : 'Send Reset Link' }}
                  </Button>
                </div>
              </div>
            </form>

            <div class="mt-5 flex justify-end gap-3 pt-3 border-t">
              <Button type="button" variant="outline-secondary" @click="showEditModal = false">
                Cancel
              </Button>
              <Button variant="primary" :disabled="usersStore.loading" @click="handleEditUser">
                {{ usersStore.loading ? 'Saving...' : 'Save Changes' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Delete Confirmation Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="showDeleteModal"
          class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto"
        >
          <div class="fixed inset-0 bg-black/60" @click="showDeleteModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 transform transition-all duration-200 scale-100 animate-modal-in">
            <div class="text-center">
              <Lucide icon="AlertTriangle" class="w-16 h-16 mx-auto text-danger" />
              <h3 class="mt-4 text-lg font-medium">Delete User?</h3>
              <p class="mt-2 text-slate-500">
                Are you sure you want to delete
                <strong>{{ selectedUser?.first_name }} {{ selectedUser?.last_name }}</strong>?
                This action cannot be undone.
              </p>
            </div>
            <div class="mt-5 flex justify-center gap-3">
              <Button variant="outline-secondary" @click="showDeleteModal = false">
                Cancel
              </Button>
              <Button variant="danger" :disabled="usersStore.loading" @click="handleDeleteUser">
                {{ usersStore.loading ? 'Deleting...' : 'Delete User' }}
              </Button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- CV Preview Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showCVPreviewModal && cvPreviewUser" class="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto p-2 sm:p-4">
          <div class="fixed inset-0 bg-black/60" @click="closeCVPreview"></div>
          
          <!-- Modal Container -->
          <div class="relative bg-white rounded-lg shadow-2xl w-full max-w-[900px] my-2 sm:my-8 z-10">
            <!-- Modal Header -->
            <div class="flex items-center justify-between p-3 sm:p-4 border-b sticky top-0 bg-white z-10">
              <h3 class="text-sm sm:text-lg font-medium">CV Preview</h3>
              <div class="flex items-center gap-2">
                <Button variant="primary" size="sm" class="!px-2 sm:!px-4" @click="downloadCVPDF">
                  <Lucide icon="Download" class="w-4 h-4 sm:mr-2" /> <span class="hidden sm:inline">Download PDF</span>
                </Button>
                <button @click="closeCVPreview" class="ml-2">
                  <Lucide icon="X" class="w-5 h-5" />
                </button>
              </div>
            </div>

            <!-- CV Content - responsive width -->
            <div class="cv-responsive-wrapper">
            <!-- CV Content -->
            <div ref="cvRef" class="cv-container bg-white cv-responsive">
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
                      {{ cvPreviewUser.first_name?.charAt(0)?.toUpperCase() || 'U' }}
                    </div>
                  </div>
                  <!-- Name & Contact -->
                  <div class="flex-1">
                    <h1 class="text-3xl font-bold mb-1">{{ cvPreviewUser.first_name }} {{ cvPreviewUser.last_name }}</h1>
                    <p class="text-white/80 text-lg mb-4">{{ cvPreviewUser.user_type === 'staff' ? 'Staff' : cvPreviewUser.user_type === 'internship' ? 'Intern' : 'Vendor' }}</p>
                    <div class="grid grid-cols-2 gap-2 text-sm">
                      <div class="flex items-center gap-2">
                        <Lucide icon="Mail" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                        <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ cvPreviewUser.email }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <Lucide icon="Phone" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                        <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ cvPreviewUser.phone || '-' }}</span>
                      </div>
                      <div class="flex items-center gap-2">
                        <Lucide icon="MapPin" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                        <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ cvPreviewUser.city || '-' }}, {{ cvPreviewUser.state || '-' }}</span>
                      </div>
                      <div v-if="cvPreviewUser.birthday" class="flex items-center gap-2">
                        <Lucide icon="Calendar" class="w-4 h-4 flex-shrink-0" :style="{ marginTop: isPdfMode ? '1px' : '1px' }" />
                        <span :style="{ marginTop: isPdfMode ? '-10px' : '4px' }">{{ formatDateLong(cvPreviewUser.birthday) }}</span>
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
                          <p class="font-medium">{{ cvPreviewUser.ic_number || '-' }}</p>
                        </div>
                        <div v-if="cvPreviewUser.birthday">
                          <span class="text-slate-500">Age:</span>
                          <p class="font-medium">{{ calculateAge(cvPreviewUser.birthday) }} years old</p>
                        </div>
                        <div>
                          <span class="text-slate-500">Race:</span>
                          <p class="font-medium">{{ cvPreviewUser.race || '-' }}</p>
                        </div>
                        <div>
                          <span class="text-slate-500">Religion:</span>
                          <p class="font-medium">{{ cvPreviewUser.religion || '-' }}</p>
                        </div>
                      </div>
                    </div>

                    <!-- Address -->
                    <div>
                      <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Address</h2>
                      <p class="text-sm">
                        {{ cvPreviewUser.address || '-' }}<br>
                        {{ cvPreviewUser.postal_code }} {{ cvPreviewUser.city }}<br>
                        {{ cvPreviewUser.state }}, {{ cvPreviewUser.country || 'Malaysia' }}
                      </p>
                    </div>

                    <!-- Social Media -->
                    <div v-if="cvSocialMediaList.length > 0">
                      <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Social Media</h2>
                      <div class="space-y-2 text-sm">
                        <div v-for="(social, idx) in cvSocialMediaList" :key="idx">
                          <span class="font-medium">{{ social.platform }}:</span>
                          <p class="text-slate-600 break-all text-xs mt-0.5">{{ social.url }}</p>
                        </div>
                      </div>
                    </div>

                    <!-- Emergency Contact -->
                    <div v-if="cvEmergencyContactList.length > 0">
                      <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Emergency Contact</h2>
                      <div class="space-y-3 text-sm">
                        <div v-for="(contact, idx) in cvEmergencyContactList" :key="idx">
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
                    <div v-if="cvEducationList.length > 0">
                      <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Education</h2>
                      <div class="space-y-4">
                        <div v-for="(edu, idx) in cvEducationList" :key="idx" class="flex gap-3">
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
                    <div v-if="cvPreviewUser.first_working_date">
                      <h2 class="text-lg font-bold text-primary border-b-2 border-primary pb-1 mb-3">Employment</h2>
                      <div class="space-y-2">
                        <div>
                          <span class="text-slate-500 text-sm">First Working Day:</span>
                          <p class="font-medium">{{ formatDateLong(cvPreviewUser.first_working_date) }}</p>
                        </div>
                        <div v-if="cvPreviewUser.kwsp_number">
                          <span class="text-slate-500 text-sm">KWSP Number:</span>
                          <p class="font-medium">{{ cvPreviewUser.kwsp_number }}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Footer -->
              <div class="px-6 pb-4">
                <div class="border-t pt-3 text-center text-xs text-slate-400">
                  Last updated: {{ cvPreviewUser.updated_at ? formatDateLong(cvPreviewUser.updated_at) : formatDateLong(new Date().toISOString()) }}
                </div>
              </div>
            </div>
            </div><!-- End CV wrapper -->
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style>
/* CV Print styles */
.cv-container {
  font-family: 'Inter', sans-serif;
}
</style>
