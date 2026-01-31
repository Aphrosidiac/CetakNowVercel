<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useMachinesStore } from "@/stores/machines";
import { useMachineAreasStore } from "@/stores/machineAreas";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import QRCode from "qrcode";

const route = useRoute();
const router = useRouter();
const machinesStore = useMachinesStore();
const areasStore = useMachineAreasStore();

const machineId = computed(() => route.params.id as string);
const qrCodeDataUrl = ref("");
const loading = ref(true);

const machine = computed(() => {
  return machinesStore.machines.find((m) => m.id === machineId.value);
});

const areaName = computed(() => {
  if (!machine.value?.area_id) return "-";
  const area = areasStore.areas.find((a) => a.id === machine.value?.area_id);
  return area?.area_name || "-";
});

const statusColor = computed(() => {
  switch (machine.value?.status) {
    case "running": return "text-green-600";
    case "idle": return "text-blue-600";
    case "maintenance": return "text-yellow-600";
    case "breakdown": return "text-red-600";
    default: return "text-slate-600";
  }
});

const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

onMounted(async () => {
  await Promise.all([
    machinesStore.fetchMachines(),
    areasStore.fetchAreas(),
  ]);

  if (machine.value) {
    await generateQRCode();
  }
  loading.value = false;
});

const generateQRCode = async () => {
  if (!machine.value) return;

  try {
    // QR code contains machine code and key information
    const qrData = JSON.stringify({
      code: machine.value.machine_code,
      name: machine.value.machine_name,
      type: machine.value.machine_type,
    });

    qrCodeDataUrl.value = await QRCode.toDataURL(qrData, {
      width: 150,
      margin: 1,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });
  } catch (err) {
    console.error("Failed to generate QR code:", err);
  }
};

const printLabel = () => {
  window.print();
};

const goBack = () => {
  router.push({ name: "machine_status" });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header (hidden in print) -->
    <div class="flex items-center print:hidden">
      <button class="mr-4" @click="goBack">
        <Lucide icon="ArrowLeft" class="w-5 h-5" />
      </button>
      <h2 class="text-lg font-medium">Machine Label</h2>
      <div class="ml-auto">
        <Button variant="primary" @click="printLabel">
          <Lucide icon="Printer" class="w-4 h-4 mr-2" />
          Print Label
        </Button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="box p-10 mt-5 text-center">
      <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
      <p class="mt-4 text-slate-500">Loading machine data...</p>
    </div>

    <!-- Not Found State -->
    <div v-else-if="!machine" class="box p-10 mt-5 text-center">
      <Lucide icon="AlertCircle" class="w-12 h-12 mx-auto text-danger" />
      <p class="mt-4">Machine not found</p>
      <Button variant="primary" class="mt-4" @click="goBack">
        Go Back
      </Button>
    </div>

    <!-- Label Preview -->
    <div v-else class="mt-5 flex justify-center">
      <div class="box p-4 print:shadow-none print:border print:border-black">
        <!-- Label Container - sized for machine label (larger than stock) -->
        <div
          class="bg-white p-5 border-2 border-dashed border-slate-300 print:border-solid print:border-black"
          style="width: 420px; min-height: 280px;"
        >
          <!-- Header with QR -->
          <div class="flex items-start gap-5">
            <!-- QR Code -->
            <div class="flex-shrink-0">
              <img
                v-if="qrCodeDataUrl"
                :src="qrCodeDataUrl"
                alt="QR Code"
                class="w-32 h-32"
              />
              <div
                v-else
                class="w-32 h-32 bg-slate-100 flex items-center justify-center"
              >
                <Lucide icon="QrCode" class="w-16 h-16 text-slate-400" />
              </div>
            </div>

            <!-- Machine Info -->
            <div class="flex-1">
              <div class="text-xs text-slate-500 uppercase tracking-wider">CetakNow Machine</div>
              <div class="text-2xl font-bold font-mono mt-1">
                {{ machine.machine_code }}
              </div>
              <div class="text-lg font-medium text-slate-700 mt-1">
                {{ machine.machine_name }}
              </div>
            </div>
          </div>

          <!-- Divider -->
          <div class="border-t-2 border-dashed border-slate-300 my-4 print:border-black"></div>

          <!-- Machine Details -->
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div class="flex">
              <span class="w-24 text-slate-500 flex-shrink-0">Type:</span>
              <span class="font-medium">{{ machine.machine_type }}</span>
            </div>
            <div class="flex">
              <span class="w-24 text-slate-500 flex-shrink-0">Area:</span>
              <span class="font-medium">{{ areaName }}</span>
            </div>
            <div class="flex">
              <span class="w-24 text-slate-500 flex-shrink-0">Status:</span>
              <span :class="['font-medium uppercase', statusColor]">
                {{ machine.status }}
              </span>
            </div>
            <div class="flex">
              <span class="w-24 text-slate-500 flex-shrink-0">Active:</span>
              <span class="font-medium">{{ machine.is_active ? 'Yes' : 'No' }}</span>
            </div>
          </div>

          <!-- Maintenance Info -->
          <div class="mt-4 pt-3 border-t border-slate-200 print:border-black">
            <div class="grid grid-cols-2 gap-3 text-sm">
              <div class="flex">
                <span class="w-24 text-slate-500 flex-shrink-0">Last Maint:</span>
                <span>{{ formatDate(machine.last_maintenance) }}</span>
              </div>
              <div class="flex">
                <span class="w-24 text-slate-500 flex-shrink-0">Next Maint:</span>
                <span class="font-medium text-primary">{{ formatDate(machine.next_maintenance) }}</span>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-4 pt-3 border-t border-slate-200 print:border-black">
            <div class="text-xs text-slate-400 text-center">
              Scan QR code for machine details • CetakNow Production
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Print Instructions (hidden in print) -->
    <div class="box p-5 mt-5 print:hidden">
      <h4 class="font-medium mb-3">Print Instructions</h4>
      <ul class="text-sm text-slate-500 space-y-2">
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Click "Print Label" button to open print dialog</span>
        </li>
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Recommended: Use durable label material for machines</span>
        </li>
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Stick the label on a visible part of the machine</span>
        </li>
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Scan the QR code with any phone to view machine details</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
@media print {
  body * {
    visibility: hidden;
  }
  
  .print\:hidden {
    display: none !important;
  }
}
</style>
