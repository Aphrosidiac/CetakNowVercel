<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useStockItemsStore, type StockCategory } from "@/stores/stockItems";
import { useSuppliersStore } from "@/stores/suppliers";
import { useDropdownManager } from "@/composables/useDropdownManager";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const router = useRouter();
const stockStore = useStockItemsStore();
const suppliersStore = useSuppliersStore();

// Dropdown manager
const { openDropdown, closeDropdown, isDropdownOpen, closeAllDropdowns } = useDropdownManager();
const categoryDropdownId = "stockentry-category";
const supplierDropdownId = "stockentry-supplier";
const rackDropdownId = "stockentry-rack";
const unitDropdownId = "stockentry-unit";

const showCategoryDropdown = computed(() => isDropdownOpen(categoryDropdownId));
const showSupplierDropdown = computed(() => isDropdownOpen(supplierDropdownId));
const showRackDropdown = computed(() => isDropdownOpen(rackDropdownId));
const showUnitDropdown = computed(() => isDropdownOpen(unitDropdownId));

const toggleDropdown = (id: string, currentState: boolean) => {
  if (currentState) {
    closeDropdown(id);
  } else {
    openDropdown(id);
  }
};

const selectedCategoryLabel = computed(() => {
  const found = stockStore.categories.find(c => c.value === formData.value.category);
  return found?.label || "Paper";
});

const selectedSupplierLabel = computed(() => {
  if (!formData.value.supplier_id) return "Select Supplier";
  const found = suppliersStore.activeSuppliers.find(s => s.id === formData.value.supplier_id);
  return found?.supplier_name || "Select Supplier";
});

const selectedRackLabel = computed(() => {
  if (!formData.value.rack_location) return "Select Location";
  const found = stockStore.activeRackLocations.find(r => r.location_code === formData.value.rack_location);
  return found ? `${found.location_code} - ${found.location_name}` : "Select Location";
});

const selectedUnitLabel = computed(() => {
  return formData.value.unit || "pcs";
});

const handleClickOutside = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (!target.closest('[data-dropdown]')) {
    closeAllDropdowns();
  }
};

const loading = ref(false);
const formError = ref("");
const formSuccess = ref("");
const createdStockId = ref<string | null>(null);

const formData = ref({
  item_name: "",
  category: "paper" as StockCategory,
  supplier_id: "",
  rack_location: "",
  quantity: 0,
  unit: "pcs",
  min_stock_level: 0,
  unit_cost: 0,
  batch_number: "",
  expiry_date: "",
  notes: "",
  // Specifications
  spec_size: "",
  spec_weight: "",
  spec_color: "",
  spec_other: "",
});

const unitOptions = [
  "pcs",
  "ream",
  "box",
  "roll",
  "kg",
  "liter",
  "sheet",
  "pack",
  "set",
  "unit",
];

