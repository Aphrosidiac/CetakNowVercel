<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useStockItemsStore } from "@/stores/stockItems";
import { useSuppliersStore } from "@/stores/suppliers";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import QRCode from "qrcode";

const route = useRoute();
const router = useRouter();
const stockStore = useStockItemsStore();
const suppliersStore = useSuppliersStore();

const stockId = computed(() => route.params.id as string);
const qrCodeDataUrl = ref("");
const labelRef = ref<HTMLElement | null>(null);
const loading = ref(true);

const stockItem = computed(() => {
  return stockStore.stockItems.find((s) => s.id === stockId.value);
});

const supplierName = computed(() => {
  if (!stockItem.value?.supplier_id) return "-";
  const supplier = suppliersStore.suppliers.find((s) => s.id === stockItem.value?.supplier_id);
  return supplier?.supplier_name || "-";
});

const specString = computed(() => {
  if (!stockItem.value?.specifications) return "";
  const specs = stockItem.value.specifications as Record<string, string>;
  const parts: string[] = [];
  if (specs.weight) parts.push(specs.weight);
  if (specs.size) parts.push(specs.size);
  if (specs.color) parts.push(specs.color);
  return parts.join(", ");
});

const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

onMounted(async () => {
  await Promise.all([
    stockStore.fetchStockItems(),
    suppliersStore.fetchSuppliers(),
  ]);

  if (stockItem.value) {
    await generateQRCode();
  }
  loading.value = false;
});

const generateQRCode = async () => {
  if (!stockItem.value) return;

  try {
    // QR code contains stock code and key information
    const qrData = JSON.stringify({
      code: stockItem.value.stock_code,
      name: stockItem.value.item_name,
      rack: stockItem.value.rack_location,
    });

    qrCodeDataUrl.value = await QRCode.toDataURL(qrData, {
      width: 120,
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
  router.push({ name: "stock_management" });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header (hidden in print) -->
    <div class="flex items-center print:hidden">
      <button class="mr-4" @click="goBack">
        <Lucide icon="ArrowLeft" class="w-5 h-5" />
      </button>
      <h2 class="text-lg font-medium">Stock Label</h2>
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
      <p class="mt-4 text-slate-500">Loading stock data...</p>
    </div>

    <!-- Not Found State -->
    <div v-else-if="!stockItem" class="box p-10 mt-5 text-center">
      <Lucide icon="AlertCircle" class="w-12 h-12 mx-auto text-danger" />
      <p class="mt-4">Stock item not found</p>
      <Button variant="primary" class="mt-4" @click="goBack">
        Go Back
      </Button>
    </div>

    <!-- Label Preview -->
    <div v-else class="mt-5 flex justify-center">
      <div class="box p-4 print:shadow-none print:border print:border-black">
        <!-- Label Container - sized for thermal printer (100mm x 60mm approx) -->
        <div
          ref="labelRef"
          class="bg-white p-4 border-2 border-dashed border-slate-300 print:border-solid print:border-black"
          style="width: 380px; min-height: 200px;"
        >
          <!-- Header -->
          <div class="flex items-start gap-4">
            <!-- QR Code -->
            <div class="flex-shrink-0">
              <img
                v-if="qrCodeDataUrl"
                :src="qrCodeDataUrl"
                alt="QR Code"
                class="w-24 h-24"
              />
              <div
                v-else
                class="w-24 h-24 bg-slate-100 flex items-center justify-center"
              >
                <Lucide icon="QrCode" class="w-12 h-12 text-slate-400" />
              </div>
            </div>

            <!-- Title -->
            <div class="flex-1">
              <div class="text-xs text-slate-500 uppercase tracking-wider">CetakNow Stock</div>
              <div class="text-lg font-bold font-mono mt-1">
                {{ stockItem.stock_code }}
              </div>
            </div>
          </div>

          <!-- Divider -->
          <div class="border-t border-dashed border-slate-300 my-3 print:border-black"></div>

          <!-- Details -->
          <div class="space-y-1.5 text-sm">
            <div class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Item:</span>
              <span class="font-medium">{{ stockItem.item_name }}</span>
            </div>
            <div v-if="specString" class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Spec:</span>
              <span>{{ specString }}</span>
            </div>
            <div class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Supplier:</span>
              <span>{{ supplierName }}</span>
            </div>
            <div class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Received:</span>
              <span>{{ formatDate(stockItem.date_received) }}</span>
            </div>
            <div class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Location:</span>
              <span class="font-mono font-medium">{{ stockItem.rack_location || "-" }}</span>
            </div>
            <div class="flex">
              <span class="w-20 text-slate-500 flex-shrink-0">Qty:</span>
              <span class="font-medium">{{ stockItem.quantity }} {{ stockItem.unit }}</span>
            </div>
          </div>

          <!-- Footer -->
          <div class="mt-3 pt-2 border-t border-slate-200 print:border-black">
            <div class="flex justify-between text-xs text-slate-400">
              <span>Batch: {{ stockItem.batch_number || "-" }}</span>
              <span v-if="stockItem.expiry_date">Exp: {{ formatDate(stockItem.expiry_date) }}</span>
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
          <span>For thermal printers, adjust paper size to match your label (recommended: 100mm x 60mm)</span>
        </li>
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Set margins to "None" or "Minimum" for best results</span>
        </li>
        <li class="flex items-start">
          <Lucide icon="Check" class="w-4 h-4 mr-2 text-success flex-shrink-0 mt-0.5" />
          <span>Scan the QR code with any phone to view stock details</span>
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
