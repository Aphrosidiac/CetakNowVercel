<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useProductsStore } from "@/stores/products";
import { useCustomersStore } from "@/stores/customers";
import { useCartStore } from "@/stores/cart";
import { useSalesStore, type PaymentInput, type PaymentMethod } from "@/stores/sales";
import { usePosSettingsStore } from "@/stores/posSettings";
import { useAuthStore } from "@/stores/auth";
import { useUsersStore } from "@/stores/users";
import { useProductCategoriesStore } from "@/stores/productCategories";
import { useOrderDesignsStore } from "@/stores/orderDesigns";
import { useDocumentsStore, type DocumentFormData, type DocumentItem } from "@/stores/documents";
import { useReceiptPdf } from "@/composables/useReceiptPdf";
import { useRouter } from "vue-router";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";
import DrawingCanvas from "@/components/DrawingCanvas.vue";

const productsStore = useProductsStore();
const customersStore = useCustomersStore();
const cartStore = useCartStore();
const salesStore = useSalesStore();
const posSettings = usePosSettingsStore();
const authStore = useAuthStore();
const usersStore = useUsersStore();
const categoriesStore = useProductCategoriesStore();
const orderDesignsStore = useOrderDesignsStore();
const documentsStore = useDocumentsStore();
const router = useRouter();
const { openReceiptWindow } = useReceiptPdf();

const loading = ref(true);
const searchQuery = ref("");
const selectedCategory = ref("");
const customerSearch = ref("");
const showPaymentModal = ref(false);
const showCustomerModal = ref(false);
const showDiscountModal = ref(false);
const showReceiptModal = ref(false);
const showStaffModal = ref(false);
const showAddCustomerModal = ref(false);
const showDrawingModal = ref(false);
const showInvoiceModal = ref(false);
const lastTransaction = ref<typeof salesStore.currentTransaction>(null);
const lastInvoice = ref<{ id: string; document_number: string } | null>(null);

// Invoice form state
const invoiceNotes = ref("");
const invoiceTerms = ref("Payment is due within 30 days of invoice date.");
const invoicePaymentTerm = ref("net_30");
const creatingInvoice = ref(false);

// Drawing/Design state - Order level (general)
const currentDesignJson = ref("");
const currentDesignThumbnail = ref("");
const designNotes = ref("");

// Product-specific design state
const editingItemId = ref<string | null>(null); // Which cart item we're adding design to
const editingDesignIndex = ref<number | null>(null); // Which design index we're editing (null = new)

// Canvas initial data - returns the correct design JSON based on what we're editing
const canvasInitialData = computed(() => {
  if (editingItemId.value) {
    // Product-specific design
    const item = cartStore.items.find(i => i.id === editingItemId.value);
    if (item && item.designs && editingDesignIndex.value !== null && item.designs[editingDesignIndex.value]) {
      // Editing existing product design
      return item.designs[editingDesignIndex.value].json;
    }
    // New product design - return empty
    return "";
  }
  // Order-level design
  return currentDesignJson.value;
});

// Discount form
const discountType = ref<"percentage" | "fixed">("percentage");
const discountValue = ref(0);

// New customer form - matches Customers page form
const newCustomerForm = ref({
  customer_code: "",
  company_name: "",
  contact_person: "",
  birthday: "",
  tax_id: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  is_active: true,
  notes: "",
});
const savingCustomer = ref(false);

// Active staff list (only active users)
const activeStaff = computed(() => 
  usersStore.users.filter(u => u.is_active)
);
const formError = ref("");
const formSuccess = ref("");

// Payment state
const paymentMethod = ref<PaymentMethod>("cash");
const amountTendered = ref(0);
const cardReference = ref("");
const ewalletReference = ref("");

// Filtered customers for search
const filteredCustomers = computed(() => {
  if (!customerSearch.value) {
    return customersStore.customers;
  }
  const query = customerSearch.value.toLowerCase();
  return customersStore.customers.filter(c =>
    c.company_name?.toLowerCase().includes(query) ||
    c.phone?.toLowerCase().includes(query) ||
    c.contact_person?.toLowerCase().includes(query)
  );
});

// Filtered products
const filteredProducts = computed(() => {
  let result = productsStore.products.filter(p => p.is_active);

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      p =>
        p.name.toLowerCase().includes(query) ||
        p.sku?.toLowerCase().includes(query)
    );
  }

  if (selectedCategory.value) {
    if (selectedCategory.value === 'uncategorized') {
      result = result.filter(p => !p.category_id);
    } else {
      result = result.filter(p => p.category_id === selectedCategory.value);
    }
  }

  return result;
});

// Categories with product counts for POS display
const categoriesWithCounts = computed(() => {
  const activeProducts = productsStore.products.filter(p => p.is_active);
  return categoriesStore.categories
    .filter(c => c.is_active)
    .map(cat => ({
      ...cat,
      productCount: activeProducts.filter(p => p.category_id === cat.id).length
    }))
    .filter(c => c.productCount > 0); // Only show categories with products
});

// Count of uncategorized products
const uncategorizedCount = computed(() => {
  return productsStore.products.filter(p => p.is_active && !p.category_id).length;
});

// Payment calculations
const changeAmount = computed(() => {
  if (paymentMethod.value !== "cash") return 0;
  return Math.max(0, amountTendered.value - cartStore.total);
});

const canPay = computed(() => {
  if (cartStore.isEmpty) return false;
  if (paymentMethod.value === "cash") {
    return amountTendered.value >= cartStore.total;
  }
  return true;
});

onMounted(async () => {
  try {
    await Promise.all([
      productsStore.fetchProducts(),
      customersStore.fetchCustomers(),
      posSettings.fetchSettings(),
      usersStore.fetchUsers(),
      categoriesStore.fetchCategories(),
    ]);
  } catch (err) {
    console.error("Error loading POS data:", err);
    formError.value = "Failed to load POS data. Please ensure the database tables are set up.";
  }
  loading.value = false;
});

