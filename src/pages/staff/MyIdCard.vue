<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useAuthStore } from "@/stores/auth";
import { useDepartmentsStore } from "@/stores/departments";
import { useStaffCodeStore } from "@/stores/staffCode";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const authStore = useAuthStore();
const departmentsStore = useDepartmentsStore();
const staffCodeStore = useStaffCodeStore();

const loading = ref(true);
const generating = ref(false);
const formError = ref("");
const formSuccess = ref("");
const idCardRef = ref<HTMLElement | null>(null);

const profile = computed(() => authStore.profile);

const department = computed(() => {
  if (!profile.value?.department_id) return null;
  return departmentsStore.getDepartmentById(profile.value.department_id);
});

const position = computed(() => {
  if (!profile.value?.position_id) return null;
  return departmentsStore.positions.find((p) => p.id === profile.value?.position_id);
});

const fullName = computed(() => {
  if (!profile.value) return "";
  return `${profile.value.first_name || ""} ${profile.value.last_name || ""}`.trim();
});

const firstName = computed(() => profile.value?.first_name?.toUpperCase() || "STAFF");

const positionTitle = computed(() => {
  if (!position.value?.name) return "STAFF";
  return position.value.name.toUpperCase();
});

const staffCode = computed(() => profile.value?.staff_code || "Not Assigned");

onMounted(async () => {
  try {
    await Promise.all([
      departmentsStore.fetchDepartments(),
      departmentsStore.fetchPositions(),
    ]);
  } catch (err) {
    console.error("Error loading data:", err);
  } finally {
    loading.value = false;
  }
});

const generateStaffCode = async () => {
  if (!profile.value?.id || !profile.value?.department_id) {
    formError.value = "Department must be assigned before generating staff code";
    return;
  }

  generating.value = true;
  const { staffCode, error } = await staffCodeStore.assignStaffCode(
    profile.value.id,
    profile.value.department_id
  );

  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = `Staff code generated: ${staffCode}`;
    await authStore.fetchProfile();
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
  generating.value = false;
};

