<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useEInvoiceStore, EINVOICE_DOC_TYPES, TAX_TYPES, PAYMENT_MODES, MALAYSIA_STATES } from "@/stores/einvoice";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const router = useRouter();
const einvoiceStore = useEInvoiceStore();

const einvoiceId = computed(() => route.params.id as string);

const formatDate = (date: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("en-MY", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatDateTime = (date: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleString("en-MY", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount || 0);
};

const getStatusBadgeClass = (status: string) => {
  const classes: Record<string, string> = {
    draft: "bg-slate-100 text-slate-600",
    pending: "bg-amber-100 text-amber-600",
    valid: "bg-emerald-100 text-emerald-600",
    invalid: "bg-red-100 text-red-600",
    cancelled: "bg-slate-100 text-slate-600",
    rejected: "bg-red-100 text-red-600",
  };
  return classes[status] || "bg-slate-100 text-slate-600";
};

const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    draft: "Draft",
    pending: "Pending Validation",
    valid: "Validated by LHDN",
    invalid: "Invalid",
    cancelled: "Cancelled",
    rejected: "Rejected by Buyer",
  };
  return labels[status] || status;
};

const submitToLHDN = async () => {
  if (confirm("Submit this e-invoice to LHDN for validation?")) {
    await einvoiceStore.submitToLHDN(einvoiceId.value);
    await einvoiceStore.getEInvoice(einvoiceId.value);
  }
};

const cancelEInvoice = async () => {
  const reason = prompt("Enter cancellation reason:");
  if (reason) {
    await einvoiceStore.cancelEInvoice(einvoiceId.value, reason);
    await einvoiceStore.getEInvoice(einvoiceId.value);
  }
};

onMounted(async () => {
  await einvoiceStore.getEInvoice(einvoiceId.value);
});
</script>