const selectStaff = (staffId: string, staffName: string) => {
  cartStore.setCashier(staffId, staffName);
  showStaffModal.value = false;
};

const addToCart = (product: typeof productsStore.products[0]) => {
  cartStore.addItem({
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: product.unit_price,
  });
};

const openPaymentModal = () => {
  if (cartStore.isEmpty) {
    formError.value = "Cart is empty";
    setTimeout(() => formError.value = "", 3000);
    return;
  }
  amountTendered.value = cartStore.total;
  paymentMethod.value = "cash";
  cardReference.value = "";
  ewalletReference.value = "";
  showPaymentModal.value = true;
};

const processPayment = async () => {
  if (!canPay.value) return;

  const payments: PaymentInput[] = [{
    amount: paymentMethod.value === "cash" ? amountTendered.value : cartStore.total,
    payment_method: paymentMethod.value,
    reference_number: paymentMethod.value === "card" ? cardReference.value : 
                      paymentMethod.value === "ewallet" ? ewalletReference.value : undefined,
  }];

  // Use selected staff cashier, fallback to logged-in user
  const cashierId = cartStore.cashier_id || authStore.profile?.id || "";
  
  const { data, error, cartToTransactionItemMap, cartItemsWithDesigns } = await salesStore.createTransaction(
    payments,
    cashierId
  );

  if (error) {
    formError.value = error;
  } else {
    showPaymentModal.value = false;
    lastTransaction.value = data;
    
    // Save order-level design if exists
    if (currentDesignJson.value && data?.id) {
      await orderDesignsStore.createDesign({
        transaction_id: data.id,
        design_data: JSON.parse(currentDesignJson.value),
        thumbnail: currentDesignThumbnail.value,
        notes: designNotes.value || null,
      });
    }
    
    // Save product-specific designs
    if (cartItemsWithDesigns && cartToTransactionItemMap && data?.id) {
      for (const cartItem of cartItemsWithDesigns) {
        const transactionItemId = cartToTransactionItemMap[cartItem.id];
        if (transactionItemId && cartItem.designs) {
          for (const design of cartItem.designs) {
            await orderDesignsStore.createDesign({
              transaction_id: data.id,
              transaction_item_id: transactionItemId,
              design_data: JSON.parse(design.json),
              thumbnail: design.thumbnail,
              notes: design.notes || null,
            });
          }
        }
      }
    }
    
    // Clear design after successful transaction
    clearDesign();
    
    showReceiptModal.value = true;
  }
};

const printLastReceipt = () => {
  if (lastTransaction.value) {
    openReceiptWindow(lastTransaction.value);
  }
};

const closeReceiptModal = () => {
  showReceiptModal.value = false;
  lastTransaction.value = null;
};

// Invoice creation functions
const openInvoiceModal = () => {
  if (cartStore.isEmpty) {
    formError.value = "Cart is empty";
    setTimeout(() => formError.value = "", 3000);
    return;
  }
  // Reset invoice form
  invoiceNotes.value = "";
  invoiceTerms.value = "Payment is due within 30 days of invoice date.";
  invoicePaymentTerm.value = "net_30";
  showInvoiceModal.value = true;
};

const calculateDueDate = (paymentTerm: string): string => {
  const today = new Date();
  let days = 30;
  switch (paymentTerm) {
    case "net_7": days = 7; break;
    case "net_14": days = 14; break;
    case "net_30": days = 30; break;
    case "net_60": days = 60; break;
    case "net_90": days = 90; break;
    case "due_on_receipt": days = 0; break;
  }
  today.setDate(today.getDate() + days);
  return today.toISOString().split("T")[0];
};

const createInvoice = async () => {
  if (cartStore.isEmpty) return;
  
  creatingInvoice.value = true;
  formError.value = "";
  
  try {
    // Convert cart items to document items
    const items: DocumentItem[] = cartStore.items.map(item => ({
      product_id: item.product_id,
      description: item.product_name,
      quantity: item.quantity,
      unit: "pcs",
      unit_price: item.unit_price,
      discount_percent: item.discount_type === "percentage" ? item.discount_value : 0,
      tax_rate: 0, // Could be enhanced to use product tax rate
    }));

    const formData: DocumentFormData = {
      document_type: "invoice",
      customer_id: cartStore.customer_id || undefined,
      issue_date: new Date().toISOString().split("T")[0],
      due_date: calculateDueDate(invoicePaymentTerm.value),
      status: "outstanding",
      discount_amount: cartStore.discountAmount,
      notes: invoiceNotes.value || undefined,
      terms: invoiceTerms.value || undefined,
      salesperson_id: authStore.profile?.id,
      items,
    };

    const { data, error } = await documentsStore.createDocument(formData);
    
    if (error) {
      formError.value = error;
    } else if (data) {
      lastInvoice.value = { id: data.id, document_number: data.document_number };
      showInvoiceModal.value = false;
      
      // Clear cart and designs
      cartStore.clearCart();
      clearDesign();
      
      // Show success and offer to view invoice
      formSuccess.value = `Invoice ${data.document_number} created successfully!`;
      setTimeout(() => formSuccess.value = "", 5000);
    }
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "Failed to create invoice";
  } finally {
    creatingInvoice.value = false;
  }
};

const viewLastInvoice = () => {
  if (lastInvoice.value) {
    router.push({ name: "invoice-view", params: { id: lastInvoice.value.document_number } });
  }
};

const selectCustomer = (customerId: string, customerName: string) => {
  cartStore.setCustomer(customerId, customerName);
  showCustomerModal.value = false;
  customerSearch.value = "";
};

