<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useDocumentsStore, type DocumentType, type DocumentItem, type DocumentFormData, type DocumentStatus } from "@/stores/documents";
import { useCustomersStore, type Customer, type CustomerFormData } from "@/stores/customers";
import { useProductsStore, type Product } from "@/stores/products";
import { useAuthStore } from "@/stores/auth";
import { useDropdownManager } from "@/composables/useDropdownManager";
import { supabase } from "@/lib/supabase";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import CustomDropdown from "@/components/Base/CustomDropdown";

const route = useRoute();
const router = useRouter();
const documentsStore = useDocumentsStore();
const customersStore = useCustomersStore();
const productsStore = useProductsStore();
const authStore = useAuthStore();

// Sales staff state - no longer used for selection, kept for reference
const salesStaff = ref<Array<{ id: string; first_name: string; last_name: string }>>([]);
const selectedSalesperson = ref<string | undefined>(undefined);

const documentId = computed(() => route.params.id as string | undefined);
const documentType = computed<DocumentType>(() => route.meta.documentType as DocumentType);
const isEditing = computed(() => !!documentId.value);

const formError = ref("");
const formSuccess = ref("");
const customerSearch = ref("");
const showCustomerDropdown = ref(false);

// Customer modal state
const showCustomerModal = ref(false);
const editingCustomer = ref<Customer | null>(null);
const customerFormData = ref<CustomerFormData>({
  customer_code: "",
  company_name: "",
  contact_person: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country: "Malaysia",
  tax_id: "",
  notes: "",
  is_active: true,
});
const customerFormError = ref("");

// Form data
const formData = ref<DocumentFormData>({
  document_type: documentType.value,
  customer_id: undefined,
  reference_number: "",
  issue_date: new Date().toISOString().split("T")[0],
  due_date: "",
  delivery_date: "",
  status: "draft",
  discount_amount: 0,
  notes: "",
  terms: "",
  footer_note: "",
  items: [],
});

const selectedCustomer = ref<Customer | null>(null);

// Product search state for each item
const productSearches = ref<Record<number, string>>({});
const showProductDropdown = ref<Record<number, boolean>>({});

// Default item template
const createEmptyItem = (): DocumentItem => ({
  product_id: undefined,
  description: "",
  quantity: 1,
  unit: "pcs",
  unit_price: 0,
  discount_percent: 0,
  tax_rate: 0,
});

// Filter products for dropdown
const getFilteredProducts = (index: number) => {
  const query = productSearches.value[index]?.toLowerCase() || "";
  if (!query) return productsStore.products.filter(p => p.is_active).slice(0, 10);
  return productsStore.products
    .filter(p => p.is_active && (
      p.name.toLowerCase().includes(query) ||
      p.sku?.toLowerCase().includes(query)
    ))
    .slice(0, 10);
};

// Select product for item
const selectProduct = (index: number, product: Product) => {
  if (formData.value.items && formData.value.items[index]) {
    formData.value.items[index].product_id = product.id;
    formData.value.items[index].description = product.name + (product.description ? `\n${product.description}` : "");
    formData.value.items[index].unit = product.unit;
    formData.value.items[index].unit_price = product.unit_price;
    formData.value.items[index].tax_rate = product.tax_rate;
    productSearches.value[index] = product.name;
  }
  showProductDropdown.value[index] = false;
};

// Clear product selection
const clearProduct = (index: number) => {
  if (formData.value.items && formData.value.items[index]) {
    formData.value.items[index].product_id = undefined;
    productSearches.value[index] = "";
  }
};

// Status options based on document type
const statusOptions = computed(() => {
  if (documentType.value === "invoice") {
    // Invoice uses payment-based statuses
    return [
      { value: "outstanding", label: "Outstanding" },
      { value: "coming_due", label: "Coming Due" },
      { value: "overdue", label: "Overdue" },
      { value: "partial", label: "Partially Paid" },
      { value: "paid", label: "Paid" },
    ];
  } else if (documentType.value === "quotation") {
    return [
      { value: "draft", label: "Draft" },
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "sent", label: "Sent" },
      { value: "cancelled", label: "Cancelled" },
    ];
  } else if (documentType.value === "delivery_order") {
    return [
      { value: "draft", label: "Draft" },
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "completed", label: "Completed" },
      { value: "cancelled", label: "Cancelled" },
    ];
  }
  // Default for other document types
  return [
    { value: "draft", label: "Draft" },
    { value: "pending", label: "Pending" },
    { value: "approved", label: "Approved" },
    { value: "cancelled", label: "Cancelled" },
  ];
});

