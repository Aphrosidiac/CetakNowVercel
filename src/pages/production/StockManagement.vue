<script setup lang="ts">
import { ref, onMounted, onUnmounted, onActivated, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useStockItemsStore, type StockItem, type StockCategory } from "@/stores/stockItems";
import { useSuppliersStore } from "@/stores/suppliers";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";
import QRCode from "qrcode";

const router = useRouter();
const stockStore = useStockItemsStore();
const suppliersStore = useSuppliersStore();

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();
const categoryDropdownId = "stockmgmt-category";
const statusDropdownId = "stockmgmt-status";
const rackDropdownId = "stockmgmt-rack";

const showCategoryDropdown = computed(() => isDropdownOpen(categoryDropdownId));
const showStatusDropdown = computed(() => isDropdownOpen(statusDropdownId));
const showRackDropdown = computed(() => isDropdownOpen(rackDropdownId));

const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

const selectedCategoryLabel = computed(() => {
  if (!filterCategory.value) return "All Category";
  const found = stockStore.categories.find(c => c.value === filterCategory.value);
  return found?.label || filterCategory.value;
});

const selectedStatusLabel = computed(() => {
  if (!filterStatus.value) return "All Status";
  const found = statusOptions.find(s => s.value === filterStatus.value);
  return found?.label || filterStatus.value;
});

const selectedRackLabel = computed(() => {
  if (!filterRack.value) return "All Racks";
  return filterRack.value;
});

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const searchQuery = ref("");
const filterCategory = ref("");
const filterStatus = ref("");
const filterRack = ref("");
const showDeleteModal = ref(false);
const showAdjustModal = ref(false);
const showLabelModal = ref(false);
const selectedItem = ref<StockItem | null>(null);
const qrCodeDataUrl = ref("");

const adjustType = ref<"in" | "out">("in");
const adjustQty = ref(0);
const adjustNotes = ref("");

const formError = ref("");
const formSuccess = ref("");

const statusOptions = [
  { value: "available", label: "Available", color: "bg-green-100 text-green-600" },
  { value: "reserved", label: "Reserved", color: "bg-blue-100 text-blue-600" },
  { value: "low_stock", label: "Low Stock", color: "bg-yellow-100 text-yellow-600" },
  { value: "out_of_stock", label: "Out of Stock", color: "bg-red-100 text-red-600" },
  { value: "discontinued", label: "Discontinued", color: "bg-slate-200 text-slate-500" },
];

const filteredItems = computed(() => {
  let result = stockStore.stockItems;

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (s) =>
        s.item_name.toLowerCase().includes(query) ||
        s.stock_code.toLowerCase().includes(query) ||
        s.rack_location?.toLowerCase().includes(query)
    );
  }

  if (filterCategory.value) {
    result = result.filter((s) => s.category === filterCategory.value);
  }

  if (filterStatus.value) {
    result = result.filter((s) => s.status === filterStatus.value);
  }

  if (filterRack.value) {
    result = result.filter((s) => s.rack_location === filterRack.value);
  }

  return result;
});

const uniqueRackLocations = computed(() => {
  const racks = new Set(stockStore.stockItems.map((s) => s.rack_location).filter(Boolean));
  return Array.from(racks).sort();
});

