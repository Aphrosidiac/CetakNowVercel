<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useSalesStore } from "@/stores/sales";
import { usePosSettingsStore } from "@/stores/posSettings";
import { useAuthStore } from "@/stores/auth";
import { useOrderDesignsStore, type OrderDesign } from "@/stores/orderDesigns";
import { useReceiptPdf } from "@/composables/useReceiptPdf";
import Button from "@/components/Base/Button";
import { FormTextarea } from "@/components/Base/Form";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const router = useRouter();
const route = useRoute();
const salesStore = useSalesStore();
const posSettings = usePosSettingsStore();
const authStore = useAuthStore();
const orderDesignsStore = useOrderDesignsStore();
const { openReceiptWindow } = useReceiptPdf();

const loading = ref(true);
const showRefundModal = ref(false);
const showCancelModal = ref(false);
const showDesignModal = ref(false);
const refundReason = ref("");
const cancelReason = ref("");
const formError = ref("");
const formSuccess = ref("");
const transactionDesigns = ref<OrderDesign[]>([]);
const selectedDesign = ref<OrderDesign | null>(null);

const transaction = computed(() => salesStore.currentTransaction);

const canRefund = computed(() => {
  return transaction.value?.transaction_status === "completed";
});

const canCancel = computed(() => {
  return transaction.value?.transaction_status === "completed";
});

onMounted(async () => {
  try {
    await posSettings.fetchSettings();
    const transactionId = route.params.id as string;
    const { error } = await salesStore.fetchTransactionById(transactionId);
    if (error) {
      formError.value = error;
    }
    // Fetch designs for this transaction
    transactionDesigns.value = await orderDesignsStore.fetchDesignsByTransaction(transactionId);
  } catch (err) {
    console.error("Error loading transaction:", err);
    formError.value = "Failed to load transaction";
  } finally {
    loading.value = false;
  }
});

const handleRefund = async () => {
  if (!transaction.value || !refundReason.value) {
    formError.value = "Please provide a refund reason";
    return;
  }

  const { error } = await salesStore.refundTransaction(
    transaction.value.id,
    refundReason.value,
    authStore.profile?.id || ""
  );

  if (error) {
    formError.value = error;
  } else {
    showRefundModal.value = false;
    formSuccess.value = "Transaction refunded successfully";
    // Refresh transaction data
    await salesStore.fetchTransactionById(transaction.value.id);
  }
};

const handleCancel = async () => {
  if (!transaction.value || !cancelReason.value) {
    formError.value = "Please provide a cancellation reason";
    return;
  }

  const { error } = await salesStore.cancelTransaction(
    transaction.value.id,
    cancelReason.value
  );

  if (error) {
    formError.value = error;
  } else {
    showCancelModal.value = false;
    formSuccess.value = "Transaction cancelled successfully";
    // Refresh transaction data
    await salesStore.fetchTransactionById(transaction.value.id);
  }
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "completed":
      return { bg: "bg-green-100", text: "text-green-700", label: "Completed" };
    case "refunded":
      return { bg: "bg-orange-100", text: "text-orange-700", label: "Refunded" };
    case "cancelled":
      return { bg: "bg-red-100", text: "text-red-700", label: "Cancelled" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700", label: status };
  }
};