// Payment terms list and selected payment term
interface PaymentTerm {
  id: string;
  name: string;
  days: number;
  is_active: boolean;
}
const paymentTerms = ref<PaymentTerm[]>([]);
const selectedPaymentTermDays = ref(30);
const defaultPaymentTermDays = ref(30);

// Calculate due date from issue date and payment term days
const calculateDueDate = (issueDate: string, days: number): string => {
  if (!issueDate) return "";
  const date = new Date(issueDate);
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
};

// Fetch payment terms list
const fetchPaymentTerms = async () => {
  try {
    const { data } = await supabase
      .from("payment_terms")
      .select("*")
      .eq("is_active", true)
      .order("days", { ascending: true });
    
    if (data) {
      paymentTerms.value = data;
    }
  } catch (err) {
    console.error("Failed to fetch payment terms:", err);
  }
};

// Fetch sales staff from Sales department
const fetchSalesStaff = async () => {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, department:department_id(name)")
      .eq("department.name", "Sales")
      .order("first_name", { ascending: true });
    
    if (data) {
      salesStaff.value = data.map((staff: any) => ({
        id: staff.id,
        first_name: staff.first_name,
        last_name: staff.last_name,
      }));
    }
  } catch (err) {
    console.error("Failed to fetch sales staff:", err);
  }
};

// Fetch document settings for default notes, terms, and payment term
const fetchDocumentDefaults = async () => {
  try {
    const { data } = await supabase
      .from("document_settings")
      .select("default_notes, default_terms, default_payment_term_days")
      .eq("document_type", documentType.value)
      .single();
    
    if (data) {
      // Store default payment term days
      defaultPaymentTermDays.value = data.default_payment_term_days || 30;
      selectedPaymentTermDays.value = defaultPaymentTermDays.value;
      
      // Apply defaults only if creating new document
      if (!isEditing.value) {
        if (data.default_notes) {
          formData.value.notes = data.default_notes;
        }
        if (data.default_terms) {
          formData.value.terms = data.default_terms;
        }
        // Calculate and set due date based on payment term
        if (formData.value.issue_date) {
          formData.value.due_date = calculateDueDate(formData.value.issue_date, selectedPaymentTermDays.value);
        }
      }
    }
  } catch (err) {
    console.error("Failed to fetch document defaults:", err);
  }
};

// Watch issue_date changes to recalculate due_date
watch(() => formData.value.issue_date, (newIssueDate) => {
  if (newIssueDate && selectedPaymentTermDays.value >= 0) {
    formData.value.due_date = calculateDueDate(newIssueDate, selectedPaymentTermDays.value);
  }
});

// Watch payment term selection changes to recalculate due_date
watch(selectedPaymentTermDays, (newDays) => {
  if (formData.value.issue_date && newDays >= 0) {
    formData.value.due_date = calculateDueDate(formData.value.issue_date, newDays);
  }
});

