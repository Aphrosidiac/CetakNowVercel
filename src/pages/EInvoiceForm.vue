<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  useEInvoiceStore,
  EINVOICE_DOC_TYPES,
  TAX_TYPES,
  PAYMENT_MODES,
  MALAYSIA_STATES,
  MEASUREMENT_UNITS,
  type EInvoiceDocType,
  type TaxType,
  type EInvoiceItem,
} from "@/stores/einvoice";
import { useCustomersStore } from "@/stores/customers";
import { useDocumentsStore } from "@/stores/documents";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const router = useRouter();
const einvoiceStore = useEInvoiceStore();
const customersStore = useCustomersStore();
const documentsStore = useDocumentsStore();

const isEditMode = computed(() => !!route.params.id);
const einvoiceId = computed(() => route.params.id as string);

const formError = ref("");
const formSuccess = ref("");
const isSubmitting = ref(false);

// Form data
const formData = ref({
  document_type: "01" as EInvoiceDocType,
  customer_id: "",
  issue_date: new Date().toISOString().split("T")[0],
  issue_time: new Date().toTimeString().split(" ")[0].substring(0, 5),
  currency_code: "MYR",
  exchange_rate: 1,
  payment_mode: "03",
  payment_terms: "",
  payment_due_date: "",
  // Buyer info
  buyer_tin: "",
  buyer_brn: "",
  buyer_name: "",
  buyer_address_line1: "",
  buyer_city: "",
  buyer_state: "14",
  buyer_postal_code: "",
  buyer_country: "MYS",
  buyer_phone: "",
  buyer_email: "",
});

// Line items
const items = ref<Partial<EInvoiceItem>[]>([
  {
    classification_code: "46510",
    description: "",
    unit_price: 0,
    quantity: 1,
    measurement_unit: "EA",
    discount_rate: 0,
    tax_type: "02" as TaxType,
    tax_rate: 6,
  },
]);

// Computed totals
const calculateItemTotals = (item: Partial<EInvoiceItem>) => {
  const subtotal = (item.quantity || 0) * (item.unit_price || 0);
  const discountAmount = (subtotal * (item.discount_rate || 0)) / 100;
  const totalExcludingTax = subtotal - discountAmount;
  const taxAmount = (totalExcludingTax * (item.tax_rate || 0)) / 100;
  const totalIncludingTax = totalExcludingTax + taxAmount;

  return {
    subtotal,
    discount_amount: discountAmount,
    total_excluding_tax: totalExcludingTax,
    tax_amount: taxAmount,
    total_including_tax: totalIncludingTax,
  };
};

const grandTotals = computed(() => {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  let totalExcludingTax = 0;
  let totalIncludingTax = 0;

  items.value.forEach((item) => {
    const totals = calculateItemTotals(item);
    subtotal += totals.subtotal;
    totalDiscount += totals.discount_amount;
    totalTax += totals.tax_amount;
    totalExcludingTax += totals.total_excluding_tax;
    totalIncludingTax += totals.total_including_tax;
  });

  return {
    subtotal,
    total_discount: totalDiscount,
    total_tax_amount: totalTax,
    total_excluding_tax: totalExcludingTax,
    total_including_tax: totalIncludingTax,
    total_payable: totalIncludingTax,
  };
});

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount || 0);
};

// Watch customer selection to auto-fill buyer info
watch(
  () => formData.value.customer_id,
  async (customerId) => {
    if (customerId) {
      const customer = customersStore.customers.find((c) => c.id === customerId);
      if (customer) {
        formData.value.buyer_tin = customer.tax_id || "EI00000000010";
        formData.value.buyer_name = customer.company_name;
        formData.value.buyer_address_line1 = customer.address || "";
        formData.value.buyer_city = customer.city || "";
        formData.value.buyer_postal_code = customer.postal_code || "";
        formData.value.buyer_phone = customer.phone || "";
        formData.value.buyer_email = customer.email || "";
      }
    }
  }
);

const addItem = () => {
  items.value.push({
    classification_code: "46510",
    description: "",
    unit_price: 0,
    quantity: 1,
    measurement_unit: "EA",
    discount_rate: 0,
    tax_type: "02" as TaxType,
    tax_rate: 6,
  });
};

const removeItem = (index: number) => {
  if (items.value.length > 1) {
    items.value.splice(index, 1);
  }
};