onMounted(async () => {
  await Promise.all([
    stockStore.fetchRackLocations(),
    suppliersStore.fetchSuppliers(),
  ]);
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

const handleSubmit = async () => {
  formError.value = "";
  formSuccess.value = "";

  if (!formData.value.item_name) {
    formError.value = "Item name is required";
    return;
  }

  if (formData.value.quantity <= 0) {
    formError.value = "Quantity must be greater than 0";
    return;
  }

  loading.value = true;

  // Build specifications object
  const specifications: Record<string, string> = {};
  if (formData.value.spec_size) specifications.size = formData.value.spec_size;
  if (formData.value.spec_weight) specifications.weight = formData.value.spec_weight;
  if (formData.value.spec_color) specifications.color = formData.value.spec_color;
  if (formData.value.spec_other) specifications.other = formData.value.spec_other;

  const { data, error } = await stockStore.createStockItem({
    item_name: formData.value.item_name,
    category: formData.value.category,
    supplier_id: formData.value.supplier_id || undefined,
    rack_location: formData.value.rack_location,
    quantity: formData.value.quantity,
    unit: formData.value.unit,
    min_stock_level: formData.value.min_stock_level,
    unit_cost: formData.value.unit_cost,
    batch_number: formData.value.batch_number,
    expiry_date: formData.value.expiry_date || undefined,
    notes: formData.value.notes,
    specifications: Object.keys(specifications).length > 0 ? specifications : undefined,
  });

  loading.value = false;

  if (error) {
    formError.value = error;
  } else if (data) {
    createdStockId.value = data.id;
    formSuccess.value = `Stock entry created successfully! Stock Code: ${data.stock_code}`;
  }
};

const goToLabel = () => {
  if (createdStockId.value) {
    router.push({ name: "stock_label", params: { id: createdStockId.value } });
  }
};

const resetForm = () => {
  formData.value = {
    item_name: "",
    category: "paper",
    supplier_id: "",
    rack_location: "",
    quantity: 0,
    unit: "pcs",
    min_stock_level: 0,
    unit_cost: 0,
    batch_number: "",
    expiry_date: "",
    notes: "",
    spec_size: "",
    spec_weight: "",
    spec_color: "",
    spec_other: "",
  };
  formError.value = "";
  formSuccess.value = "";
  createdStockId.value = null;
};

const goBack = () => {
  router.push({ name: "stock_management" });
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex items-center">
      <button class="mr-4" @click="goBack">
        <Lucide icon="ArrowLeft" class="w-5 h-5" />
      </button>
      <h2 class="text-lg font-medium">Stock Entry</h2>
    </div>

    <!-- Success Message with Label Button -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center">
          <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
          {{ formSuccess }}
        </div>
        <div class="flex gap-2">
          <Button variant="outline-success" size="sm" @click="goToLabel">
            <Lucide icon="QrCode" class="w-4 h-4 mr-1" />
            Print Label
          </Button>
          <Button variant="outline-secondary" size="sm" @click="resetForm">
            <Lucide icon="Plus" class="w-4 h-4 mr-1" />
            Add Another
          </Button>
        </div>
      </div>
    </Alert>

    <!-- Form -->
    <div class="intro-y box p-5 mt-5">
      <Alert v-if="formError" variant="soft-danger" class="mb-5">
        {{ formError }}
      </Alert>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <!-- Item Name -->
        <div class="md:col-span-2">
          <FormLabel>Item Name *</FormLabel>
          <FormInput
            v-model="formData.item_name"
            placeholder="e.g., Art Paper 128gsm A4"
          />
        </div>

        <!-- Category -->
        <div>
          <FormLabel>Category *</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(categoryDropdownId, showCategoryDropdown)"
            >
              <span class="truncate">{{ selectedCategoryLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showCategoryDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                v-for="cat in stockStore.categories" 
                :key="cat.value"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.category === cat.value }"
                @click="formData.category = cat.value as StockCategory; closeDropdown(categoryDropdownId)"
              >
                {{ cat.label }}
              </div>
            </div>
          </div>
        </div>

        <!-- Supplier -->
        <div>
          <FormLabel>Supplier</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(supplierDropdownId, showSupplierDropdown)"
            >
              <span class="truncate">{{ selectedSupplierLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showSupplierDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.supplier_id === '' }"
                @click="formData.supplier_id = ''; closeDropdown(supplierDropdownId)"
              >
                Select Supplier
              </div>
              <div 
                v-for="supplier in suppliersStore.activeSuppliers" 
                :key="supplier.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.supplier_id === supplier.id }"
                @click="formData.supplier_id = supplier.id; closeDropdown(supplierDropdownId)"
              >
                {{ supplier.supplier_name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Rack Location -->
        <div>
          <FormLabel>Rack Location *</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(rackDropdownId, showRackDropdown)"
            >
              <span class="truncate">{{ selectedRackLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showRackDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.rack_location === '' }"
                @click="formData.rack_location = ''; closeDropdown(rackDropdownId)"
              >
                Select Location
              </div>
              <div 
                v-for="rack in stockStore.activeRackLocations" 
                :key="rack.id"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.rack_location === rack.location_code }"
                @click="formData.rack_location = rack.location_code; closeDropdown(rackDropdownId)"
              >
                {{ rack.location_code }} - {{ rack.location_name }}
              </div>
            </div>
          </div>
        </div>

        <!-- Batch Number -->
        <div>
          <FormLabel>Batch Number</FormLabel>
          <FormInput
            v-model="formData.batch_number"
            placeholder="e.g., BATCH-2026-001"
          />
        </div>

        <!-- Quantity -->
        <div>
          <FormLabel>Quantity *</FormLabel>
          <FormInput
            v-model.number="formData.quantity"
            type="number"
            min="1"
            placeholder="Enter quantity"
          />
        </div>

        <!-- Unit -->
        <div>
          <FormLabel>Unit *</FormLabel>
          <div class="relative" data-dropdown>
            <button 
              type="button"
              class="w-full pl-3 pr-8 py-2 text-sm rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between"
              style="border: 1px solid #cbd5e1 !important;"
              @click.stop="toggleDropdown(unitDropdownId, showUnitDropdown)"
            >
              <span class="truncate">{{ selectedUnitLabel }}</span>
              <Lucide icon="ChevronDown" class="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </button>
            <div 
              v-if="showUnitDropdown" 
              class="absolute left-0 top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-[9999] max-h-64 overflow-y-auto"
            >
              <div 
                v-for="unit in unitOptions" 
                :key="unit"
                class="px-3 py-2 text-sm cursor-pointer hover:bg-slate-50"
                :class="{ 'bg-primary/10 text-primary': formData.unit === unit }"
                @click="formData.unit = unit; closeDropdown(unitDropdownId)"
              >
                {{ unit }}
              </div>
            </div>
          </div>
        </div>

        <!-- Min Stock Level -->
        <div>
          <FormLabel>Minimum Stock Level</FormLabel>
          <FormInput
            v-model.number="formData.min_stock_level"
            type="number"
            min="0"
            placeholder="Alert when below this"
          />
        </div>

        <!-- Unit Cost -->
        <div>
          <FormLabel>Unit Cost (RM)</FormLabel>
          <FormInput
            v-model.number="formData.unit_cost"
            type="number"
            min="0"
            step="0.01"
            placeholder="Cost per unit"
          />
        </div>

        <!-- Expiry Date -->
        <div>
          <FormLabel>Expiry Date</FormLabel>
          <FormInput v-model="formData.expiry_date" type="date" />
        </div>

        <!-- Specifications Section -->
        <div class="md:col-span-2">
          <h4 class="font-medium text-slate-600 mb-3 flex items-center">
            <Lucide icon="Settings" class="w-4 h-4 mr-2" />
            Specifications
          </h4>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <FormLabel>Size</FormLabel>
              <FormInput
                v-model="formData.spec_size"
                placeholder="e.g., A4, A3"
              />
            </div>
            <div>
              <FormLabel>Weight/GSM</FormLabel>
              <FormInput
                v-model="formData.spec_weight"
                placeholder="e.g., 128gsm"
              />
            </div>
            <div>
              <FormLabel>Color</FormLabel>
              <FormInput
                v-model="formData.spec_color"
                placeholder="e.g., White"
              />
            </div>
            <div>
              <FormLabel>Other</FormLabel>
              <FormInput
                v-model="formData.spec_other"
                placeholder="Other specs"
              />
            </div>
          </div>
        </div>

        <!-- Notes -->
        <div class="md:col-span-2">
          <FormLabel>Notes</FormLabel>
          <FormTextarea
            v-model="formData.notes"
            placeholder="Additional notes about this stock..."
            rows="2"
          />
        </div>
      </div>

      <!-- Actions -->
      <div class="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-200 dark:border-darkmode-400">
        <Button variant="outline-secondary" @click="goBack">
          Cancel
        </Button>
        <Button variant="primary" @click="handleSubmit" :disabled="loading || !!formSuccess">
          <Lucide v-if="loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          <Lucide v-else icon="PackagePlus" class="w-4 h-4 mr-2" />
          Add Stock Entry
        </Button>
      </div>
    </div>
  </div>
</template>