onMounted(async () => {
  await customersStore.fetchCustomers();
  await productsStore.fetchProducts();
  await documentsStore.fetchCompanySettings();
  await fetchPaymentTerms();
  
  // Fetch sales staff if this is an invoice
  if (documentType.value === "invoice") {
    await fetchSalesStaff();
  }

  // Set default status based on document type
  if (!isEditing.value) {
    if (documentType.value === "quotation") {
      formData.value.status = "draft";
    } else if (documentType.value === "invoice") {
      formData.value.status = "outstanding"; // Default status for new invoices
    } else {
      formData.value.status = "draft";
    }
    // Add one empty item
    formData.value.items = [createEmptyItem()];
    
    // Fetch and apply default notes and terms from document settings
    await fetchDocumentDefaults();
  }

  // Load existing document if editing
  if (isEditing.value && documentId.value) {
    const { data } = await documentsStore.getDocument(documentId.value);
    if (data) {
      formData.value = {
        document_type: data.document_type,
        customer_id: data.customer_id || undefined,
        reference_number: data.reference_number || "",
        issue_date: data.issue_date,
        due_date: data.due_date || "",
        delivery_date: data.delivery_date || "",
        status: data.status,
        discount_amount: data.discount_amount,
        notes: data.notes || "",
        terms: data.terms || "",
        footer_note: data.footer_note || "",
        salesperson_id: data.salesperson_id || undefined,
        items: data.items || [],
      };
      selectedCustomer.value = data.customer || null;
      customerSearch.value = data.customer?.company_name || "";
      selectedSalesperson.value = data.salesperson_id || undefined;
      
      // Populate product search fields with product names
      if (data.items) {
        data.items.forEach((item: any, index: number) => {
          if (item.product_id) {
            // Use product from relation if available, otherwise look up
            if (item.product?.name) {
              productSearches.value[index] = item.product.name;
            } else {
              const product = productsStore.products.find(p => p.id === item.product_id);
              if (product) {
                productSearches.value[index] = product.name;
              }
            }
          }
        });
      }
      
      console.log("Loaded items:", data.items);
      
      // Calculate payment term days from existing dates
      if (data.issue_date && data.due_date) {
        const issueDate = new Date(data.issue_date);
        const dueDate = new Date(data.due_date);
        const diffDays = Math.round((dueDate.getTime() - issueDate.getTime()) / (1000 * 60 * 60 * 24));
        selectedPaymentTermDays.value = diffDays >= 0 ? diffDays : 30;
      }
    }
  }
  
  // Add click outside handler to close dropdowns
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});

// Handle click outside to close dropdowns
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as HTMLElement;
  // Close customer dropdown if clicking outside
  if (!target.closest(".customer-dropdown-container")) {
    showCustomerDropdown.value = false;
  }
  // Close product dropdowns if clicking outside
  if (!target.closest(".product-dropdown-container")) {
    Object.keys(showProductDropdown.value).forEach((key) => {
      showProductDropdown.value[Number(key)] = false;
    });
  }
};

// Watch document type changes
watch(documentType, (newType) => {
  formData.value.document_type = newType;
});

// Filtered customers for dropdown
const filteredCustomers = computed(() => {
  if (!customerSearch.value) return customersStore.customers.slice(0, 10);
  const query = customerSearch.value.toLowerCase();
  return customersStore.customers
    .filter((c) => c.company_name.toLowerCase().includes(query) || c.contact_person?.toLowerCase().includes(query))
    .slice(0, 10);
});

// Calculate item total (for display in table row)
const getItemTotal = (item: DocumentItem) => {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.unit_price) || 0;
  const discount = Number(item.discount_percent) || 0;
  const tax = Number(item.tax_rate) || 0;
  const subtotal = qty * price * (1 - discount / 100);
  return subtotal * (1 + tax / 100);
};

// Calculate totals
const subtotal = computed(() => {
  return formData.value.items?.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const discount = Number(item.discount_percent) || 0;
    const itemSubtotal = qty * price * (1 - discount / 100);
    return sum + itemSubtotal;
  }, 0) || 0;
});

const taxAmount = computed(() => {
  return formData.value.items?.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const discount = Number(item.discount_percent) || 0;
    const tax = Number(item.tax_rate) || 0;
    const itemSubtotal = qty * price * (1 - discount / 100);
    return sum + (itemSubtotal * tax / 100);
  }, 0) || 0;
});

const totalAmount = computed(() => {
  return subtotal.value + taxAmount.value - (Number(formData.value.discount_amount) || 0);
});

// Customer selection
const selectCustomer = (customer: Customer) => {
  selectedCustomer.value = customer;
  formData.value.customer_id = customer.id;
  customerSearch.value = customer.company_name;
  showCustomerDropdown.value = false;
};

const clearCustomer = () => {
  selectedCustomer.value = null;
  formData.value.customer_id = undefined;
  customerSearch.value = "";
};

// Customer modal functions
const resetCustomerForm = () => {
  customerFormData.value = {
    customer_code: "",
    company_name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    postal_code: "",
    country: "Malaysia",
    tax_id: "",
    notes: "",
    is_active: true,
  };
  customerFormError.value = "";
};