const handleSubmit = async () => {
  formError.value = "";
  formSuccess.value = "";

  // Validation
  if (!formData.value.buyer_name) {
    formError.value = "Buyer name is required";
    return;
  }

  if (!formData.value.buyer_tin) {
    formError.value = "Buyer TIN is required";
    return;
  }

  if (items.value.length === 0 || !items.value[0].description) {
    formError.value = "At least one line item is required";
    return;
  }

  isSubmitting.value = true;

  try {
    // Prepare items with calculated totals
    const preparedItems = items.value.map((item, index) => {
      const totals = calculateItemTotals(item);
      return {
        ...item,
        ...totals,
        sort_order: index,
      };
    });

    const payload = {
      ...formData.value,
      ...grandTotals.value,
      items: preparedItems,
    };

    let result;
    if (isEditMode.value) {
      result = await einvoiceStore.updateEInvoice(einvoiceId.value, payload);
    } else {
      result = await einvoiceStore.createEInvoice(payload);
    }

    if (result.error) {
      formError.value = result.error;
    } else {
      formSuccess.value = isEditMode.value ? "E-Invoice updated successfully" : "E-Invoice created successfully";
      setTimeout(() => {
        router.push({ name: "e_invoices" });
      }, 1500);
    }
  } catch (err) {
    formError.value = err instanceof Error ? err.message : "An error occurred";
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(async () => {
  await customersStore.fetchCustomers();

  if (isEditMode.value) {
    const { data } = await einvoiceStore.getEInvoice(einvoiceId.value);
    if (data) {
      // Populate form data
      formData.value = {
        document_type: data.document_type,
        customer_id: data.customer_id || "",
        issue_date: data.issue_date,
        issue_time: data.issue_time || "",
        currency_code: data.currency_code,
        exchange_rate: data.exchange_rate,
        payment_mode: data.payment_mode,
        payment_terms: data.payment_terms || "",
        payment_due_date: data.payment_due_date || "",
        buyer_tin: data.buyer_tin,
        buyer_brn: data.buyer_brn || "",
        buyer_name: data.buyer_name,
        buyer_address_line1: data.buyer_address_line1,
        buyer_city: data.buyer_city,
        buyer_state: data.buyer_state,
        buyer_postal_code: data.buyer_postal_code,
        buyer_country: data.buyer_country,
        buyer_phone: data.buyer_phone || "",
        buyer_email: data.buyer_email || "",
      };

      // Populate items
      if (data.items && data.items.length > 0) {
        items.value = data.items.map((item: EInvoiceItem) => ({
          classification_code: item.classification_code,
          description: item.description,
          unit_price: item.unit_price,
          quantity: item.quantity,
          measurement_unit: item.measurement_unit,
          discount_rate: item.discount_rate,
          tax_type: item.tax_type,
          tax_rate: item.tax_rate,
        }));
      }
    }
  }
});
</script>

<template>
  <div class="p-5">
    <!-- Header -->
    <div class="flex items-center justify-between mb-5">
      <div>
        <h2 class="text-lg font-medium">
          {{ isEditMode ? "Edit E-Invoice" : "New E-Invoice" }}
        </h2>
        <p class="text-slate-500 text-sm">Malaysia MyInvois (LHDN) Compliant</p>
      </div>
      <Button variant="outline-secondary" @click="router.push({ name: 'e_invoices' })">
        <Lucide icon="ArrowLeft" class="w-4 h-4 mr-2" />
        Back
      </Button>
    </div>

    <!-- Alerts -->
    <Alert v-if="formError" variant="soft-danger" class="mb-5">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-5">
      {{ formSuccess }}
    </Alert>

    <form @submit.prevent="handleSubmit">
      <!-- Document Info -->
      <div class="box p-5 mb-5">
        <h3 class="font-medium mb-4">Document Information</h3>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FormLabel>Document Type</FormLabel>
            <select v-model="formData.document_type" class="form-select">
              <option v-for="(label, code) in EINVOICE_DOC_TYPES" :key="code" :value="code">
                {{ label }}
              </option>
            </select>
          </div>
          <div>
            <FormLabel>Issue Date</FormLabel>
            <FormInput v-model="formData.issue_date" type="date" />
          </div>
          <div>
            <FormLabel>Issue Time</FormLabel>
            <FormInput v-model="formData.issue_time" type="time" />
          </div>
          <div>
            <FormLabel>Currency</FormLabel>
            <select v-model="formData.currency_code" class="form-select">
              <option value="MYR">MYR - Malaysian Ringgit</option>
              <option value="USD">USD - US Dollar</option>
              <option value="SGD">SGD - Singapore Dollar</option>
            </select>
          </div>
          <div>
            <FormLabel>Payment Mode</FormLabel>
            <select v-model="formData.payment_mode" class="form-select">
              <option v-for="(label, code) in PAYMENT_MODES" :key="code" :value="code">
                {{ label }}
              </option>
            </select>
          </div>
          <div>
            <FormLabel>Payment Due Date</FormLabel>
            <FormInput v-model="formData.payment_due_date" type="date" />
          </div>
        </div>
      </div>

      <!-- Buyer Info -->
      <div class="box p-5 mb-5">
        <h3 class="font-medium mb-4">Buyer Information</h3>
        <div class="mb-4">
          <FormLabel>Select Customer (Optional)</FormLabel>
          <select v-model="formData.customer_id" class="form-select">
            <option value="">-- Select Customer --</option>
            <option v-for="customer in customersStore.customers" :key="customer.id" :value="customer.id">
              {{ customer.company_name }}
            </option>
          </select>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <FormLabel>TIN (Tax ID) *</FormLabel>
            <FormInput v-model="formData.buyer_tin" placeholder="e.g., C12345678901" />
            <p class="text-xs text-slate-400 mt-1">Use EI00000000010 for foreign buyers</p>
          </div>
          <div>
            <FormLabel>BRN (SSM No.)</FormLabel>
            <FormInput v-model="formData.buyer_brn" placeholder="e.g., 202001012345" />
          </div>
          <div>
            <FormLabel>Company/Buyer Name *</FormLabel>
            <FormInput v-model="formData.buyer_name" />
          </div>
          <div class="sm:col-span-2">
            <FormLabel>Address</FormLabel>
            <FormInput v-model="formData.buyer_address_line1" />
          </div>
          <div>
            <FormLabel>City</FormLabel>
            <FormInput v-model="formData.buyer_city" />
          </div>
          <div>
            <FormLabel>State</FormLabel>
            <select v-model="formData.buyer_state" class="form-select">
              <option v-for="(name, code) in MALAYSIA_STATES" :key="code" :value="code">
                {{ name }}
              </option>
            </select>
          </div>
          <div>
            <FormLabel>Postal Code</FormLabel>
            <FormInput v-model="formData.buyer_postal_code" />
          </div>
          <div>
            <FormLabel>Phone</FormLabel>
            <FormInput v-model="formData.buyer_phone" />
          </div>
          <div>
            <FormLabel>Email</FormLabel>
            <FormInput v-model="formData.buyer_email" type="email" />
          </div>
        </div>
      </div>

      <!-- Line Items -->
      <div class="box p-5 mb-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-medium">Line Items</h3>
          <Button type="button" variant="outline-primary" size="sm" @click="addItem">
            <Lucide icon="Plus" class="w-4 h-4 mr-1" />
            Add Item
          </Button>
        </div>

        <div class="overflow-x-auto">
          <table class="table text-sm">
            <thead>
              <tr>
                <th class="w-32">Classification</th>
                <th>Description</th>
                <th class="w-20">Qty</th>
                <th class="w-20">Unit</th>
                <th class="w-28">Unit Price</th>
                <th class="w-20">Disc %</th>
                <th class="w-28">Tax Type</th>
                <th class="w-20">Tax %</th>
                <th class="w-28 text-right">Total</th>
                <th class="w-10"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in items" :key="index">
                <td>
                  <FormInput v-model="item.classification_code" placeholder="MSIC" class="text-xs" />
                </td>
                <td>
                  <FormInput v-model="item.description" placeholder="Description" />
                </td>
                <td>
                  <FormInput v-model.number="item.quantity" type="number" min="1" />
                </td>
                <td>
                  <select v-model="item.measurement_unit" class="form-select text-xs">
                    <option v-for="(label, code) in MEASUREMENT_UNITS" :key="code" :value="code">
                      {{ code }}
                    </option>
                  </select>
                </td>
                <td>
                  <FormInput v-model.number="item.unit_price" type="number" step="0.01" min="0" />
                </td>
                <td>
                  <FormInput v-model.number="item.discount_rate" type="number" step="0.01" min="0" max="100" />
                </td>
                <td>
                  <select v-model="item.tax_type" class="form-select text-xs">
                    <option v-for="(label, code) in TAX_TYPES" :key="code" :value="code">
                      {{ code }} - {{ label }}
                    </option>
                  </select>
                </td>
                <td>
                  <FormInput v-model.number="item.tax_rate" type="number" step="0.01" min="0" />
                </td>
                <td class="text-right font-medium">
                  {{ formatCurrency(calculateItemTotals(item).total_including_tax) }}
                </td>
                <td>
                  <button
                    type="button"
                    class="text-red-500 hover:text-red-700"
                    :disabled="items.length === 1"
                    @click="removeItem(index)"
                  >
                    <Lucide icon="Trash2" class="w-4 h-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Totals -->
        <div class="flex justify-end mt-4">
          <div class="w-64 space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="text-slate-500">Subtotal</span>
              <span>{{ formatCurrency(grandTotals.subtotal) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Discount</span>
              <span>-{{ formatCurrency(grandTotals.total_discount) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Tax</span>
              <span>{{ formatCurrency(grandTotals.total_tax_amount) }}</span>
            </div>
            <div class="flex justify-between border-t pt-2 font-medium text-base">
              <span>Total Payable</span>
              <span class="text-primary">{{ formatCurrency(grandTotals.total_payable) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline-secondary" @click="router.push({ name: 'e_invoices' })">
          Cancel
        </Button>
        <Button type="submit" variant="primary" :disabled="isSubmitting">
          <Lucide v-if="isSubmitting" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
          {{ isSubmitting ? "Saving..." : isEditMode ? "Update E-Invoice" : "Create E-Invoice" }}
        </Button>
      </div>
    </form>
  </div>
</template>