const printIdCard = () => {
  const cardElement = idCardRef.value;
  if (!cardElement) return;

  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  // Get the avatar URL or placeholder
  const avatarUrl = profile.value?.avatar_url || 
    `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName.value)}&size=300&background=e2e8f0&color=64748b`;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Staff ID Card - ${fullName.value}</title>
      <style>
        @page { 
          size: 54mm 86mm; 
          margin: 0; 
        }
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body { 
          margin: 0; 
          padding: 0; 
          font-family: 'Segoe UI', Arial, sans-serif;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .id-card {
          width: 54mm;
          height: 86mm;
          background: #3b5998;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .header {
          background: #2d4373;
          padding: 4mm 3mm;
          text-align: center;
        }
        .header-text {
          color: white;
          font-size: 10pt;
          font-weight: bold;
          letter-spacing: 1px;
        }
        .photo-section {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3mm;
          background: #3b5998;
        }
        .photo-frame {
          width: 38mm;
          height: 45mm;
          background: white;
          border-radius: 2mm;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        }
        .photo-frame img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .footer {
          background: #1e3a5f;
          padding: 4mm 3mm;
          text-align: center;
        }
        .name {
          color: white;
          font-size: 12pt;
          font-weight: bold;
          letter-spacing: 0.5px;
          margin-bottom: 1mm;
        }
        .position {
          color: #a0b4c8;
          font-size: 7pt;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        @media print {
          body { 
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="id-card">
        <div class="header">
          <div class="header-text">CETAKNOW STAFF</div>
        </div>
        <div class="photo-section">
          <div class="photo-frame">
            <img src="${avatarUrl}" alt="${fullName.value}" />
          </div>
        </div>
        <div class="footer">
          <div class="name">${firstName.value}</div>
          <div class="position">${positionTitle.value}</div>
        </div>
      </div>
    </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
  }, 500);
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">My ID Card</h2>
      <div class="flex gap-2">
        <Button
          v-if="!profile?.staff_code && profile?.department_id"
          variant="outline-primary"
          @click="generateStaffCode"
          :disabled="generating"
        >
          <Lucide v-if="generating" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          <Lucide v-else icon="Hash" class="w-4 h-4 mr-2" />
          Generate Staff Code
        </Button>
        <Button variant="primary" @click="printIdCard" :disabled="!profile?.staff_code">
          <Lucide icon="Printer" class="w-4 h-4 mr-2" />
          Print ID Card
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <!-- ID Card Preview -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4">ID Card Preview</h3>
        
        <!-- Vertical ID Card matching reference -->
        <div
          ref="idCardRef"
          class="mx-auto w-[200px] rounded-xl overflow-hidden shadow-xl"
          style="aspect-ratio: 54/86;"
        >
          <!-- Header -->
          <div class="bg-[#2d4373] py-3 px-2 text-center">
            <span class="text-white font-bold text-sm tracking-wider">CETAKNOW STAFF</span>
          </div>
          
          <!-- Photo Section -->
          <div class="bg-[#3b5998] flex items-center justify-center py-4 px-3">
            <div class="w-[140px] h-[170px] bg-white rounded-lg overflow-hidden shadow-lg">
              <img
                v-if="profile?.avatar_url"
                :src="profile.avatar_url"
                :alt="fullName"
                class="w-full h-full object-cover"
              />
              <div v-else class="w-full h-full flex items-center justify-center bg-slate-200">
                <Lucide icon="User" class="w-16 h-16 text-slate-400" />
              </div>
            </div>
          </div>
          
          <!-- Footer with Name & Position -->
          <div class="bg-[#1e3a5f] py-3 px-2 text-center">
            <div class="text-white font-bold text-base tracking-wide">{{ firstName }}</div>
            <div class="text-[#a0b4c8] text-[10px] uppercase tracking-wider mt-0.5">{{ positionTitle }}</div>
          </div>
        </div>

        <p class="text-center text-sm text-slate-500 mt-4">
          ID Card Size: 54mm × 86mm (Portrait)
        </p>
      </div>

      <!-- Staff Information -->
      <div class="intro-y box p-5">
        <h3 class="font-medium mb-4">Staff Information</h3>
        
        <div class="space-y-4">
          <div class="flex items-center gap-4 p-3 bg-slate-50 rounded-lg">
            <div class="w-16 h-16 rounded-full overflow-hidden bg-slate-200">
              <img
                v-if="profile?.avatar_url"
                :src="profile.avatar_url"
                :alt="fullName"
                class="w-full h-full object-cover"
              />
              <div v-else class="w-full h-full flex items-center justify-center">
                <Lucide icon="User" class="w-8 h-8 text-slate-400" />
              </div>
            </div>
            <div>
              <div class="font-bold text-lg">{{ fullName || "-" }}</div>
              <div class="text-slate-500">{{ profile?.email }}</div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-slate-500">Staff Code</div>
              <div class="font-mono font-bold text-lg text-primary">{{ staffCode }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Department</div>
              <div class="font-medium">{{ department?.name || "Not Assigned" }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Position</div>
              <div class="font-medium">{{ position?.name || "Not Assigned" }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">User Type</div>
              <div class="font-medium capitalize">{{ profile?.user_type || "Staff" }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Phone</div>
              <div class="font-medium">{{ profile?.phone || "-" }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Join Date</div>
              <div class="font-medium">
                {{ profile?.first_working_date 
                  ? new Date(profile.first_working_date).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })
                  : "-" 
                }}
              </div>
            </div>
          </div>

          <div v-if="!profile?.staff_code" class="p-4 bg-amber-50 rounded-lg">
            <div class="flex items-center gap-2 text-amber-700">
              <Lucide icon="AlertTriangle" class="w-5 h-5" />
              <span class="font-medium">Staff code not generated</span>
            </div>
            <p class="text-sm text-amber-600 mt-1">
              {{ profile?.department_id 
                ? "Click 'Generate Staff Code' to create your unique staff ID."
                : "Please contact HR to assign you to a department first."
              }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