// Fetch data on mount
onMounted(async () => {
  await Promise.all([
    stockStore.fetchStockItems(),
    stockStore.fetchRackLocations(),
    suppliersStore.fetchSuppliers(),
  ]);
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

// Also refresh when navigating back to this page
onActivated(async () => {
  await stockStore.fetchStockItems();
});

const goToStockEntry = () => {
  router.push({ name: "stock_entry" });
};

const openLabelModal = async (item: StockItem) => {
  selectedItem.value = item;
  qrCodeDataUrl.value = "";
  showLabelModal.value = true;
  
  // Generate QR code
  try {
    const qrData = JSON.stringify({
      code: item.stock_code,
      name: item.item_name,
      rack: item.rack_location,
    });
    qrCodeDataUrl.value = await QRCode.toDataURL(qrData, {
      width: 120,
      margin: 1,
      color: { dark: "#000000", light: "#ffffff" },
    });
  } catch (err) {
    console.error("Failed to generate QR code:", err);
  }
};

const printLabel = () => {
  window.print();
};

const openAdjustModal = (item: StockItem) => {
  selectedItem.value = item;
  adjustType.value = "in";
  adjustQty.value = 0;
  adjustNotes.value = "";
  showAdjustModal.value = true;
};

const openDeleteModal = (item: StockItem) => {
  selectedItem.value = item;
  showDeleteModal.value = true;
};

const handleAdjustStock = async () => {
  if (!selectedItem.value || adjustQty.value <= 0) {
    formError.value = "Please enter a valid quantity";
    return;
  }

  const { error } = await stockStore.adjustStock(
    selectedItem.value.id,
    adjustQty.value,
    adjustType.value,
    adjustNotes.value
  );

  if (error) {
    formError.value = error;
  } else {
    showAdjustModal.value = false;
    formSuccess.value = "Stock adjusted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleDeleteItem = async () => {
  if (!selectedItem.value) return;

  const { error } = await stockStore.deleteStockItem(selectedItem.value.id);

  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Stock item deleted successfully!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleToggleDiscontinued = async (item: StockItem) => {
  const { error } = await stockStore.toggleDiscontinued(item.id);

  if (error) {
    formError.value = error;
  } else {
    const isNowDiscontinued = stockStore.getStockById(item.id)?.status === "discontinued";
    formSuccess.value = isNowDiscontinued 
      ? "Stock item marked as discontinued" 
      : "Stock item reactivated";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getStatusConfig = (status: string) => {
  return statusOptions.find((s) => s.value === status) || statusOptions[0];
};

const getCategoryLabel = (category: StockCategory) => {
  return stockStore.categories.find((c) => c.value === category)?.label || category;
};

const getSupplierName = (supplierId: string | null) => {
  if (!supplierId) return "-";
  const supplier = suppliersStore.suppliers.find((s) => s.id === supplierId);
  return supplier?.supplier_name || "-";
};

const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <h2 class="mr-auto text-lg font-medium">Stock Management</h2>
      <div class="w-full sm:w-auto flex mt-4 sm:mt-0">
        <Button variant="primary" class="shadow-md" @click="goToStockEntry">
          <Lucide icon="PackagePlus" class="w-4 h-4 mr-2" />
          Stock Entry
        </Button>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
            <Lucide icon="Package" class="w-6 h-6 text-primary" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ stockStore.stockStats.total }}</div>
            <div class="text-slate-500 text-sm">Total Items</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ stockStore.stockStats.available }}</div>
            <div class="text-slate-500 text-sm">Available</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-yellow-100 flex items-center justify-center">
            <Lucide icon="AlertTriangle" class="w-6 h-6 text-yellow-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ stockStore.stockStats.lowStock }}</div>
            <div class="text-slate-500 text-sm">Low Stock</div>
          </div>
        </div>
      </div>
      <div class="box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="XCircle" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-2xl font-bold">{{ stockStore.stockStats.outOfStock }}</div>
            <div class="text-slate-500 text-sm">Out of Stock</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Alerts -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>

    <!-- Search & Filter -->
    <div class="intro-y mt-5 relative z-50">
      <div class="flex flex-wrap items-center gap-4">
        <!-- Search -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Search</span>
          <div class="relative">
            <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model="searchQuery"
              type="text"
              class="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:ring-1 focus:ring-primary focus:border-primary w-40 text-slate-700 placeholder:text-slate-400"
              placeholder="Search..."
            />
          </div>
        </div>

        <!-- Category -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Category</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(categoryDropdownId, showCategoryDropdown)"
            >
              <span class="truncate">{{ selectedCategoryLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showCategoryDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterCategory === '' }"
                @click="filterCategory = ''; closeDropdown(categoryDropdownId)"
              >
                All Category
              </div>
              <div 
                v-for="cat in stockStore.categories" 
                :key="cat.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterCategory === cat.value }"
                @click="filterCategory = cat.value; closeDropdown(categoryDropdownId)"
              >
                {{ cat.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Status -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Status</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(statusDropdownId, showStatusDropdown)"
            >
              <span class="truncate">{{ selectedStatusLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showStatusDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === '' }"
                @click="filterStatus = ''; closeDropdown(statusDropdownId)"
              >
                All Status
              </div>
              <div 
                v-for="status in statusOptions" 
                :key="status.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterStatus === status.value }"
                @click="filterStatus = status.value; closeDropdown(statusDropdownId)"
              >
                {{ status.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Rack Location -->
        <div class="flex items-center gap-2">
          <span class="text-sm text-slate-600 font-medium">Rack</span>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer min-w-[120px] text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(rackDropdownId, showRackDropdown)"
            >
              <span class="truncate">{{ selectedRackLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showRackDropdown" 
              class="absolute left-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterRack === '' }"
                @click="filterRack = ''; closeDropdown(rackDropdownId)"
              >
                All Racks
              </div>
              <div 
                v-for="rack in uniqueRackLocations" 
                :key="rack || 'null'"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': filterRack === rack }"
                @click="filterRack = rack || ''; closeDropdown(rackDropdownId)"
              >
                {{ rack }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Stock Table -->
    <div class="intro-y box mt-5 overflow-auto">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-100 dark:bg-darkmode-400">
            <th class="px-5 py-3 font-medium">Stock Code</th>
            <th class="px-5 py-3 font-medium">Item Name</th>
            <th class="px-5 py-3 font-medium">Category</th>
            <th class="px-5 py-3 font-medium">Supplier</th>
            <th class="px-5 py-3 font-medium">Rack</th>
            <th class="px-5 py-3 font-medium">Quantity</th>
            <th class="px-5 py-3 font-medium">Status</th>
            <th class="px-5 py-3 font-medium">Received</th>
            <th class="px-5 py-3 font-medium text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in filteredItems"
            :key="item.id"
            :class="[
              'border-b border-slate-200 dark:border-darkmode-400',
              item.status === 'discontinued' ? 'opacity-50 bg-slate-50' : ''
            ]"
          >
            <td class="px-5 py-4">
              <span class="font-mono text-sm bg-slate-100 dark:bg-darkmode-400 px-2 py-1 rounded">
                {{ item.stock_code }}
              </span>
            </td>
            <td class="px-5 py-4">
              <div class="font-medium">{{ item.item_name }}</div>
            </td>
            <td class="px-5 py-4 text-slate-500">{{ getCategoryLabel(item.category) }}</td>
            <td class="px-5 py-4 text-slate-500">{{ getSupplierName(item.supplier_id) }}</td>
            <td class="px-5 py-4">
              <span class="font-mono text-sm">{{ item.rack_location || "-" }}</span>
            </td>
            <td class="px-5 py-4">
              <span :class="{ 'text-danger font-medium': item.quantity <= item.min_stock_level }">
                {{ item.quantity }} {{ item.unit }}
              </span>
            </td>
            <td class="px-5 py-4">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getStatusConfig(item.status).color,
                ]"
              >
                {{ getStatusConfig(item.status).label }}
              </span>
            </td>
            <td class="px-5 py-4 text-slate-500">{{ formatDate(item.date_received) }}</td>
            <td class="px-5 py-4">
              <div class="flex items-center justify-center gap-2">
                <button
                  class="text-primary hover:text-primary/80"
                  title="Print Label"
                  @click="openLabelModal(item)"
                >
                  <Lucide icon="QrCode" class="w-4 h-4" />
                </button>
                <button
                  class="text-slate-600 hover:text-primary"
                  title="Adjust Stock"
                  @click="openAdjustModal(item)"
                >
                  <Lucide icon="PlusCircle" class="w-4 h-4" />
                </button>
                <button
                  :class="item.status === 'discontinued' ? 'text-green-600 hover:text-green-700' : 'text-slate-400 hover:text-slate-600'"
                  :title="item.status === 'discontinued' ? 'Reactivate' : 'Mark as Discontinued'"
                  @click="handleToggleDiscontinued(item)"
                >
                  <Lucide :icon="item.status === 'discontinued' ? 'RotateCcw' : 'Ban'" class="w-4 h-4" />
                </button>
                <button
                  class="text-danger hover:text-danger/80"
                  title="Delete"
                  @click="openDeleteModal(item)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Empty State -->
      <div
        v-if="filteredItems.length === 0"
        class="p-10 text-center"
      >
        <Lucide icon="Package" class="w-12 h-12 mx-auto text-slate-300" />
        <div class="mt-4 text-slate-500">No stock items found</div>
        <Button variant="primary" class="mt-4" @click="goToStockEntry">
          <Lucide icon="PackagePlus" class="w-4 h-4 mr-2" />
          Add First Stock
        </Button>
      </div>
    </div>

    <!-- Adjust Stock Modal -->
    <Dialog
      :open="showAdjustModal"
      @close="showAdjustModal = false"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Adjust Stock</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showAdjustModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>

          <div class="mb-4 p-3 bg-slate-100 dark:bg-darkmode-400 rounded-lg">
            <div class="font-medium">{{ selectedItem?.item_name }}</div>
            <div class="text-sm text-slate-500">
              Current: {{ selectedItem?.quantity }} {{ selectedItem?.unit }}
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <FormLabel>Type</FormLabel>
              <div class="flex gap-4">
                <label class="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    v-model="adjustType"
                    value="in"
                    class="mr-2"
                  />
                  <span class="text-green-600">Stock In (+)</span>
                </label>
                <label class="flex items-center cursor-pointer">
                  <input
                    type="radio"
                    v-model="adjustType"
                    value="out"
                    class="mr-2"
                  />
                  <span class="text-red-600">Stock Out (-)</span>
                </label>
              </div>
            </div>
            <div>
              <FormLabel>Quantity</FormLabel>
              <FormInput
                v-model.number="adjustQty"
                type="number"
                min="1"
                placeholder="Enter quantity"
              />
            </div>
            <div>
              <FormLabel>Notes</FormLabel>
              <FormInput
                v-model="adjustNotes"
                placeholder="Reason for adjustment..."
              />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showAdjustModal = false">
            Cancel
          </Button>
          <Button variant="primary" @click="handleAdjustStock" :disabled="stockStore.loading">
            Adjust Stock
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Confirmation Modal -->
    <Dialog
      :open="showDeleteModal"
      @close="showDeleteModal = false"
    >
      <Dialog.Panel>
        <div class="p-5 text-center">
          <Lucide icon="XCircle" class="w-16 h-16 mx-auto mt-3 text-danger" />
          <div class="mt-5 text-3xl">Delete Stock Item?</div>
          <div class="mt-2 text-slate-500">
            Are you sure you want to delete "{{ selectedItem?.item_name }}"?<br />
            This action cannot be undone.
          </div>
        </div>
        <div class="px-5 pb-8 text-center">
          <Button variant="outline-secondary" class="mr-2 w-24" @click="showDeleteModal = false">
            Cancel
          </Button>
          <Button variant="danger" class="w-24" @click="handleDeleteItem" :disabled="stockStore.loading">
            Delete
          </Button>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Stock Label Modal -->
    <Dialog
      :open="showLabelModal"
      @close="showLabelModal = false"
      size="lg"
    >
      <Dialog.Panel>
        <Dialog.Title class="justify-between">
          <h2 class="mr-auto text-base font-medium">Stock Label</h2>
          <a href="#" class="text-slate-400 hover:text-slate-500" @click.prevent="showLabelModal = false">
            <Lucide icon="X" class="w-5 h-5" />
          </a>
        </Dialog.Title>
        <Dialog.Description class="p-5">
          <!-- Label Preview -->
          <div class="flex justify-center">
            <div
              id="printable-label"
              class="bg-white p-5 border-2 border-dashed border-slate-300"
              style="width: 400px; min-height: 220px;"
            >
              <!-- Header with QR -->
              <div class="flex items-start gap-4">
                <!-- QR Code -->
                <div class="flex-shrink-0">
                  <img
                    v-if="qrCodeDataUrl"
                    :src="qrCodeDataUrl"
                    alt="QR Code"
                    class="w-28 h-28"
                  />
                  <div
                    v-else
                    class="w-28 h-28 bg-slate-100 flex items-center justify-center"
                  >
                    <Lucide icon="Loader2" class="w-8 h-8 text-slate-400 animate-spin" />
                  </div>
                </div>

                <!-- Stock Info -->
                <div class="flex-1">
                  <div class="text-xs text-slate-500 uppercase tracking-wider">CetakNow Stock</div>
                  <div class="text-xl font-bold font-mono mt-1">
                    {{ selectedItem?.stock_code }}
                  </div>
                  <div class="text-lg font-medium text-slate-700 mt-1">
                    {{ selectedItem?.item_name }}
                  </div>
                </div>
              </div>

              <!-- Divider -->
              <div class="border-t-2 border-dashed border-slate-300 my-4"></div>

              <!-- Stock Details -->
              <div class="grid grid-cols-2 gap-2 text-sm">
                <div class="flex">
                  <span class="w-20 text-slate-500 flex-shrink-0">Category:</span>
                  <span class="font-medium">{{ getCategoryLabel(selectedItem?.category || 'other') }}</span>
                </div>
                <div class="flex">
                  <span class="w-20 text-slate-500 flex-shrink-0">Supplier:</span>
                  <span>{{ getSupplierName(selectedItem?.supplier_id || null) }}</span>
                </div>
                <div class="flex">
                  <span class="w-20 text-slate-500 flex-shrink-0">Location:</span>
                  <span class="font-mono font-medium">{{ selectedItem?.rack_location || "-" }}</span>
                </div>
                <div class="flex">
                  <span class="w-20 text-slate-500 flex-shrink-0">Quantity:</span>
                  <span class="font-medium">{{ selectedItem?.quantity }} {{ selectedItem?.unit }}</span>
                </div>
              </div>

              <!-- Footer -->
              <div class="mt-4 pt-3 border-t border-slate-200">
                <div class="flex justify-between text-xs text-slate-400">
                  <span>Batch: {{ selectedItem?.batch_number || "-" }}</span>
                  <span v-if="selectedItem?.expiry_date">Exp: {{ formatDate(selectedItem?.expiry_date) }}</span>
                </div>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" class="mr-2" @click="showLabelModal = false">
            Close
          </Button>
          <Button variant="primary" @click="printLabel">
            <Lucide icon="Printer" class="w-4 h-4 mr-2" />
            Print Label
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