<template>
  <div class="p-5">
    <!-- Loading -->
    <div v-if="einvoiceStore.loading" class="text-center py-10">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin mx-auto text-primary" />
      <p class="mt-2 text-slate-500">Loading e-invoice...</p>
    </div>

    <!-- Error -->
    <Alert v-else-if="einvoiceStore.error" variant="soft-danger" class="mb-5">
      {{ einvoiceStore.error }}
    </Alert>

    <!-- Content -->
    <div v-else-if="einvoiceStore.currentEInvoice">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
        <div>
          <div class="flex items-center gap-3">
            <h2 class="text-xl font-medium">
              E-Invoice {{ einvoiceStore.currentEInvoice.einvoice_number || 'Draft' }}
            </h2>
            <span
              class="px-3 py-1 rounded-full text-sm font-medium"
              :class="getStatusBadgeClass(einvoiceStore.currentEInvoice.status)"
            >
              {{ getStatusLabel(einvoiceStore.currentEInvoice.status) }}
            </span>
          </div>
          <p class="text-slate-500 mt-1">
            {{ EINVOICE_DOC_TYPES[einvoiceStore.currentEInvoice.document_type] }}
          </p>
        </div>
        <div class="flex gap-2">
          <Button variant="outline-secondary" @click="router.push({ name: 'e_invoices' })">
            <Lucide icon="ArrowLeft" class="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button
            v-if="einvoiceStore.currentEInvoice.status === 'draft'"
            variant="outline-primary"
            @click="router.push({ name: 'e_invoice-edit', params: { id: einvoiceId } })"
          >
            <Lucide icon="Pencil" class="w-4 h-4 mr-2" />
            Edit
          </Button>
          <Button
            v-if="einvoiceStore.currentEInvoice.status === 'draft'"
            variant="primary"
            @click="submitToLHDN"
          >
            <Lucide icon="Send" class="w-4 h-4 mr-2" />
            Submit to LHDN
          </Button>
          <Button
            v-if="einvoiceStore.currentEInvoice.status === 'draft' || einvoiceStore.currentEInvoice.status === 'valid'"
            variant="outline-danger"
            @click="cancelEInvoice"
          >
            <Lucide icon="XCircle" class="w-4 h-4 mr-2" />
            Cancel
          </Button>
        </div>
      </div>

      <!-- LHDN Info (if validated) -->
      <div
        v-if="einvoiceStore.currentEInvoice.uuid"
        class="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 mb-5"
      >
        <div class="flex items-center gap-2 mb-2">
          <Lucide icon="CheckCircle" class="w-5 h-5 text-emerald-600" />
          <span class="font-medium text-emerald-700 dark:text-emerald-400">LHDN Validated</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span class="text-slate-500">UUID:</span>
            <span class="ml-2 font-mono">{{ einvoiceStore.currentEInvoice.uuid }}</span>
          </div>
          <div v-if="einvoiceStore.currentEInvoice.long_id">
            <span class="text-slate-500">Long ID:</span>
            <span class="ml-2 font-mono">{{ einvoiceStore.currentEInvoice.long_id }}</span>
          </div>
          <div v-if="einvoiceStore.currentEInvoice.validated_at">
            <span class="text-slate-500">Validated:</span>
            <span class="ml-2">{{ formatDateTime(einvoiceStore.currentEInvoice.validated_at) }}</span>
          </div>
        </div>
      </div>

      <!-- Rejection/Cancellation Info -->
      <Alert
        v-if="einvoiceStore.currentEInvoice.rejection_reason"
        variant="soft-danger"
        class="mb-5"
      >
        <strong>Reason:</strong> {{ einvoiceStore.currentEInvoice.rejection_reason }}
      </Alert>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- Supplier Info -->
        <div class="box p-5">
          <h3 class="font-medium text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
            <Lucide icon="Building2" class="w-4 h-4" />
            Supplier (Your Company)
          </h3>
          <div class="space-y-2 text-sm">
            <div><strong>{{ einvoiceStore.currentEInvoice.supplier_name }}</strong></div>
            <div>TIN: {{ einvoiceStore.currentEInvoice.supplier_tin }}</div>
            <div>BRN: {{ einvoiceStore.currentEInvoice.supplier_brn }}</div>
            <div v-if="einvoiceStore.currentEInvoice.supplier_sst">SST: {{ einvoiceStore.currentEInvoice.supplier_sst }}</div>
            <div class="text-slate-500">
              {{ einvoiceStore.currentEInvoice.supplier_address_line1 }}<br />
              {{ einvoiceStore.currentEInvoice.supplier_city }},
              {{ MALAYSIA_STATES[einvoiceStore.currentEInvoice.supplier_state] || einvoiceStore.currentEInvoice.supplier_state }}
              {{ einvoiceStore.currentEInvoice.supplier_postal_code }}
            </div>
            <div v-if="einvoiceStore.currentEInvoice.supplier_phone">
              Phone: {{ einvoiceStore.currentEInvoice.supplier_phone }}
            </div>
            <div v-if="einvoiceStore.currentEInvoice.supplier_email">
              Email: {{ einvoiceStore.currentEInvoice.supplier_email }}
            </div>
          </div>
        </div>

        <!-- Buyer Info -->
        <div class="box p-5">
          <h3 class="font-medium text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
            <Lucide icon="User" class="w-4 h-4" />
            Buyer
          </h3>
          <div class="space-y-2 text-sm">
            <div><strong>{{ einvoiceStore.currentEInvoice.buyer_name }}</strong></div>
            <div>TIN: {{ einvoiceStore.currentEInvoice.buyer_tin }}</div>
            <div v-if="einvoiceStore.currentEInvoice.buyer_brn">BRN: {{ einvoiceStore.currentEInvoice.buyer_brn }}</div>
            <div class="text-slate-500">
              {{ einvoiceStore.currentEInvoice.buyer_address_line1 }}<br />
              {{ einvoiceStore.currentEInvoice.buyer_city }},
              {{ MALAYSIA_STATES[einvoiceStore.currentEInvoice.buyer_state] || einvoiceStore.currentEInvoice.buyer_state }}
              {{ einvoiceStore.currentEInvoice.buyer_postal_code }}
            </div>
            <div v-if="einvoiceStore.currentEInvoice.buyer_phone">
              Phone: {{ einvoiceStore.currentEInvoice.buyer_phone }}
            </div>
            <div v-if="einvoiceStore.currentEInvoice.buyer_email">
              Email: {{ einvoiceStore.currentEInvoice.buyer_email }}
            </div>
          </div>
        </div>
      </div>

      <!-- Document Details -->
      <div class="box p-5 mt-5">
        <h3 class="font-medium text-slate-700 dark:text-slate-300 mb-4">Document Details</h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <span class="text-slate-500">Issue Date</span>
            <div class="font-medium">{{ formatDate(einvoiceStore.currentEInvoice.issue_date) }}</div>
          </div>
          <div>
            <span class="text-slate-500">Issue Time</span>
            <div class="font-medium">{{ einvoiceStore.currentEInvoice.issue_time || '-' }}</div>
          </div>
          <div>
            <span class="text-slate-500">Currency</span>
            <div class="font-medium">{{ einvoiceStore.currentEInvoice.currency_code }}</div>
          </div>
          <div>
            <span class="text-slate-500">Payment Mode</span>
            <div class="font-medium">
              {{ PAYMENT_MODES[einvoiceStore.currentEInvoice.payment_mode] || einvoiceStore.currentEInvoice.payment_mode }}
            </div>
          </div>
        </div>
      </div>

      <!-- Items -->
      <div class="box p-5 mt-5">
        <h3 class="font-medium text-slate-700 dark:text-slate-300 mb-4">Line Items</h3>
        <div class="overflow-x-auto">
          <table class="table table-striped text-sm">
            <thead>
              <tr>
                <th>#</th>
                <th>Description</th>
                <th>Classification</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Unit Price</th>
                <th class="text-right">Tax</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in einvoiceStore.currentEInvoice.items" :key="item.id">
                <td>{{ index + 1 }}</td>
                <td>{{ item.description }}</td>
                <td class="text-xs">{{ item.classification_code }}</td>
                <td class="text-right">{{ item.quantity }} {{ item.measurement_unit }}</td>
                <td class="text-right">{{ formatCurrency(item.unit_price) }}</td>
                <td class="text-right">
                  {{ TAX_TYPES[item.tax_type] }} @ {{ item.tax_rate }}%
                  <br />
                  <span class="text-slate-500">{{ formatCurrency(item.tax_amount) }}</span>
                </td>
                <td class="text-right font-medium">{{ formatCurrency(item.total_including_tax) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Totals -->
      <div class="box p-5 mt-5">
        <div class="flex justify-end">
          <div class="w-full sm:w-64 space-y-2 text-sm">
            <div class="flex justify-between">
              <span class="text-slate-500">Subtotal</span>
              <span>{{ formatCurrency(einvoiceStore.currentEInvoice.subtotal) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Discount</span>
              <span>-{{ formatCurrency(einvoiceStore.currentEInvoice.total_discount) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Tax</span>
              <span>{{ formatCurrency(einvoiceStore.currentEInvoice.total_tax_amount) }}</span>
            </div>
            <div class="flex justify-between border-t pt-2 font-medium text-base">
              <span>Total Payable</span>
              <span class="text-primary">{{ formatCurrency(einvoiceStore.currentEInvoice.total_payable) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Audit Info -->
      <div class="text-xs text-slate-400 mt-5 text-right">
        Created: {{ formatDateTime(einvoiceStore.currentEInvoice.created_at) }}
        <span v-if="einvoiceStore.currentEInvoice.submitted_at">
          | Submitted: {{ formatDateTime(einvoiceStore.currentEInvoice.submitted_at) }}
        </span>
      </div>
    </div>
  </div>
</template>