const openAddCustomerModal = () => {
  editingCustomer.value = null;
  resetCustomerForm();
  showCustomerModal.value = true;
  showCustomerDropdown.value = false;
};

const openEditCustomerModal = () => {
  if (!selectedCustomer.value) return;
  editingCustomer.value = selectedCustomer.value;
  customerFormData.value = {
    customer_code: selectedCustomer.value.customer_code || "",
    company_name: selectedCustomer.value.company_name,
    contact_person: selectedCustomer.value.contact_person || "",
    email: selectedCustomer.value.email || "",
    phone: selectedCustomer.value.phone || "",
    address: selectedCustomer.value.address || "",
    city: selectedCustomer.value.city || "",
    state: selectedCustomer.value.state || "",
    postal_code: selectedCustomer.value.postal_code || "",
    country: selectedCustomer.value.country || "Malaysia",
    tax_id: selectedCustomer.value.tax_id || "",
    notes: selectedCustomer.value.notes || "",
    is_active: selectedCustomer.value.is_active,
  };
  customerFormError.value = "";
  showCustomerModal.value = true;
};

const handleSaveCustomer = async () => {
  customerFormError.value = "";
  
  if (!customerFormData.value.company_name) {
    customerFormError.value = "Company name is required";
    return;
  }

  if (editingCustomer.value) {
    // Update existing customer
    const { data, error } = await customersStore.updateCustomer(editingCustomer.value.id, customerFormData.value);
    if (error) {
      customerFormError.value = error;
    } else if (data) {
      // Update selected customer with new data
      selectedCustomer.value = data;
      customerSearch.value = data.company_name;
      showCustomerModal.value = false;
    }
  } else {
    // Create new customer
    const { data, error } = await customersStore.createCustomer(customerFormData.value);
    if (error) {
      customerFormError.value = error;
    } else if (data) {
      // Select the newly created customer
      selectCustomer(data);
      showCustomerModal.value = false;
    }
  }
};

// Item management
const addItem = () => {
  formData.value.items?.push(createEmptyItem());
};

// Auto-resize textarea
const resizeTextarea = (event: Event) => {
  const textarea = event.target as HTMLTextAreaElement;
  textarea.style.height = 'auto';
  textarea.style.height = textarea.scrollHeight + 'px';
};

const removeItem = (index: number) => {
  formData.value.items?.splice(index, 1);
};

const duplicateItem = (index: number) => {
  const item = formData.value.items?.[index];
  if (item) {
    formData.value.items?.splice(index + 1, 0, { ...item });
  }
};

// Form submission
const handleSubmit = async () => {
  formError.value = "";

  // Validate
  if (!formData.value.items?.length || formData.value.items.every((i) => !i.description)) {
    formError.value = "Please add at least one item";
    return;
  }

  // Filter out empty items
  formData.value.items = formData.value.items.filter((i) => i.description);
  
  // Set salesperson_id to logged-in user
  formData.value.salesperson_id = authStore.profile?.id;

  if (isEditing.value && documentId.value) {
    const { error } = await documentsStore.updateDocument(documentsStore.currentDocument?.id || documentId.value, formData.value);
    if (error) {
      formError.value = error;
    } else {
      // Use document_number for URL
      const docNumber = documentsStore.currentDocument?.document_number || documentId.value;
      router.push({ name: `${documentType.value}-view`, params: { id: docNumber } });
    }
  } else {
    const { data, error } = await documentsStore.createDocument(formData.value);
    if (error) {
      formError.value = error;
    } else if (data) {
      // Use document_number for URL
      router.push({ name: `${documentType.value}-view`, params: { id: data.document_number } });
    }
  }
};

const goBack = () => {
  if (isEditing.value && documentId.value) {
    // Use document_number for URL
    const docNumber = documentsStore.currentDocument?.document_number || documentId.value;
    router.push({ name: `${documentType.value}-view`, params: { id: docNumber } });
  } else {
    router.push({ name: `${documentType.value}s` });
  }
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};
</script>