const clearCustomer = () => {
  cartStore.setCustomer(null, null);
};

const openAddCustomerModal = () => {
  newCustomerForm.value = {
    customer_code: "",
    company_name: "",
    contact_person: "",
    birthday: "",
    tax_id: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    is_active: true,
    notes: "",
  };
  showCustomerModal.value = false;
  showAddCustomerModal.value = true;
};

const saveNewCustomer = async () => {
  if (!newCustomerForm.value.company_name) {
    formError.value = "Company/Customer name is required";
    return;
  }
  
  savingCustomer.value = true;
  const { data, error } = await customersStore.createCustomer(newCustomerForm.value);
  savingCustomer.value = false;
  
  if (error) {
    formError.value = error;
  } else if (data) {
    // Select the newly created customer
    cartStore.setCustomer(data.id, data.company_name);
    showAddCustomerModal.value = false;
    formSuccess.value = "Customer created and selected";
    setTimeout(() => formSuccess.value = "", 3000);
  }
};

const openDiscountModal = () => {
  // Load current discount values
  discountType.value = cartStore.discount.type;
  discountValue.value = cartStore.discount.value;
  showDiscountModal.value = true;
};

const applyDiscount = () => {
  cartStore.setCartDiscount(discountType.value, discountValue.value);
  showDiscountModal.value = false;
};

const clearDiscount = () => {
  discountType.value = "percentage";
  discountValue.value = 0;
  cartStore.setCartDiscount("fixed", 0);
  showDiscountModal.value = false;
};

// Drawing functions - Order level (general page)
const openDrawingModal = () => {
  editingItemId.value = null;
  editingDesignIndex.value = null;
  showDrawingModal.value = true;
};

const handleDesignSave = (data: { json: string; thumbnail: string }) => {
  if (editingItemId.value) {
    // Product-specific design
    if (editingDesignIndex.value !== null) {
      // Update existing design
      cartStore.updateItemDesign(editingItemId.value, editingDesignIndex.value, {
        json: data.json,
        thumbnail: data.thumbnail,
      });
      formSuccess.value = "Page updated";
    } else {
      // Add new design to item
      cartStore.addItemDesign(editingItemId.value, {
        json: data.json,
        thumbnail: data.thumbnail,
      });
      formSuccess.value = "Page added to product";
    }
  } else {
    // Order-level design
    currentDesignJson.value = data.json;
    currentDesignThumbnail.value = data.thumbnail;
    formSuccess.value = "Page saved to order";
  }
  showDrawingModal.value = false;
  editingItemId.value = null;
  editingDesignIndex.value = null;
  setTimeout(() => (formSuccess.value = ""), 3000);
};

const clearDesign = () => {
  currentDesignJson.value = "";
  currentDesignThumbnail.value = "";
  designNotes.value = "";
};

// Product-specific design functions
const openItemDesignModal = (itemId: string, designIndex: number | null = null) => {
  editingItemId.value = itemId;
  editingDesignIndex.value = designIndex;
  showDrawingModal.value = true;
};

const removeItemDesign = (itemId: string, designIndex: number) => {
  cartStore.removeItemDesign(itemId, designIndex);
  formSuccess.value = "Page removed";
  setTimeout(() => (formSuccess.value = ""), 3000);
};

const quickAmounts = [10, 20, 50, 100, 200];
</script>