const formatDateTime = (dateStr: string) => {
  return new Date(dateStr).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const printReceipt = () => {
  if (transaction.value) {
    openReceiptWindow(transaction.value);
  }
};

const openDesignModal = (design: OrderDesign) => {
  selectedDesign.value = design;
  showDesignModal.value = true;
};

const downloadDesign = (design: OrderDesign) => {
  if (!design.thumbnail) return;
  
  const link = document.createElement("a");
  link.href = design.thumbnail;
  link.download = `design-${transaction.value?.transaction_number || "order"}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Get label for design - shows product name if product-specific, otherwise "Order Design"
const getDesignLabel = (design: OrderDesign) => {
  if (design.transaction_item_id && transaction.value?.items) {
    const item = transaction.value.items.find((i: { id: string; product_name: string }) => i.id === design.transaction_item_id);
    if (item) {
      return `${item.product_name} - Design`;
    }
  }
  return "Order Design";
};
</script>

<template>
  <div class="intro-y mt-8">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center">
        <button class="mr-4" @click="router.push({ name: 'pos_sales' })">
          <Lucide icon="ArrowLeft" class="w-5 h-5" />
        </button>
        <h2 class="text-lg font-medium">Transaction Details</h2>
      </div>
      <div class="flex gap-2">
        <Button variant="outline-secondary" @click="printReceipt">
          <Lucide icon="Printer" class="w-4 h-4 mr-2" />
          Print Receipt
        </Button>
        <Button
          v-if="canRefund"
          variant="outline-warning"
          @click="showRefundModal = true"
        >
          <Lucide icon="RotateCcw" class="w-4 h-4 mr-2" />
          Refund
        </Button>
        <Button
          v-if="canCancel"
          variant="outline-danger"
          @click="showCancelModal = true"
        >
          <Lucide icon="X" class="w-4 h-4 mr-2" />
          Cancel
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mt-5">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5">
      {{ formSuccess }}
    </Alert>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Content -->
    <div v-else-if="transaction" class="mt-5">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <!-- Transaction Info -->
        <div class="lg:col-span-2 space-y-5">
          <!-- Header Card -->
          <div class="intro-y box p-5">
            <div class="flex items-start justify-between">
              <div>
                <div class="text-2xl font-bold font-mono">
                  {{ transaction.transaction_number }}
                </div>
                <div class="text-slate-500 mt-1">
                  {{ formatDateTime(transaction.created_at) }}
                </div>
              </div>
              <span
                :class="[
                  'px-3 py-1 rounded-full text-sm font-medium',
                  getStatusBadge(transaction.transaction_status).bg,
                  getStatusBadge(transaction.transaction_status).text
                ]"
              >
                {{ getStatusBadge(transaction.transaction_status).label }}
              </span>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-200">
              <div>
                <div class="text-sm text-slate-500">Customer</div>
                <div class="font-medium">{{ transaction.customer?.company_name || "Walk-in" }}</div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Cashier</div>
                <div class="font-medium">
                  {{ transaction.cashier ? `${transaction.cashier.first_name} ${transaction.cashier.last_name}` : "-" }}
                </div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Payment Method</div>
                <div class="font-medium capitalize">{{ transaction.payment_method }}</div>
              </div>
              <div>
                <div class="text-sm text-slate-500">Payment Status</div>
                <div class="font-medium capitalize">{{ transaction.payment_status }}</div>
              </div>
            </div>

            <!-- Refund Info -->
            <div v-if="transaction.transaction_status === 'refunded'" class="mt-6 p-4 bg-orange-50 rounded-lg">
              <div class="flex items-center gap-2 text-orange-700 font-medium">
                <Lucide icon="AlertTriangle" class="w-4 h-4" />
                Refunded
              </div>
              <div class="text-sm text-orange-600 mt-1">
                Reason: {{ transaction.refund_reason }}
              </div>
              <div class="text-xs text-orange-500 mt-1">
                Refunded at: {{ transaction.refunded_at ? formatDateTime(transaction.refunded_at) : "-" }}
              </div>
            </div>

            <!-- Cancel Info -->
            <div v-if="transaction.transaction_status === 'cancelled'" class="mt-6 p-4 bg-red-50 rounded-lg">
              <div class="flex items-center gap-2 text-red-700 font-medium">
                <Lucide icon="XCircle" class="w-4 h-4" />
                Cancelled
              </div>
              <div class="text-sm text-red-600 mt-1">
                Reason: {{ transaction.notes }}
              </div>
            </div>

            <!-- Invoice Status Info -->
            <div v-if="transaction.invoice_status" class="mt-6 p-4 rounded-lg" :class="transaction.invoice_status === 'completed' ? 'bg-green-50' : 'bg-amber-50'">
              <div class="flex items-center gap-2 font-medium" :class="transaction.invoice_status === 'completed' ? 'text-green-700' : 'text-amber-700'">
                <Lucide :icon="transaction.invoice_status === 'completed' ? 'CheckCircle' : 'Clock'" class="w-4 h-4" />
                {{ transaction.invoice_status === 'completed' ? 'Invoice Created' : 'Pending Invoice' }}
              </div>
              <div v-if="transaction.invoice_status === 'completed' && transaction.invoice_notes" class="text-sm mt-2" :class="transaction.invoice_status === 'completed' ? 'text-green-600' : 'text-amber-600'">
                <strong>Invoice No.:</strong> {{ transaction.invoice_notes }}
              </div>
              <div v-if="transaction.invoice_status === 'completed' && transaction.invoice_completed_at" class="text-xs mt-1" :class="transaction.invoice_status === 'completed' ? 'text-green-500' : 'text-amber-500'">
                Confirmed at: {{ formatDateTime(transaction.invoice_completed_at) }}
              </div>
            </div>
          </div>

          <!-- Items -->
          <div class="intro-y box p-5">
            <h3 class="font-medium mb-4">Items</h3>
            <table class="w-full">
              <thead>
                <tr class="border-b border-slate-200">
                  <th class="text-left py-2 text-sm text-slate-500">Product</th>
                  <th class="text-right py-2 text-sm text-slate-500">Price</th>
                  <th class="text-right py-2 text-sm text-slate-500">Qty</th>
                  <th class="text-right py-2 text-sm text-slate-500">Discount</th>
                  <th class="text-right py-2 text-sm text-slate-500">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in transaction.items"
                  :key="item.id"
                  class="border-b border-slate-100"
                >
                  <td class="py-3">
                    <div class="font-medium">{{ item.product_name }}</div>
                    <div class="text-xs text-slate-500">{{ item.product_sku }}</div>
                  </td>
                  <td class="py-3 text-right">
                    {{ posSettings.formatCurrency(item.unit_price) }}
                  </td>
                  <td class="py-3 text-right">{{ item.quantity }}</td>
                  <td class="py-3 text-right">
                    <span v-if="item.discount_amount > 0" class="text-danger">
                      -{{ posSettings.formatCurrency(item.discount_amount) }}
                    </span>
                    <span v-else>-</span>
                  </td>
                  <td class="py-3 text-right font-medium">
                    {{ posSettings.formatCurrency(item.line_total) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Designs Section -->
          <div v-if="transactionDesigns.length > 0" class="intro-y box p-5">
            <h3 class="font-medium mb-4 flex items-center">
              <Lucide icon="Palette" class="w-5 h-5 mr-2" />
              Designs
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div
                v-for="design in transactionDesigns"
                :key="design.id"
                class="border border-slate-200 rounded-lg overflow-hidden"
              >
                <!-- Design Label -->
                <div class="px-3 py-2 bg-slate-100 border-b border-slate-200">
                  <span class="font-medium text-sm">
                    {{ getDesignLabel(design) }}
                  </span>
                </div>
                <div 
                  v-if="design.thumbnail"
                  class="bg-white p-2 cursor-pointer hover:bg-slate-50 transition-colors"
                  @click="openDesignModal(design)"
                >
                  <img 
                    :src="design.thumbnail" 
                    alt="Design preview" 
                    class="w-full h-32 object-contain"
                  />
                </div>
                <div class="p-3 flex items-center justify-between bg-slate-50">
                  <span class="text-xs text-slate-500">
                    {{ new Date(design.created_at).toLocaleString("en-MY", { 
                      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" 
                    }) }}
                  </span>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      class="text-primary hover:text-primary/80 text-sm flex items-center"
                      @click="openDesignModal(design)"
                    >
                      <Lucide icon="Eye" class="w-4 h-4 mr-1" />
                      View
                    </button>
                    <button
                      type="button"
                      class="text-slate-600 hover:text-slate-800 text-sm flex items-center"
                      @click="downloadDesign(design)"
                    >
                      <Lucide icon="Download" class="w-4 h-4 mr-1" />
                      Download
                    </button>
                  </div>
                </div>
                <div v-if="design.notes" class="px-3 pb-3 text-sm text-slate-600">
                  {{ design.notes }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Summary -->
        <div class="space-y-5">
          <div class="intro-y box p-5">
            <h3 class="font-medium mb-4">Summary</h3>
            <div class="space-y-3">
              <div class="flex justify-between">
                <span class="text-slate-500">Subtotal</span>
                <span>{{ posSettings.formatCurrency(transaction.subtotal) }}</span>
              </div>
              <div v-if="transaction.discount_amount > 0" class="flex justify-between text-danger">
                <span>Discount</span>
                <span>-{{ posSettings.formatCurrency(transaction.discount_amount) }}</span>
              </div>
              <div v-if="transaction.tax_amount > 0" class="flex justify-between">
                <span class="text-slate-500">Tax ({{ transaction.tax_rate }}%)</span>
                <span>{{ posSettings.formatCurrency(transaction.tax_amount) }}</span>
              </div>
              <div class="flex justify-between text-lg font-bold pt-3 border-t border-slate-200">
                <span>Total</span>
                <span class="text-primary">{{ posSettings.formatCurrency(transaction.total_amount) }}</span>
              </div>
            </div>
          </div>

          <div class="intro-y box p-5">
            <h3 class="font-medium mb-4">Payment</h3>
            <div class="space-y-3">
              <div class="flex justify-between">
                <span class="text-slate-500">Amount Paid</span>
                <span>{{ posSettings.formatCurrency(transaction.amount_paid) }}</span>
              </div>
              <div v-if="transaction.change_amount > 0" class="flex justify-between">
                <span class="text-slate-500">Change</span>
                <span>{{ posSettings.formatCurrency(transaction.change_amount) }}</span>
              </div>
            </div>

            <!-- Payment Records -->
            <div v-if="transaction.payments && transaction.payments.length > 0" class="mt-4 pt-4 border-t border-slate-200">
              <div class="text-sm text-slate-500 mb-2">Payment Records</div>
              <div
                v-for="payment in transaction.payments"
                :key="payment.id"
                class="flex justify-between text-sm py-1"
              >
                <span class="capitalize">{{ payment.payment_method }}</span>
                <span>{{ posSettings.formatCurrency(payment.amount) }}</span>
              </div>
            </div>
          </div>

          <div v-if="transaction.notes" class="intro-y box p-5">
            <h3 class="font-medium mb-2">Notes</h3>
            <p class="text-slate-600 text-sm">{{ transaction.notes }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Refund Modal -->
    <Dialog :open="showRefundModal" @close="showRefundModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <div class="text-center">
          <Lucide icon="RotateCcw" class="w-16 h-16 mx-auto text-warning" />
          <Dialog.Title class="text-lg font-medium mt-4">Refund Transaction?</Dialog.Title>
          <Dialog.Description class="mt-2">
            <p class="text-slate-500 mb-4">
              This will mark the transaction as refunded. Please provide a reason.
            </p>
            <FormTextarea
              v-model="refundReason"
              placeholder="Reason for refund..."
              rows="3"
            />
          </Dialog.Description>
          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showRefundModal = false">
              Cancel
            </Button>
            <Button variant="warning" @click="handleRefund" :disabled="!refundReason">
              Confirm Refund
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Cancel Modal -->
    <Dialog :open="showCancelModal" @close="showCancelModal = false">
      <Dialog.Panel class="w-full max-w-md">
        <div class="text-center">
          <Lucide icon="XCircle" class="w-16 h-16 mx-auto text-danger" />
          <Dialog.Title class="text-lg font-medium mt-4">Cancel Transaction?</Dialog.Title>
          <Dialog.Description class="mt-2">
            <p class="text-slate-500 mb-4">
              This will mark the transaction as cancelled. Please provide a reason.
            </p>
            <FormTextarea
              v-model="cancelReason"
              placeholder="Reason for cancellation..."
              rows="3"
            />
          </Dialog.Description>
          <Dialog.Footer class="flex justify-center gap-3 mt-6">
            <Button variant="outline-secondary" @click="showCancelModal = false">
              Cancel
            </Button>
            <Button variant="danger" @click="handleCancel" :disabled="!cancelReason">
              Confirm Cancellation
            </Button>
          </Dialog.Footer>
        </div>
      </Dialog.Panel>
    </Dialog>

    <!-- Design View Modal -->
    <Dialog :open="showDesignModal" @close="showDesignModal = false">
      <Dialog.Panel class="w-full max-w-4xl">
        <Dialog.Title class="flex items-center justify-between">
          <span class="flex items-center">
            <Lucide icon="Palette" class="w-5 h-5 mr-2" />
            {{ selectedDesign ? getDesignLabel(selectedDesign) : 'Design' }}
          </span>
          <button 
            type="button" 
            class="text-slate-400 hover:text-slate-600"
            @click="showDesignModal = false"
          >
            <Lucide icon="X" class="w-5 h-5" />
          </button>
        </Dialog.Title>
        <Dialog.Description class="mt-4">
          <div v-if="selectedDesign?.thumbnail" class="bg-slate-100 p-4 rounded-lg">
            <img 
              :src="selectedDesign.thumbnail" 
              alt="Design preview" 
              class="w-full max-h-[60vh] object-contain bg-white rounded shadow"
            />
          </div>
          <div v-if="selectedDesign?.notes" class="mt-4 p-3 bg-slate-50 rounded-lg">
            <div class="text-sm text-slate-500 mb-1">Notes</div>
            <div class="text-slate-700">{{ selectedDesign.notes }}</div>
          </div>
        </Dialog.Description>
        <Dialog.Footer class="flex justify-end gap-2 mt-4">
          <Button 
            variant="outline-secondary" 
            @click="selectedDesign && downloadDesign(selectedDesign)"
          >
            <Lucide icon="Download" class="w-4 h-4 mr-2" />
            Download
          </Button>
          <Button variant="primary" @click="showDesignModal = false">
            Close
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