<template>
  <div class="mt-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row items-center">
      <div class="flex items-center mr-auto">
        <button @click="goBack" class="mr-3 text-slate-500 hover:text-slate-700">
          <Lucide icon="ArrowLeft" class="w-5 h-5" />
        </button>
        <h2 class="text-lg font-medium">
          {{ isEditing ? 'Edit' : 'New' }} {{ documentsStore.getDocumentTypeLabel(documentType) }}
        </h2>
      </div>
    </div>

    <!-- Error Alert -->
    <Alert v-if="formError" variant="soft-danger" class="mt-5 flex items-center">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
    </Alert>

    <form @submit.prevent="handleSubmit" class="mt-5">
      <div class="grid grid-cols-12 gap-6">
        <!-- Left Column - Main Form -->
        <div class="col-span-12 lg:col-span-8">
          <!-- Customer Selection -->
          <div class="box p-5">
            <h3 class="text-base font-medium mb-4">Customer Information</h3>
            <div class="relative customer-dropdown-container">
              <FormLabel>Customer</FormLabel>
              <div class="relative">
                <FormInput
                  v-model="customerSearch"
                  type="text"
                  placeholder="Search customer..."
                  @focus="showCustomerDropdown = true"
                  @input="showCustomerDropdown = true"
                />
                <button
                  v-if="selectedCustomer"
                  type="button"
                  class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  @click="clearCustomer"
                >
                  <Lucide icon="X" class="w-4 h-4" />
                </button>
              </div>
              
              <!-- Customer Dropdown -->
              <div
                v-if="showCustomerDropdown"
                class="absolute z-10 w-full mt-1 bg-white dark:bg-darkmode-600 border border-slate-200 dark:border-darkmode-400 rounded-lg shadow-lg max-h-64 overflow-y-auto custom-scrollbar"
              >
                <!-- Add New Customer Button -->
                <button
                  type="button"
                  class="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-darkmode-400 border-b border-slate-200 dark:border-darkmode-400 flex items-center text-primary font-medium"
                  @click="openAddCustomerModal"
                >
                  <Lucide icon="Plus" class="w-4 h-4 mr-2" />
                  Add New Customer
                </button>
                <button
                  v-for="customer in filteredCustomers"
                  :key="customer.id"
                  type="button"
                  class="w-full px-4 py-2 text-left hover:bg-slate-100 dark:hover:bg-darkmode-400"
                  @click="selectCustomer(customer)"
                >
                  <div class="font-medium">{{ customer.company_name }}</div>
                  <div class="text-xs text-slate-500">{{ customer.contact_person }} • {{ customer.email }}</div>
                </button>
                <div v-if="filteredCustomers.length === 0" class="px-4 py-3 text-sm text-slate-500 text-center">
                  No customers found
                </div>
              </div>
            </div>

            <!-- Selected Customer Info -->
            <div v-if="selectedCustomer" class="mt-4 p-4 bg-slate-50 dark:bg-darkmode-400 rounded-lg">
              <div class="flex items-start justify-between">
                <div class="flex-1">
                  <div class="font-medium">{{ selectedCustomer.company_name }}</div>
                  <div class="text-sm text-slate-500">{{ selectedCustomer.contact_person }}</div>
                  <div class="text-sm text-slate-500">{{ selectedCustomer.address }}</div>
                  <div class="text-sm text-slate-500">{{ selectedCustomer.city }}, {{ selectedCustomer.state }}</div>
                  <div v-if="selectedCustomer.email" class="text-sm text-slate-500">{{ selectedCustomer.email }}</div>
                  <div v-if="selectedCustomer.phone" class="text-sm text-slate-500">{{ selectedCustomer.phone }}</div>
                </div>
                <button
                  type="button"
                  class="p-2 text-slate-400 hover:text-primary hover:bg-slate-100 dark:hover:bg-darkmode-300 rounded-lg transition-colors"
                  title="Edit Customer"
                  @click="openEditCustomerModal"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <!-- Items -->
          <div class="box p-5 mt-5">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-base font-medium">Items</h3>
              <Button type="button" variant="outline-primary" size="sm" @click="addItem">
                <Lucide icon="Plus" class="w-4 h-4 mr-1" />
                Add Item
              </Button>
            </div>

            <div>
              <table class="w-full">
                <thead>
                  <tr class="border-b border-slate-200 dark:border-darkmode-400">
                    <th class="py-2 text-left text-sm font-medium text-slate-500 w-10">No.</th>
                    <th class="py-2 text-left text-sm font-medium text-slate-500 w-40">Product</th>
                    <th class="py-2 text-left text-sm font-medium text-slate-500">Description</th>
                    <th class="py-2 text-center text-sm font-medium text-slate-500 w-16">Qty</th>
                    <th class="py-2 text-center text-sm font-medium text-slate-500 w-16">Unit</th>
                    <th class="py-2 text-right text-sm font-medium text-slate-500 w-24">U/Price</th>
                    <th class="py-2 text-right text-sm font-medium text-slate-500 w-24">Amt</th>
                    <th class="py-2 text-center text-sm font-medium text-slate-500 w-16">Disc %</th>
                    <th class="py-2 text-center text-sm font-medium text-slate-500 w-16">Tax %</th>
                    <th class="py-2 w-16"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(item, index) in formData.items"
                    :key="index"
                    class="border-b border-slate-100 dark:border-darkmode-400 align-top"
                  >
                    <!-- No. -->
                    <td class="py-2 pr-1 text-sm text-slate-500">
                      <div class="h-[34px] flex items-center">{{ index + 1 }}</div>
                    </td>
                    <!-- Product Selection -->
                    <td class="py-2 pr-2">
                      <div class="relative product-dropdown-container">
                        <input
                          v-model="productSearches[index]"
                          type="text"
                          class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm"
                          placeholder="Search product..."
                          @focus="showProductDropdown[index] = true"
                          @input="showProductDropdown[index] = true"
                          @keydown.enter.prevent
                        />
                        <button
                          v-if="item.product_id"
                          type="button"
                          class="absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          @click="clearProduct(index)"
                        >
                          <Lucide icon="X" class="w-3 h-3" />
                        </button>
                        <!-- Product Dropdown -->
                        <div
                          v-if="showProductDropdown[index] && getFilteredProducts(index).length > 0"
                          class="absolute z-20 w-64 mt-1 bg-white dark:bg-darkmode-600 border border-slate-200 dark:border-darkmode-400 rounded-lg shadow-lg max-h-64 overflow-y-auto custom-scrollbar"
                        >
                          <button
                            v-for="product in getFilteredProducts(index)"
                            :key="product.id"
                            type="button"
                            class="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-darkmode-400 text-sm"
                            @click="selectProduct(index, product)"
                          >
                            <div class="font-medium">{{ product.name }}</div>
                            <div class="text-xs text-slate-500 flex justify-between">
                              <span>{{ product.sku || 'No SKU' }}</span>
                              <span>RM {{ product.unit_price.toFixed(2) }}</span>
                            </div>
                          </button>
                        </div>
                      </div>
                    </td>
                    <!-- Description -->
                    <td class="py-2 pr-2 align-top">
                      <textarea
                        v-model="item.description"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm resize-none overflow-hidden"
                        placeholder="Item description"
                        rows="1"
                        :style="{ height: 'auto', minHeight: '34px' }"
                        @input="resizeTextarea($event)"
                      ></textarea>
                    </td>
                    <td class="py-2 px-1">
                      <input
                        v-model.number="item.quantity"
                        type="number"
                        min="1"
                        step="1"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm text-center"
                      />
                    </td>
                    <td class="py-2 px-1">
                      <input
                        v-model="item.unit"
                        type="text"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm text-center"
                        placeholder="pcs"
                        @keydown.enter.prevent
                      />
                    </td>
                    <td class="py-2 px-1">
                      <input
                        v-model.number="item.unit_price"
                        type="number"
                        min="0"
                        step="0.01"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm text-right"
                      />
                    </td>
                    <td class="py-2 pl-1 text-right font-medium text-sm">
                      <div class="h-[34px] flex items-center justify-end">{{ formatCurrency(getItemTotal(item)) }}</div>
                    </td>
                    <td class="py-2 px-1">
                      <input
                        v-model.number="item.discount_percent"
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm text-center"
                        placeholder="0"
                      />
                    </td>
                    <td class="py-2 px-1">
                      <input
                        v-model.number="item.tax_rate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        class="w-full px-2 py-1.5 border border-slate-200 rounded text-sm text-center"
                        placeholder="0"
                      />
                    </td>
                    <td class="py-2 pl-2">
                      <div class="h-[34px] flex gap-1 items-center justify-center">
                        <button
                          type="button"
                          class="text-slate-400 hover:text-primary"
                          title="Duplicate"
                          @click="duplicateItem(index)"
                        >
                          <Lucide icon="Copy" class="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          class="text-slate-400 hover:text-danger"
                          title="Remove"
                          @click="removeItem(index)"
                        >
                          <Lucide icon="Trash2" class="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-if="!formData.items?.length" class="text-center py-10 text-slate-500">
              <Lucide icon="Package" class="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p>No items added yet</p>
              <Button type="button" variant="primary" size="sm" class="mt-3" @click="addItem">
                Add First Item
              </Button>
            </div>
          </div>

          <!-- Notes -->
          <div class="box p-5 mt-5">
            <h3 class="text-base font-medium mb-4">Additional Information</h3>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <FormLabel>Notes</FormLabel>
                <FormTextarea v-model="formData.notes" placeholder="Notes to customer" rows="3" />
              </div>
              <div>
                <FormLabel>Terms & Conditions</FormLabel>
                <FormTextarea v-model="formData.terms" placeholder="Payment terms" rows="3" />
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column - Summary -->
        <div class="col-span-12 lg:col-span-4">
          <!-- Document Details -->
          <div class="box p-5">
            <h3 class="text-base font-medium mb-4">Document Details</h3>
            
            <div class="space-y-3">
              <div>
                <FormLabel>Reference Number</FormLabel>
                <FormInput v-model="formData.reference_number" type="text" placeholder="Optional reference" />
              </div>
              <!-- Issue Date & Due Date -->
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <FormLabel>Issue Date</FormLabel>
                  <FormInput v-model="formData.issue_date" type="date" />
                </div>
                <div v-if="documentType === 'delivery_order'">
                  <FormLabel>Delivery Date</FormLabel>
                  <FormInput v-model="formData.delivery_date" type="date" />
                </div>
              </div>
              <!-- Payment Term & Due Date for Invoice/Quotation/PO -->
              <div v-if="documentType === 'invoice' || documentType === 'quotation' || documentType === 'purchase_order'" class="grid grid-cols-2 gap-3">
                <div>
                  <FormLabel>Payment Term</FormLabel>
                  <select
                    v-model.number="selectedPaymentTermDays"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent text-sm"
                  >
                    <option v-for="term in paymentTerms" :key="term.id" :value="term.days">
                      {{ term.name }} ({{ term.days }} days)
                    </option>
                    <option v-if="paymentTerms.length === 0" :value="30">Net 30 (30 days)</option>
                  </select>
                  <p v-if="selectedPaymentTermDays !== defaultPaymentTermDays" class="text-xs text-warning mt-1">
                    Default is {{ defaultPaymentTermDays }} days
                  </p>
                </div>
                <div>
                  <FormLabel>Due Date</FormLabel>
                  <FormInput v-model="formData.due_date" type="date" />
                  <p class="text-xs text-slate-500 mt-1">
                    Auto-calculated from issue date
                  </p>
                </div>
              </div>
              <div>
                <FormLabel>Status</FormLabel>
                <CustomDropdown
                  v-model="formData.status"
                  :options="statusOptions"
                  placeholder="Select Status"
                  width="100%"
                />
              </div>
              <!-- Salesperson (Invoice only) - bound to logged-in user -->
              <div v-if="documentType === 'invoice'">
                <FormLabel>Salesperson</FormLabel>
                <div class="w-full px-3 py-2 border border-slate-200 rounded-md bg-slate-50 dark:bg-darkmode-800 dark:border-transparent text-sm text-slate-700">
                  {{ authStore.profile?.first_name }} {{ authStore.profile?.last_name }}
                </div>
              </div>
            </div>
          </div>

          <!-- Summary -->
          <div class="box p-5 mt-5">
            <h3 class="text-base font-medium mb-4">Summary</h3>
            
            <div class="space-y-2">
              <div class="flex justify-between">
                <span class="text-slate-500">Subtotal</span>
                <span class="font-medium">{{ formatCurrency(subtotal) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Tax</span>
                <span class="font-medium">{{ formatCurrency(taxAmount) }}</span>
              </div>
              <div>
                <div class="flex justify-between items-center">
                  <span class="text-slate-500">Discount</span>
                  <input
                    v-model.number="formData.discount_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    class="w-24 px-2 py-1 border border-slate-200 rounded text-sm text-right"
                  />
                </div>
              </div>
              <div class="pt-3 border-t border-slate-200">
                <div class="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span class="text-primary">{{ formatCurrency(totalAmount) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="box p-5 mt-5">
            <div class="flex flex-col gap-3">
              <Button type="submit" variant="primary" class="w-full" :disabled="documentsStore.loading">
                <Lucide v-if="documentsStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
                {{ documentsStore.loading ? 'Saving...' : (isEditing ? 'Update' : 'Create') }}
              </Button>
              <Button type="button" variant="outline-secondary" class="w-full" @click="goBack">
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>
    </form>

    <!-- Customer Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showCustomerModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
          <div class="fixed inset-0 bg-black/60" @click="showCustomerModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-2xl p-6 z-10 max-h-[90vh] overflow-y-auto">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">{{ editingCustomer ? 'Edit' : 'Add' }} Customer</h3>
              <button type="button" @click="showCustomerModal = false">
                <Lucide icon="X" class="w-5 h-5" />
              </button>
            </div>

            <Alert v-if="customerFormError" variant="soft-danger" class="mb-5">{{ customerFormError }}</Alert>

            <form @submit.prevent="handleSaveCustomer">
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <FormLabel>Customer Code</FormLabel>
                  <FormInput v-model="customerFormData.customer_code" type="text" placeholder="e.g. CUST001" />
                </div>
                <div>
                  <FormLabel>Company Name *</FormLabel>
                  <FormInput v-model="customerFormData.company_name" type="text" placeholder="Company name" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Contact Person</FormLabel>
                  <FormInput v-model="customerFormData.contact_person" type="text" placeholder="Contact person" />
                </div>
                <div>
                  <FormLabel>Tax ID / SST No.</FormLabel>
                  <FormInput v-model="customerFormData.tax_id" type="text" placeholder="Tax ID" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Email</FormLabel>
                  <FormInput v-model="customerFormData.email" type="email" placeholder="Email address" />
                </div>
                <div>
                  <FormLabel>Phone</FormLabel>
                  <FormInput v-model="customerFormData.phone" type="tel" placeholder="Phone number" />
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Address</FormLabel>
                <FormTextarea v-model="customerFormData.address" placeholder="Street address" rows="2" />
              </div>

              <div class="grid grid-cols-3 gap-4 mt-3">
                <div>
                  <FormLabel>City</FormLabel>
                  <FormInput v-model="customerFormData.city" type="text" placeholder="City" />
                </div>
                <div>
                  <FormLabel>State</FormLabel>
                  <FormInput v-model="customerFormData.state" type="text" placeholder="State" />
                </div>
                <div>
                  <FormLabel>Postal Code</FormLabel>
                  <FormInput v-model="customerFormData.postal_code" type="text" placeholder="Postal code" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <FormLabel>Country</FormLabel>
                  <FormInput v-model="customerFormData.country" type="text" placeholder="Country" />
                </div>
                <div>
                  <FormLabel>Status</FormLabel>
                  <div class="flex items-center gap-4 mt-2">
                    <label class="flex items-center cursor-pointer">
                      <input type="radio" v-model="customerFormData.is_active" :value="true" class="w-4 h-4" />
                      <span class="ml-2 text-sm">Active</span>
                    </label>
                    <label class="flex items-center cursor-pointer">
                      <input type="radio" v-model="customerFormData.is_active" :value="false" class="w-4 h-4" />
                      <span class="ml-2 text-sm">Inactive</span>
                    </label>
                  </div>
                </div>
              </div>

              <div class="mt-3">
                <FormLabel>Notes</FormLabel>
                <FormTextarea v-model="customerFormData.notes" placeholder="Additional notes" rows="2" />
              </div>

              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showCustomerModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="customersStore.loading">
                  {{ customersStore.loading ? 'Saving...' : 'Save Customer' }}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