<template>
  <div class="h-[calc(100vh-120px)] flex flex-col">
    <!-- Header -->
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-lg font-medium">POS Terminal</h2>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Main Content -->
    <div class="flex-1 flex gap-4 min-h-0">
      <!-- Products Section -->
      <div class="flex-1 flex flex-col min-w-0">
        <!-- Search -->
        <div class="flex gap-2 mb-4">
          <div class="relative flex-1">
            <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <FormInput
              v-model="searchQuery"
              class="pl-9"
              placeholder="Search item..."
            />
          </div>
        </div>

        <!-- Category Cards -->
        <div class="mb-4">
          <div class="flex flex-wrap gap-3">
            <!-- All Items Card -->
            <button
              class="min-w-[140px] p-3 rounded-lg border-2 transition-all text-left"
              :class="selectedCategory === '' 
                ? 'border-primary bg-primary/5' 
                : 'border-slate-200 bg-white hover:border-slate-300'"
              @click="selectedCategory = ''"
            >
              <div class="font-medium text-slate-700">All Items</div>
              <div class="text-sm text-slate-500">{{ productsStore.products.filter(p => p.is_active).length }} Items</div>
            </button>
            
            <!-- Category Cards -->
            <button
              v-for="cat in categoriesWithCounts"
              :key="cat.id"
              class="min-w-[140px] p-3 rounded-lg border-2 transition-all text-left"
              :class="selectedCategory === cat.id 
                ? 'border-primary bg-primary/5' 
                : 'border-slate-200 bg-white hover:border-slate-300'"
              @click="selectedCategory = cat.id"
            >
              <div class="font-medium" :style="{ color: cat.color }">{{ cat.name }}</div>
              <div class="text-sm text-slate-500">{{ cat.productCount }} Items</div>
            </button>

            <!-- Uncategorized Card (if any) -->
            <button
              v-if="uncategorizedCount > 0"
              class="min-w-[140px] p-3 rounded-lg border-2 transition-all text-left"
              :class="selectedCategory === 'uncategorized' 
                ? 'border-primary bg-primary/5' 
                : 'border-slate-200 bg-white hover:border-slate-300'"
              @click="selectedCategory = 'uncategorized'"
            >
              <div class="font-medium text-slate-500">Other</div>
              <div class="text-sm text-slate-500">{{ uncategorizedCount }} Items</div>
            </button>
          </div>
        </div>

        <!-- Products Grid -->
        <div class="flex-1 overflow-auto">
          <div v-if="loading" class="flex items-center justify-center h-full">
            <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
          </div>
          <div v-else-if="filteredProducts.length === 0" class="flex flex-col items-center justify-center h-full text-slate-500">
            <Lucide icon="Package" class="w-12 h-12 mb-2" />
            <p>No products found</p>
          </div>
          <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <button
              v-for="product in filteredProducts"
              :key="product.id"
              class="bg-white border border-slate-200 rounded-xl overflow-hidden text-left hover:border-primary hover:shadow-lg transition-all group"
              @click="addToCart(product)"
            >
              <!-- Product Image -->
              <div class="aspect-square bg-white flex items-center justify-center overflow-hidden">
                <img 
                  v-if="product.image_url" 
                  :src="product.image_url" 
                  :alt="product.name"
                  class="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                />
                <Lucide v-else icon="Package" class="w-12 h-12 text-slate-300 group-hover:text-primary/50 transition-colors" />
              </div>
              <!-- Product Info -->
              <div class="p-3">
                <div class="font-medium text-sm truncate">{{ product.name }}</div>
                <div class="flex items-center justify-between mt-1">
                  <span class="text-primary font-bold">{{ posSettings.formatCurrency(product.unit_price) }}</span>
                  <span 
                    v-if="product.category" 
                    class="text-xs px-1.5 py-0.5 rounded"
                    :style="{ backgroundColor: product.category.color + '20', color: product.category.color }"
                  >
                    {{ product.category.name }}
                  </span>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- Cart Section -->
      <div class="w-96 flex flex-col bg-white border border-slate-200 rounded-lg">
        <!-- Cart Header -->
        <div class="px-3 py-2 border-b border-slate-200">
          <div class="flex items-center justify-between mb-2">
            <h3 class="font-medium text-sm">Cart</h3>
            <span class="text-xs text-slate-500">{{ cartStore.itemCount }} items</span>
          </div>
          <!-- Staff & Customer in one row -->
          <div class="flex gap-2">
            <button
              class="flex-1 flex items-center gap-1.5 px-2 py-1.5 bg-primary/5 border border-primary/20 hover:bg-primary/10 rounded text-xs transition-colors"
              @click="showStaffModal = true"
            >
              <Lucide icon="User" class="w-3 h-3 text-primary" />
              <span class="flex-1 text-left font-medium text-slate-700 truncate">
                {{ cartStore.cashier_name || 'Staff' }}
              </span>
            </button>
            <div class="flex-1 flex items-center gap-1">
              <button
                class="flex-1 flex items-center gap-1.5 px-2 py-1.5 bg-slate-50 rounded text-xs hover:bg-slate-100 border border-slate-200"
                @click="showCustomerModal = true"
              >
                <Lucide icon="UserCircle" class="w-3 h-3 text-slate-400" />
                <span class="flex-1 text-left truncate" :class="cartStore.customer_name ? 'text-slate-700' : 'text-slate-400'">
                  {{ cartStore.customer_name || 'Customer' }}
                </span>
              </button>
              <button
                v-if="cartStore.customer_id"
                class="p-1 text-slate-400 hover:text-danger"
                @click="clearCustomer"
              >
                <Lucide icon="X" class="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <!-- Cart Items -->
        <div class="flex-1 overflow-auto p-4">
          <div v-if="cartStore.isEmpty" class="flex flex-col items-center justify-center h-full text-slate-400">
            <Lucide icon="ShoppingCart" class="w-12 h-12 mb-2" />
            <p>Cart is empty</p>
          </div>
          <div v-else class="space-y-2">
            <div
              v-for="item in cartStore.items"
              :key="item.id"
              class="py-2 border-b border-slate-100 last:border-0"
            >
              <!-- Main item row -->
              <div class="flex items-center gap-2">
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-medium text-sm truncate">{{ item.product_name }}</span>
                    <!-- Add page icon button -->
                    <button
                      class="w-5 h-5 flex items-center justify-center rounded text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors"
                      @click="openItemDesignModal(item.id)"
                      title="Add design page"
                    >
                      <Lucide icon="FileImage" class="w-3.5 h-3.5" />
                    </button>
                    <!-- Page count badge -->
                    <span 
                      v-if="item.designs && item.designs.length > 0" 
                      class="px-1.5 py-0.5 text-[10px] font-medium bg-primary/10 text-primary rounded"
                    >
                      {{ item.designs.length }} {{ item.designs.length === 1 ? 'page' : 'pages' }}
                    </span>
                  </div>
                  <div class="text-xs text-slate-400">{{ posSettings.formatCurrency(item.unit_price) }} each</div>
                </div>
                <div class="flex items-center gap-1">
                  <button
                    class="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-600"
                    @click="cartStore.updateItemQuantity(item.id, item.quantity - 1)"
                  >
                    <Lucide icon="Minus" class="w-3 h-3" />
                  </button>
                  <span class="w-6 text-center text-sm font-medium">{{ item.quantity }}</span>
                  <button
                    class="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-600"
                    @click="cartStore.updateItemQuantity(item.id, item.quantity + 1)"
                  >
                    <Lucide icon="Plus" class="w-3 h-3" />
                  </button>
                </div>
                <div class="text-right w-20">
                  <div class="font-medium text-sm">{{ posSettings.formatCurrency(item.line_total) }}</div>
                  <button
                    class="text-[10px] text-danger/70 hover:text-danger"
                    @click="cartStore.removeItem(item.id)"
                  >
                    Remove
                  </button>
                </div>
              </div>
              <!-- Product designs - compact horizontal thumbnails -->
              <div v-if="item.designs && item.designs.length > 0" class="mt-1.5 flex items-center gap-1 flex-wrap">
                <div
                  v-for="(design, idx) in item.designs"
                  :key="idx"
                  class="group relative"
                >
                  <img 
                    :src="design.thumbnail" 
                    alt="Page preview" 
                    class="w-10 h-10 object-contain bg-slate-50 rounded border border-slate-200 cursor-pointer hover:border-primary transition-colors"
                    @click="openItemDesignModal(item.id, idx)"
                  />
                  <button
                    class="absolute -top-1 -right-1 w-4 h-4 bg-danger text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    @click.stop="removeItemDesign(item.id, idx)"
                  >
                    <Lucide icon="X" class="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Cart Summary -->
        <div class="p-4 border-t border-slate-200 bg-slate-50">
          <div class="space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="text-slate-600">Subtotal</span>
              <span>{{ posSettings.formatCurrency(cartStore.subtotal) }}</span>
            </div>
            <div v-if="cartStore.discountAmount > 0" class="flex justify-between text-danger">
              <span>Discount</span>
              <span>-{{ posSettings.formatCurrency(cartStore.discountAmount) }}</span>
            </div>
            <div v-if="posSettings.taxEnabled" class="flex justify-between">
              <span class="text-slate-600">{{ posSettings.taxName }} ({{ posSettings.taxRate }}%)</span>
              <span>{{ posSettings.formatCurrency(cartStore.taxAmount) }}</span>
            </div>
            <div class="flex justify-between text-lg font-bold pt-2 border-t border-slate-200">
              <span>Total</span>
              <span class="text-primary">{{ posSettings.formatCurrency(cartStore.total) }}</span>
            </div>
          </div>
        </div>

        <!-- Order-level Page Preview (if exists) -->
        <div v-if="currentDesignThumbnail" class="px-4 py-2 border-t border-slate-200 bg-slate-50">
          <div class="flex items-center gap-2">
            <div class="group relative">
              <img 
                :src="currentDesignThumbnail" 
                alt="Order design" 
                class="w-12 h-12 object-contain bg-white rounded border border-slate-200 cursor-pointer hover:border-primary"
                @click="openDrawingModal"
              />
              <button
                class="absolute -top-1 -right-1 w-4 h-4 bg-danger text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                @click.stop="clearDesign"
              >
                <Lucide icon="X" class="w-2.5 h-2.5" />
              </button>
            </div>
            <div class="flex-1 min-w-0">
              <span class="text-xs font-medium text-slate-600">Order Page</span>
            </div>
          </div>
        </div>

        <!-- Cart Actions -->
        <div class="p-4 border-t border-slate-200 space-y-2">
          <div class="flex gap-2">
            <Button
              variant="outline-secondary"
              class="flex-1"
              @click="openDrawingModal"
            >
              <Lucide icon="Palette" class="w-4 h-4 mr-1" />
              {{ currentDesignThumbnail ? 'Edit Page' : 'Add Page' }}
            </Button>
            <Button
              variant="outline-secondary"
              class="flex-1"
              :disabled="cartStore.isEmpty"
              @click="openDiscountModal"
            >
              <Lucide icon="Percent" class="w-4 h-4 mr-1" />
              Discount
            </Button>
          </div>
          <div class="flex gap-2">
            <Button
              variant="outline-danger"
              class="flex-1"
              :disabled="cartStore.isEmpty"
              @click="cartStore.clearCart(); clearDesign()"
            >
              <Lucide icon="Trash2" class="w-4 h-4 mr-1" />
              Clear
            </Button>
          </div>
          <Button
            variant="primary"
            class="w-full"
            size="lg"
            :disabled="cartStore.isEmpty"
            @click="openInvoiceModal"
          >
            <Lucide icon="FileText" class="w-5 h-5 mr-2" />
            Create Invoice {{ posSettings.formatCurrency(cartStore.total) }}
          </Button>
        </div>
      </div>
    </div>

    <!-- Payment Modal -->
    <Dialog :open="showPaymentModal" @close="showPaymentModal = false">
      <Dialog.Panel class="w-full max-w-lg">
        <Dialog.Title class="text-lg font-medium">Payment</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="text-center mb-6">
            <div class="text-3xl font-bold text-primary">
              {{ posSettings.formatCurrency(cartStore.total) }}
            </div>
            <div class="text-sm text-slate-500">Total Amount</div>
          </div>

          <!-- Payment Method -->
          <div class="mb-4">
            <FormLabel>Payment Method</FormLabel>
            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="method in ['cash', 'card', 'ewallet', 'bank_transfer']"
                :key="method"
                :class="[
                  'p-3 rounded-lg border text-center text-sm font-medium transition-all',
                  paymentMethod === method
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-slate-200 hover:border-slate-300'
                ]"
                @click="paymentMethod = method as PaymentMethod"
              >
                <Lucide
                  :icon="method === 'cash' ? 'Banknote' : method === 'card' ? 'CreditCard' : method === 'ewallet' ? 'Smartphone' : 'Building'"
                  class="w-5 h-5 mx-auto mb-1"
                />
                {{ method === 'bank_transfer' ? 'Bank' : method.charAt(0).toUpperCase() + method.slice(1) }}
              </button>
            </div>
          </div>

          <!-- Cash Payment -->
          <div v-if="paymentMethod === 'cash'" class="space-y-4">
            <div>
              <FormLabel>Amount Tendered</FormLabel>
              <FormInput
                v-model.number="amountTendered"
                type="number"
                step="0.01"
                min="0"
                class="text-lg font-medium"
              />
            </div>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="amount in quickAmounts"
                :key="amount"
                class="px-4 py-2 bg-slate-100 rounded-md text-sm font-medium hover:bg-slate-200"
                @click="amountTendered = amount"
              >
                {{ posSettings.formatCurrency(amount) }}
              </button>
              <button
                class="px-4 py-2 bg-primary/10 text-primary rounded-md text-sm font-medium hover:bg-primary/20"
                @click="amountTendered = cartStore.total"
              >
                Exact
              </button>
            </div>
            <div v-if="changeAmount > 0" class="p-4 bg-green-50 rounded-lg text-center">
              <div class="text-sm text-green-600">Change</div>
              <div class="text-2xl font-bold text-green-700">
                {{ posSettings.formatCurrency(changeAmount) }}
              </div>
            </div>
          </div>

          <!-- Card Payment -->
          <div v-else-if="paymentMethod === 'card'" class="space-y-4">
            <div>
              <FormLabel>Reference Number (Optional)</FormLabel>
              <FormInput v-model="cardReference" placeholder="Last 4 digits or approval code" />
            </div>
          </div>

          <!-- E-Wallet Payment -->
          <div v-else-if="paymentMethod === 'ewallet'" class="space-y-4">
            <div>
              <FormLabel>Reference Number (Optional)</FormLabel>
              <FormInput v-model="ewalletReference" placeholder="Transaction reference" />
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-3 mt-6">
          <Button variant="outline-secondary" @click="showPaymentModal = false">
            Cancel
          </Button>
          <Button
            variant="primary"
            :disabled="!canPay || salesStore.loading"
            @click="processPayment"
          >
            <Lucide v-if="salesStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Complete Payment
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Customer Selection Modal -->
    <Dialog :open="showCustomerModal" @close="showCustomerModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Select Customer</Dialog.Title>
        <Dialog.Description class="mt-4">
          <!-- Search Input -->
          <div class="mb-3">
            <div class="relative">
              <Lucide icon="Search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <FormInput
                v-model="customerSearch"
                class="pl-9"
                placeholder="Search by name or phone..."
              />
            </div>
          </div>

          <!-- Add New Customer Button -->
          <button
            class="w-full p-2.5 mb-3 text-left rounded-lg border-2 border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 flex items-center gap-3"
            @click="openAddCustomerModal"
          >
            <div class="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Lucide icon="UserPlus" class="w-4 h-4 text-primary" />
            </div>
            <div>
              <div class="font-medium text-sm text-primary">Add New Customer</div>
            </div>
          </button>
          
          <div class="space-y-2 max-h-64 overflow-auto">
            <div v-if="filteredCustomers.length === 0" class="text-center py-4 text-slate-500 text-sm">
              No customers found
            </div>
            <button
              v-for="customer in filteredCustomers"
              :key="customer.id"
              class="w-full p-3 text-left rounded-lg border border-slate-200 hover:border-primary hover:bg-primary/5"
              @click="selectCustomer(customer.id, customer.company_name)"
            >
              <div class="font-medium">{{ customer.company_name }}</div>
              <div class="text-sm text-slate-500">
                <span v-if="customer.phone">{{ customer.phone }}</span>
                <span v-if="customer.phone && customer.email"> · </span>
                <span v-if="customer.email">{{ customer.email }}</span>
                <span v-if="!customer.phone && !customer.email">-</span>
              </div>
            </button>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end mt-4">
          <Button variant="outline-secondary" @click="showCustomerModal = false">
            Cancel
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Add New Customer Modal -->
    <Dialog :open="showAddCustomerModal" @close="showAddCustomerModal = false">
      <Dialog.Panel class="w-full max-w-2xl">
        <Dialog.Title class="text-lg font-medium">Add Customer</Dialog.Title>
        <Dialog.Description class="mt-4 max-h-[70vh] overflow-y-auto">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <FormLabel>Customer Code</FormLabel>
              <FormInput v-model="newCustomerForm.customer_code" type="text" placeholder="e.g. CUST001" />
            </div>
            <div>
              <FormLabel>Company Name *</FormLabel>
              <FormInput v-model="newCustomerForm.company_name" type="text" placeholder="Company name" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 mt-3">
            <div>
              <FormLabel>Contact Person</FormLabel>
              <FormInput v-model="newCustomerForm.contact_person" type="text" placeholder="Contact person" />
            </div>
            <div>
              <FormLabel>Birthday</FormLabel>
              <FormInput v-model="newCustomerForm.birthday" type="date" />
            </div>
          </div>

          <div class="mt-3">
            <FormLabel>Tax ID / SST No.</FormLabel>
            <FormInput v-model="newCustomerForm.tax_id" type="text" placeholder="Tax ID" />
          </div>

          <div class="grid grid-cols-2 gap-4 mt-3">
            <div>
              <FormLabel>Email</FormLabel>
              <FormInput v-model="newCustomerForm.email" type="email" placeholder="Email address" />
            </div>
            <div>
              <FormLabel>Phone</FormLabel>
              <FormInput v-model="newCustomerForm.phone" type="tel" placeholder="Phone number" />
            </div>
          </div>

          <div class="mt-3">
            <FormLabel>Address</FormLabel>
            <FormTextarea v-model="newCustomerForm.address" placeholder="Street address" rows="2" />
          </div>

          <div class="grid grid-cols-3 gap-4 mt-3">
            <div>
              <FormLabel>City</FormLabel>
              <FormInput v-model="newCustomerForm.city" type="text" placeholder="City" />
            </div>
            <div>
              <FormLabel>State</FormLabel>
              <FormInput v-model="newCustomerForm.state" type="text" placeholder="State" />
            </div>
            <div>
              <FormLabel>Postal Code</FormLabel>
              <FormInput v-model="newCustomerForm.postal_code" type="text" placeholder="Postal code" />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 mt-3">
            <div>
              <FormLabel>Country</FormLabel>
              <FormInput v-model="newCustomerForm.country" type="text" placeholder="Country" />
            </div>
            <div>
              <FormLabel>Status</FormLabel>
              <div class="flex items-center gap-4 mt-2">
                <label class="flex items-center cursor-pointer">
                  <input type="radio" v-model="newCustomerForm.is_active" :value="true" class="w-4 h-4" />
                  <span class="ml-2 text-sm">Active</span>
                </label>
                <label class="flex items-center cursor-pointer">
                  <input type="radio" v-model="newCustomerForm.is_active" :value="false" class="w-4 h-4" />
                  <span class="ml-2 text-sm">Inactive</span>
                </label>
              </div>
            </div>
          </div>

          <div class="mt-3">
            <FormLabel>Notes</FormLabel>
            <FormTextarea v-model="newCustomerForm.notes" placeholder="Additional notes" rows="2" />
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-3 mt-5">
          <Button variant="outline-secondary" @click="showAddCustomerModal = false">
            Cancel
          </Button>
          <Button 
            variant="primary" 
            :disabled="savingCustomer || !newCustomerForm.company_name"
            @click="saveNewCustomer"
          >
            <Lucide v-if="savingCustomer" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Save
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Discount Modal -->
    <Dialog :open="showDiscountModal" @close="showDiscountModal = false">
      <Dialog.Panel class="w-full max-w-sm">
        <Dialog.Title class="text-lg font-medium">Apply Discount</Dialog.Title>
        <Dialog.Description class="mt-4">
          <div class="mb-4">
            <FormLabel>Discount Type</FormLabel>
            <div class="flex gap-2 mt-2">
              <button
                type="button"
                class="flex-1 py-2 px-3 rounded-lg border-2 text-sm font-medium transition-colors"
                :class="discountType === 'percentage' 
                  ? 'border-primary bg-primary/10 text-primary' 
                  : 'border-slate-200 hover:border-slate-300'"
                @click="discountType = 'percentage'"
              >
                <Lucide icon="Percent" class="w-4 h-4 inline mr-1" />
                Percentage
              </button>
              <button
                type="button"
                class="flex-1 py-2 px-3 rounded-lg border-2 text-sm font-medium transition-colors"
                :class="discountType === 'fixed' 
                  ? 'border-primary bg-primary/10 text-primary' 
                  : 'border-slate-200 hover:border-slate-300'"
                @click="discountType = 'fixed'"
              >
                <Lucide icon="DollarSign" class="w-4 h-4 inline mr-1" />
                Fixed Amount
              </button>
            </div>
          </div>
          <div>
            <FormLabel>{{ discountType === 'percentage' ? 'Discount (%)' : 'Discount Amount (RM)' }}</FormLabel>
            <FormInput 
              v-model.number="discountValue" 
              type="number" 
              :min="0"
              :max="discountType === 'percentage' ? 100 : cartStore.subtotal"
              step="0.01"
              :placeholder="discountType === 'percentage' ? 'e.g., 10' : 'e.g., 5.00'"
            />
          </div>
          <div v-if="discountValue > 0" class="mt-4 p-3 bg-slate-50 rounded-lg text-sm">
            <div class="flex justify-between">
              <span class="text-slate-600">Subtotal</span>
              <span>{{ posSettings.formatCurrency(cartStore.subtotal) }}</span>
            </div>
            <div class="flex justify-between text-danger mt-1">
              <span>Discount</span>
              <span>-{{ posSettings.formatCurrency(
                discountType === 'percentage' 
                  ? cartStore.subtotal * (discountValue / 100)
                  : Math.min(discountValue, cartStore.subtotal)
              ) }}</span>
            </div>
            <div class="flex justify-between font-bold mt-2 pt-2 border-t border-slate-200">
              <span>After Discount</span>
              <span>{{ posSettings.formatCurrency(
                cartStore.subtotal - (discountType === 'percentage' 
                  ? cartStore.subtotal * (discountValue / 100)
                  : Math.min(discountValue, cartStore.subtotal))
              ) }}</span>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-between mt-4">
          <Button 
            v-if="cartStore.discount.value > 0"
            variant="outline-danger" 
            @click="clearDiscount"
          >
            Remove Discount
          </Button>
          <div class="flex gap-2 ml-auto">
            <Button variant="outline-secondary" @click="showDiscountModal = false">
              Cancel
            </Button>
            <Button variant="primary" @click="applyDiscount">
              Apply
            </Button>
          </div>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Receipt Success Modal -->
    <Dialog :open="showReceiptModal" @close="closeReceiptModal">
      <Dialog.Panel class="w-full max-w-sm">
        <div class="text-center">
          <div class="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
            <Lucide icon="CheckCircle" class="w-10 h-10 text-green-600" />
          </div>
          <Dialog.Title class="text-lg font-medium mt-4">Payment Successful!</Dialog.Title>
          <Dialog.Description class="mt-2">
            <p class="text-slate-500 mb-2">Transaction completed</p>
            <p class="text-2xl font-bold text-primary">
              {{ lastTransaction ? posSettings.formatCurrency(lastTransaction.total_amount) : '' }}
            </p>
            <p class="text-sm text-slate-500 mt-1 font-mono">
              {{ lastTransaction?.transaction_number }}
            </p>
            <div v-if="lastTransaction?.change_amount && lastTransaction.change_amount > 0" class="mt-4 p-3 bg-green-50 rounded-lg">
              <div class="text-sm text-green-600">Change Due</div>
              <div class="text-xl font-bold text-green-700">
                {{ posSettings.formatCurrency(lastTransaction.change_amount) }}
              </div>
            </div>
          </Dialog.Description>
          <Dialog.Footer class="flex flex-col gap-2 mt-6">
            <Button variant="primary" class="w-full" @click="printLastReceipt">
              <Lucide icon="Printer" class="w-4 h-4 mr-2" />
              Print Receipt
            </Button>
            <Button variant="outline-secondary" class="w-full" @click="closeReceiptModal">
              New Sale
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Staff Selection Modal -->
    <Dialog :open="showStaffModal" @close="showStaffModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Select Staff</Dialog.Title>
        <Dialog.Description class="mt-4">
          <p class="text-sm text-slate-500 mb-3">
            Select the staff member handling this sale. This selection will persist until changed.
          </p>
          <div class="space-y-2 max-h-64 overflow-auto">
            <button
              v-for="staff in activeStaff"
              :key="staff.id"
              class="w-full p-3 text-left rounded-lg border transition-colors"
              :class="cartStore.cashier_id === staff.id 
                ? 'border-primary bg-primary/5' 
                : 'border-slate-200 hover:border-primary hover:bg-primary/5'"
              @click="selectStaff(staff.id, `${staff.first_name} ${staff.last_name}`)"
            >
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                  <span class="text-sm font-medium text-slate-600">
                    {{ staff.first_name?.charAt(0) }}{{ staff.last_name?.charAt(0) }}
                  </span>
                </div>
                <div>
                  <div class="font-medium">{{ staff.first_name }} {{ staff.last_name }}</div>
                  <div class="text-xs text-slate-500">{{ staff.email }}</div>
                </div>
                <Lucide 
                  v-if="cartStore.cashier_id === staff.id" 
                  icon="Check" 
                  class="w-5 h-5 text-primary ml-auto" 
                />
              </div>
            </button>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end mt-4">
          <Button variant="outline-secondary" @click="showStaffModal = false">
            Cancel
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Drawing Modal -->
    <Dialog :open="showDrawingModal" @close="() => {}" :static="true">
      <Dialog.Panel class="!w-[95vw] !max-w-none !h-[90vh] !p-0">
        <DrawingCanvas
          v-if="showDrawingModal"
          :key="`canvas-${editingItemId || 'order'}-${editingDesignIndex ?? 'new'}`"
          :model-value="canvasInitialData"
          @save="handleDesignSave"
          @close="showDrawingModal = false"
        />
      </Dialog.Panel>
    </Dialog>

    <!-- Create Invoice Modal -->
    <Dialog :open="showInvoiceModal" @close="showInvoiceModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <Dialog.Title class="text-lg font-medium">Create Invoice</Dialog.Title>
        <Dialog.Description class="mt-4">
          <!-- Summary -->
          <div class="bg-slate-50 rounded-lg p-4 mb-4">
            <div class="flex justify-between text-sm mb-1">
              <span class="text-slate-600">Items</span>
              <span>{{ cartStore.itemCount }}</span>
            </div>
            <div class="flex justify-between text-sm mb-1">
              <span class="text-slate-600">Customer</span>
              <span>{{ cartStore.customer_name || 'Walk-in' }}</span>
            </div>
            <div class="flex justify-between text-lg font-bold pt-2 border-t border-slate-200 mt-2">
              <span>Total</span>
              <span class="text-primary">{{ posSettings.formatCurrency(cartStore.total) }}</span>
            </div>
          </div>

          <!-- Payment Terms -->
          <div class="mb-4">
            <FormLabel>Payment Terms</FormLabel>
            <select
              v-model="invoicePaymentTerm"
              class="w-full px-3 py-2 border border-slate-200 rounded-md text-sm"
            >
              <option value="due_on_receipt">Due on Receipt</option>
              <option value="net_7">Net 7 (7 days)</option>
              <option value="net_14">Net 14 (14 days)</option>
              <option value="net_30">Net 30 (30 days)</option>
              <option value="net_60">Net 60 (60 days)</option>
              <option value="net_90">Net 90 (90 days)</option>
            </select>
          </div>

          <!-- Notes (collapsible) -->
          <details class="mb-4">
            <summary class="text-sm font-medium text-slate-700 cursor-pointer hover:text-primary">
              + Add Notes (optional)
            </summary>
            <div class="mt-2">
              <FormTextarea
                v-model="invoiceNotes"
                placeholder="Notes to customer..."
                rows="2"
              />
            </div>
          </details>

          <!-- Terms (collapsible) -->
          <details class="mb-4">
            <summary class="text-sm font-medium text-slate-700 cursor-pointer hover:text-primary">
              + Edit Terms & Conditions
            </summary>
            <div class="mt-2">
              <FormTextarea
                v-model="invoiceTerms"
                placeholder="Terms and conditions..."
                rows="2"
              />
            </div>
          </details>

          <Alert v-if="formError" variant="soft-danger" class="mb-4">
            {{ formError }}
          </Alert>
        </Dialog.Description>
        <Dialog.Footer class="flex gap-2 mt-4">
          <Button variant="outline-secondary" class="flex-1" @click="showInvoiceModal = false">
            Cancel
          </Button>
          <Button 
            variant="primary" 
            class="flex-1"
            :disabled="creatingInvoice"
            @click="createInvoice"
          >
            <Lucide v-if="creatingInvoice" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            <Lucide v-else icon="FileText" class="w-4 h-4 mr-2" />
            {{ creatingInvoice ? 'Creating...' : 'Create Invoice' }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Invoice Success Toast -->
    <div 
      v-if="lastInvoice" 
      class="fixed bottom-4 right-4 bg-white border border-slate-200 rounded-lg shadow-lg p-4 flex items-center gap-3 z-50"
    >
      <div class="w-10 h-10 rounded-full bg-success/10 flex items-center justify-center">
        <Lucide icon="CheckCircle" class="w-5 h-5 text-success" />
      </div>
      <div>
        <div class="font-medium">Invoice Created</div>
        <div class="text-sm text-slate-500">{{ lastInvoice.document_number }}</div>
      </div>
      <Button variant="primary" size="sm" @click="viewLastInvoice">
        View
      </Button>
      <button class="text-slate-400 hover:text-slate-600" @click="lastInvoice = null">
        <Lucide icon="X" class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
