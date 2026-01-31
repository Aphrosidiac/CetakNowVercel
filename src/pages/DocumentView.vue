<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useDocumentsStore, type DocumentType, type DocumentStatus } from "@/stores/documents";
import { supabase } from "@/lib/supabase";
import Button from "@/components/Base/Button";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";

const route = useRoute();
const router = useRouter();
const documentsStore = useDocumentsStore();

const documentId = computed(() => route.params.id as string);
const documentType = computed<DocumentType>(() => route.meta.documentType as DocumentType);

const showPaymentModal = ref(false);
const paymentAmount = ref(0);
const paymentMethod = ref("bank_transfer");
const paymentReference = ref("");
const paymentNotes = ref("");

const formSuccess = ref("");
const formError = ref("");

// Document settings from Document Configuration
interface DocumentSettings {
  template: "standard" | "minimalist" | "modern";
  template_color: string;
  document_label: string;
  footer_notes: string;
  document_size: "A5" | "A4" | "A3";
}

const documentSettings = ref<DocumentSettings>({
  template: "standard",
  template_color: "#1e40af",
  document_label: "",
  footer_notes: "",
  document_size: "A4",
});

// Paper size dimensions in pixels (96 DPI)
const paperSizes = {
  A5: { width: 559, height: 794, widthMm: 148, heightMm: 210 },
  A4: { width: 794, height: 1123, widthMm: 210, heightMm: 297 },
  A3: { width: 1123, height: 1587, widthMm: 297, heightMm: 420 },
};

const currentPaperSize = computed(() => paperSizes[documentSettings.value.document_size] || paperSizes.A4);

const fetchDocumentSettings = async () => {
  try {
    const { data } = await supabase
      .from("document_settings")
      .select("template, template_color, document_label, footer_notes, document_size")
      .eq("document_type", documentType.value)
      .single();
    
    if (data) {
      documentSettings.value = {
        template: data.template || "standard",
        template_color: data.template_color || "#1e40af",
        document_label: data.document_label || "",
        footer_notes: data.footer_notes || "",
        document_size: data.document_size || "A4",
      };
    }
  } catch (err) {
    // Failed to fetch document settings - using defaults
  }
};

// Computed document label (use custom or default)
const displayLabel = computed(() => {
  if (documentSettings.value.document_label) {
    return documentSettings.value.document_label;
  }
  return documentsStore.getDocumentTypeLabel(documentType.value);
});

// Payment receipts for this document
interface PaymentReceipt {
  id: string;
  receipt_number: string;
  amount: number;
  payment_method: string;
  reference_number: string | null;
  created_at: string;
}
const paymentReceipts = ref<PaymentReceipt[]>([]);

const fetchPaymentReceipts = async () => {
  // Use the actual document UUID from the store, not the URL param
  const docId = documentsStore.currentDocument?.id;
  if (!docId) return;
  
  try {
    const { data } = await supabase
      .from("payments")
      .select("id, receipt_number, amount, payment_method, reference_number, created_at")
      .eq("document_id", docId)
      .order("created_at", { ascending: true });
    
    if (data) {
      paymentReceipts.value = data;
    }
  } catch (err) {
    console.error("Failed to fetch payment receipts:", err);
  }
};

// Navigate to receipt page
const goToReceipt = (receiptId: string) => {
  router.push(`/receipts/${receiptId}`);
};

onMounted(async () => {
  await documentsStore.fetchCompanySettings();
  await documentsStore.getDocument(documentId.value);
  await fetchDocumentSettings();
  await fetchPaymentReceipts();
});

const doc = computed(() => documentsStore.currentDocument);
const company = computed(() => documentsStore.companySettings);

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(amount);
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const handlePrint = () => {
  // Set print page size based on document settings
  const sizeMap: Record<string, string> = {
    'A5': 'A5 portrait',
    'A4': 'A4 portrait',
    'A3': 'A3 portrait',
  };
  
  // Create dynamic style for print
  const style = document.createElement('style');
  style.id = 'print-page-size';
  style.textContent = `@page { size: ${sizeMap[documentSettings.value.document_size] || 'A4 portrait'}; margin: 10mm; }`;
  
  // Remove existing print style if any
  const existing = document.getElementById('print-page-size');
  if (existing) existing.remove();
  
  document.head.appendChild(style);
  window.print();
};

const handleStatusChange = async (status: DocumentStatus) => {
  if (!doc.value) return;
  
  const { error } = await documentsStore.updateDocumentStatus(doc.value.id, status);
  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Status updated!";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleAddPayment = async () => {
  if (!doc.value || paymentAmount.value <= 0) return;

  const { error } = await documentsStore.addPayment(
    doc.value.id,
    paymentAmount.value,
    paymentMethod.value,
    paymentReference.value,
    paymentNotes.value
  );

  if (error) {
    formError.value = error;
  } else {
    formSuccess.value = "Payment recorded!";
    showPaymentModal.value = false;
    paymentAmount.value = 0;
    paymentReference.value = "";
    paymentNotes.value = "";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const handleConvert = async (targetType: DocumentType) => {
  if (!doc.value) return;
  
  const { data, error } = await documentsStore.convertDocument(doc.value.id, targetType);
  if (error) {
    formError.value = error;
  } else if (data) {
    // Use document_number for URL
    router.push({ name: `${targetType}-view`, params: { id: data.document_number } });
  }
};

const goBack = () => {
  router.push({ name: `${documentType.value}s` });
};

const editDocument = () => {
  // Use document_number for URL
  const docNumber = doc.value?.document_number || documentId.value;
  router.push({ name: `${documentType.value}-edit`, params: { id: docNumber } });
};

const balanceDue = computed(() => {
  if (!doc.value) return 0;
  return doc.value.total_amount - doc.value.paid_amount;
});

// PDF Download
const documentRef = ref<HTMLElement | null>(null);
const isGeneratingPdf = ref(false);

const downloadPDF = async () => {
  const html2canvas = (await import("html2canvas")).default;
  const { jsPDF } = await import("jspdf");
  
  isGeneratingPdf.value = true;
  
  const element = documentRef.value;
  if (!element) {
    isGeneratingPdf.value = false;
    return;
  }

  // Get document size settings - dimensions in mm and pixels (96 DPI)
  const sizeConfig: Record<string, { width: number; height: number; format: string; pxWidth: number; pxHeight: number }> = {
    'A5': { width: 148, height: 210, format: 'a5', pxWidth: 559, pxHeight: 794 },
    'A4': { width: 210, height: 297, format: 'a4', pxWidth: 794, pxHeight: 1123 },
    'A3': { width: 297, height: 420, format: 'a3', pxWidth: 1123, pxHeight: 1587 },
  };
  const size = sizeConfig[documentSettings.value.document_size] || sizeConfig['A4'];

  // Clone the element and set it to exact paper size for capture
  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.width = size.pxWidth + 'px';
  clone.style.minHeight = size.pxHeight + 'px';
  clone.style.position = 'absolute';
  clone.style.left = '-9999px';
  clone.style.top = '0';
  clone.style.backgroundColor = '#ffffff';
  clone.style.padding = '40px';
  clone.style.boxSizing = 'border-box';
  document.body.appendChild(clone);

  // Wait for styles to apply
  await new Promise(resolve => setTimeout(resolve, 200));

  try {
    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: size.pxWidth,
      windowWidth: size.pxWidth,
    });

    const imgWidth = size.width;
    const pageHeight = size.height;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: size.format,
    });

    const imgData = canvas.toDataURL("image/png", 1.0);
    
    // Add image to PDF, fitting to page
    pdf.addImage(imgData, "PNG", 0, 0, imgWidth, Math.min(imgHeight, pageHeight));

    // If content is longer than one page, add more pages
    let heightLeft = imgHeight - pageHeight;
    let position = -pageHeight;
    
    while (heightLeft > 0) {
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      position -= pageHeight;
    }

    const filename = `${displayLabel.value}_${doc.value?.document_number || 'document'}.pdf`;
    pdf.save(filename);
  } finally {
    // Clean up cloned element
    document.body.removeChild(clone);
    isGeneratingPdf.value = false;
  }
};
</script>

<template>
  <div class="mt-8">
    <!-- Header Actions (hidden in print) -->
    <div class="flex flex-col sm:flex-row items-center print:hidden">
      <div class="flex items-center mr-auto">
        <button @click="goBack" class="mr-3 text-slate-500 hover:text-slate-700">
          <Lucide icon="ArrowLeft" class="w-5 h-5" />
        </button>
        <h2 class="text-lg font-medium">
          {{ documentsStore.getDocumentTypeLabel(documentType) }} Details
        </h2>
      </div>
      <div class="flex gap-2 mt-4 sm:mt-0">
        <Button variant="outline-secondary" @click="downloadPDF" :disabled="isGeneratingPdf">
          <Lucide :icon="isGeneratingPdf ? 'Loader2' : 'Download'" :class="['w-4 h-4 mr-2', isGeneratingPdf ? 'animate-spin' : '']" />
          {{ isGeneratingPdf ? 'Generating...' : 'PDF' }}
        </Button>
        <Button variant="outline-secondary" @click="handlePrint">
          <Lucide icon="Printer" class="w-4 h-4 mr-2" />
          Print
        </Button>
        <Button variant="outline-secondary" @click="editDocument">
          <Lucide icon="Pencil" class="w-4 h-4 mr-2" />
          Edit
        </Button>
        <template v-if="documentType === 'quotation' && doc?.status === 'approved'">
          <Button variant="primary" @click="handleConvert('invoice')">
            <Lucide icon="FileText" class="w-4 h-4 mr-2" />
            Convert to Invoice
          </Button>
        </template>
        <template v-if="documentType === 'invoice' && doc?.status !== 'paid'">
          <Button variant="success" @click="showPaymentModal = true">
            <Lucide icon="DollarSign" class="w-4 h-4 mr-2" />
            Record Payment
          </Button>
        </template>
        <template v-if="documentType === 'invoice' && doc?.status === 'paid'">
          <Button variant="primary" @click="handleConvert('receipt')">
            <Lucide icon="Receipt" class="w-4 h-4 mr-2" />
            Generate Receipt
          </Button>
          <Button variant="outline-primary" @click="handleConvert('delivery_order')">
            <Lucide icon="Truck" class="w-4 h-4 mr-2" />
            Create DO
          </Button>
        </template>
      </div>
    </div>

    <!-- Alerts -->
    <Alert v-if="formSuccess" variant="soft-success" class="mt-5 flex items-center print:hidden">
      <Lucide icon="CheckCircle" class="w-6 h-6 mr-2" />
      {{ formSuccess }}
    </Alert>
    <Alert v-if="formError" variant="soft-danger" class="mt-5 flex items-center print:hidden">
      <Lucide icon="AlertCircle" class="w-6 h-6 mr-2" />
      {{ formError }}
    </Alert>

    <!-- Loading -->
    <div v-if="documentsStore.loading" class="box mt-5 p-20 text-center">
      <Lucide icon="Loader2" class="w-10 h-10 mx-auto animate-spin text-primary" />
      <p class="mt-3 text-slate-500">Loading document...</p>
    </div>

    <!-- Document Container with Paper Size -->
    <div v-else-if="doc" class="mt-5 flex justify-center print:block">
      <div 
        ref="documentRef" 
        class="bg-white shadow-lg print:shadow-none print:border-0 overflow-hidden"
        :style="{ 
          width: '100%',
          maxWidth: currentPaperSize.width + 'px',
        }"
      >
        <!-- ==================== STANDARD TEMPLATE ==================== -->
        <!-- Matches DocumentSettings preview exactly -->
        <template v-if="documentSettings.template === 'standard'">
          <div class="p-8">
            <!-- Header with border -->
            <div class="border-b-4 pb-6 mb-6" :style="{ borderColor: documentSettings.template_color }">
              <div class="flex justify-between items-start">
                <!-- Logo -->
                <img 
                  v-if="company?.logo_url" 
                  :src="company.logo_url" 
                  alt="Logo" 
                  class="max-w-48 max-h-24 object-contain mt-8"
                />
                <div v-else class="w-24 h-24 bg-slate-200 rounded flex items-center justify-center text-slate-400 text-sm">LOGO</div>
                <!-- Title -->
                <div class="text-right">
                  <h1 class="text-4xl font-bold uppercase tracking-wide" :style="{ color: documentSettings.template_color }">
                    {{ displayLabel }}
                  </h1>
                  <p class="text-xl font-mono mt-2">{{ doc.document_number }}</p>
                  <p class="text-sm text-slate-500 mt-1">Date: {{ formatDate(doc.issue_date) }}</p>
                  <p v-if="doc.due_date" class="text-sm text-slate-500">Due: {{ formatDate(doc.due_date) }}</p>
                </div>
              </div>
            </div>

            <!-- From / To -->
            <div class="grid grid-cols-2 gap-8 mb-8">
              <div>
                <p class="text-xs text-slate-400 uppercase font-semibold mb-1">From</p>
                <p class="text-base font-semibold">{{ company?.company_name }}</p>
                <p v-if="company?.address" class="text-sm text-slate-600 whitespace-pre-line">{{ company?.address }}</p>
                <p v-if="company?.city" class="text-sm text-slate-600">{{ company?.city }}, {{ company?.state }} {{ company?.postal_code }}</p>
                <p v-if="company?.phone" class="text-sm text-slate-600">{{ company?.phone }}</p>
                <p v-if="company?.email" class="text-sm text-slate-600">{{ company?.email }}</p>
                <p v-if="company?.sst_number" class="text-sm text-slate-600">SST No: {{ company?.sst_number }}</p>
              </div>
              <div>
                <p class="text-xs text-slate-400 uppercase font-semibold mb-1">To</p>
                <p class="text-base font-semibold">{{ doc.customer?.company_name || 'Walk-in Customer' }}</p>
                <p v-if="doc.customer?.contact_person" class="text-sm text-slate-600">{{ doc.customer.contact_person }}</p>
                <p v-if="doc.customer?.address" class="text-sm text-slate-600">{{ doc.customer.address }}</p>
                <p v-if="doc.customer?.city" class="text-sm text-slate-600">{{ doc.customer.city }}, {{ doc.customer.state }} {{ doc.customer.postal_code }}</p>
              </div>
            </div>

            <!-- Items Table -->
            <table class="w-full mb-8">
              <thead>
                <tr :style="{ backgroundColor: documentSettings.template_color }">
                  <th class="text-left text-white py-3 px-2 text-sm w-12">No.</th>
                  <th class="text-left text-white py-3 px-2 text-sm">Description</th>
                  <th class="text-center text-white py-3 px-2 text-sm w-16">Qty</th>
                  <th class="text-right text-white py-3 px-2 text-sm w-20">U/Price</th>
                  <th class="text-right text-white py-3 px-2 text-sm w-20">Amt</th>
                  <th class="text-right text-white py-3 px-2 text-sm w-16">Disc</th>
                  <th class="text-right text-white py-3 px-2 text-sm w-16">Tax</th>
                </tr>
              </thead>
              <tbody class="text-sm">
                <tr v-for="(item, index) in doc.items" :key="item.id" class="border-b">
                  <td class="py-3 px-2">{{ index + 1 }}</td>
                  <td class="py-3 px-2 whitespace-pre-line">{{ item.description }}</td>
                  <td class="text-center py-3 px-2">{{ item.quantity }}</td>
                  <td class="text-right py-3 px-2">{{ formatCurrency(item.unit_price) }}</td>
                  <td class="text-right py-3 px-2">{{ formatCurrency(item.subtotal || item.quantity * item.unit_price) }}</td>
                  <td class="text-right py-3 px-2">{{ item.discount_percent > 0 ? item.discount_percent + '%' : '0.00' }}</td>
                  <td class="text-right py-3 px-2">{{ item.tax_rate > 0 ? item.tax_rate + '%' : '0.00' }}</td>
                </tr>
              </tbody>
            </table>

            <!-- Totals -->
            <div class="flex justify-end mb-8">
              <div class="w-72">
                <div class="flex justify-between py-2 text-sm border-b"><span>Subtotal</span><span>{{ formatCurrency(doc.subtotal) }}</span></div>
                <div class="flex justify-between py-2 text-sm border-b"><span>Tax</span><span>{{ formatCurrency(doc.tax_amount) }}</span></div>
                <div v-if="doc.discount_amount > 0" class="flex justify-between py-2 text-sm border-b"><span>Discount</span><span class="text-danger">-{{ formatCurrency(doc.discount_amount) }}</span></div>
                <div class="flex justify-between py-3 text-lg font-bold" :style="{ color: documentSettings.template_color }"><span>Total</span><span>{{ formatCurrency(doc.total_amount) }}</span></div>
                <!-- Payment Receipts -->
                <template v-if="documentType === 'invoice' && paymentReceipts.length > 0">
                  <div 
                    v-for="receipt in paymentReceipts" 
                    :key="receipt.id" 
                    class="flex justify-between py-2 text-sm border-t"
                  >
                    <span>
                      <a 
                        @click.prevent="goToReceipt(receipt.id)" 
                        class="text-primary hover:underline cursor-pointer print:text-black print:no-underline"
                      >
                        Payment ({{ receipt.receipt_number }})
                      </a>
                    </span>
                    <span class="text-success">-{{ formatCurrency(receipt.amount) }}</span>
                  </div>
                  <div class="flex justify-between py-2 font-bold border-t"><span>Balance</span><span :class="balanceDue > 0 ? 'text-danger' : 'text-success'">{{ formatCurrency(balanceDue) }}</span></div>
                </template>
              </div>
            </div>

            <!-- Bank & Notes -->
            <div class="grid grid-cols-2 gap-8 mb-6" v-if="company?.bank_name || doc.notes || doc.terms">
              <div>
                <template v-if="company?.bank_name && (documentType === 'invoice' || documentType === 'quotation')">
                  <p class="text-sm font-medium text-slate-500 mb-1">Payment Details</p>
                  <p class="text-sm">{{ company.bank_name }}</p>
                  <p class="text-sm">{{ company.bank_account_name }} - {{ company.bank_account_number }}</p>
                </template>
                <div v-if="doc.notes" class="mt-3">
                  <p class="text-sm font-medium text-slate-500 mb-1">Notes</p>
                  <p class="text-sm whitespace-pre-line">{{ doc.notes }}</p>
                </div>
              </div>
              <div class="text-right">
                <p v-if="doc.terms" class="text-sm text-slate-500 whitespace-pre-line">{{ doc.terms }}</p>
              </div>
            </div>

            <!-- Footer Notes -->
            <div v-if="documentSettings.footer_notes" class="border-t pt-4 text-center text-sm text-slate-500">
              {{ documentSettings.footer_notes }}
            </div>
          </div>
        </template>

        <!-- ==================== MINIMALIST TEMPLATE ==================== -->
        <!-- Matches DocumentSettings preview exactly -->
        <template v-else-if="documentSettings.template === 'minimalist'">
          <div class="p-10">
            <!-- Header -->
            <div class="mb-10">
              <div class="flex justify-between items-start">
                <img 
                  v-if="company?.logo_url" 
                  :src="company.logo_url" 
                  alt="Logo" 
                  class="max-w-48 max-h-24 object-contain mt-8"
                />
                <div v-else class="w-16 h-16 bg-slate-100 rounded flex items-center justify-center text-slate-400 text-xs">LOGO</div>
                <div class="text-right">
                  <h1 class="text-3xl font-light uppercase tracking-widest" :style="{ color: documentSettings.template_color }">
                    {{ displayLabel }}
                  </h1>
                  <p class="font-mono text-base mt-2 text-slate-600">{{ doc.document_number }}</p>
                </div>
              </div>
            </div>

            <!-- Dates -->
            <div class="flex justify-between text-sm mb-10 pb-6 border-b border-slate-100">
              <span><span class="text-slate-400">Date:</span> {{ formatDate(doc.issue_date) }}</span>
              <span v-if="doc.due_date"><span class="text-slate-400">Due:</span> {{ formatDate(doc.due_date) }}</span>
            </div>

            <!-- From / To -->
            <div class="grid grid-cols-2 gap-12 mb-10">
              <div>
                <p class="text-xs text-slate-400 uppercase tracking-wide mb-2">From</p>
                <p class="text-base font-medium">{{ company?.company_name }}</p>
                <p v-if="company?.address" class="text-sm text-slate-500 whitespace-pre-line">{{ company?.address }}</p>
                <p v-if="company?.city" class="text-sm text-slate-500">{{ company?.city }}, {{ company?.state }}</p>
                <p v-if="company?.phone" class="text-sm text-slate-500">{{ company?.phone }}</p>
                <p v-if="company?.email" class="text-sm text-slate-500">{{ company?.email }}</p>
              </div>
              <div>
                <p class="text-xs text-slate-400 uppercase tracking-wide mb-2">Bill To</p>
                <p class="text-base font-medium">{{ doc.customer?.company_name || 'Walk-in Customer' }}</p>
                <p v-if="doc.customer?.address" class="text-sm text-slate-500">{{ doc.customer.address }}</p>
                <p v-if="doc.customer?.city" class="text-sm text-slate-500">{{ doc.customer.city }}, {{ doc.customer.state }}</p>
              </div>
            </div>

            <!-- Items -->
            <div class="mb-10">
              <div class="flex text-xs text-slate-400 uppercase tracking-wide pb-3 border-b border-slate-100">
                <div class="w-10">No.</div>
                <div class="flex-1">Description</div>
                <div class="w-14 text-center">Qty</div>
                <div class="w-20 text-right">U/Price</div>
                <div class="w-20 text-right">Amt</div>
                <div class="w-14 text-right">Disc</div>
                <div class="w-14 text-right">Tax</div>
              </div>
              <div v-for="(item, index) in doc.items" :key="item.id" class="flex py-4 text-sm border-b border-slate-50">
                <div class="w-10">{{ index + 1 }}</div>
                <div class="flex-1 whitespace-pre-line">{{ item.description }}</div>
                <div class="w-14 text-center">{{ item.quantity }}</div>
                <div class="w-20 text-right text-slate-600">{{ formatCurrency(item.unit_price) }}</div>
                <div class="w-20 text-right">{{ formatCurrency(item.subtotal || item.quantity * item.unit_price) }}</div>
                <div class="w-14 text-right text-slate-500">{{ item.discount_percent > 0 ? item.discount_percent + '%' : '0.00' }}</div>
                <div class="w-14 text-right text-slate-500">{{ item.tax_rate > 0 ? item.tax_rate + '%' : '0.00' }}</div>
              </div>
            </div>

            <!-- Total -->
            <div class="flex justify-end">
              <div class="text-right">
                <p class="text-sm text-slate-400 mb-1">Total Amount</p>
                <p class="text-4xl font-light" :style="{ color: documentSettings.template_color }">{{ formatCurrency(doc.total_amount) }}</p>
                <!-- Payment Receipts -->
                <template v-if="documentType === 'invoice' && paymentReceipts.length > 0">
                  <div v-for="receipt in paymentReceipts" :key="receipt.id" class="text-sm mt-2">
                    <a 
                      @click.prevent="goToReceipt(receipt.id)" 
                      class="text-primary hover:underline cursor-pointer print:text-black print:no-underline"
                    >
                      Payment ({{ receipt.receipt_number }})
                    </a>
                    <span class="text-success ml-2">-{{ formatCurrency(receipt.amount) }}</span>
                  </div>
                  <p class="text-lg font-medium mt-2"><span class="text-slate-500">Balance:</span> <span :class="balanceDue > 0 ? 'text-danger' : 'text-success'">{{ formatCurrency(balanceDue) }}</span></p>
                </template>
              </div>
            </div>

            <!-- Bank & Notes -->
            <div class="mt-10" v-if="company?.bank_name || doc.notes || doc.terms">
              <template v-if="company?.bank_name && (documentType === 'invoice' || documentType === 'quotation')">
                <p class="text-xs text-slate-400 uppercase mb-2">Payment Details</p>
                <p class="text-sm">{{ company.bank_name }} · {{ company.bank_account_number }}</p>
              </template>
              <p v-if="doc.notes" class="text-sm text-slate-500 mt-4 whitespace-pre-line">{{ doc.notes }}</p>
              <p v-if="doc.terms" class="text-sm text-slate-400 mt-2 whitespace-pre-line">{{ doc.terms }}</p>
            </div>

            <!-- Footer Notes -->
            <div v-if="documentSettings.footer_notes" class="mt-16 text-center text-sm text-slate-400">
              {{ documentSettings.footer_notes }}
            </div>
          </div>
        </template>

        <!-- ==================== MODERN TEMPLATE ==================== -->
        <!-- Matches DocumentSettings preview exactly -->
        <template v-else-if="documentSettings.template === 'modern'">
          <div class="p-8">
            <!-- Header with accent bar -->
            <div class="relative mb-8">
              <div class="absolute top-0 left-0 w-2 h-full rounded" :style="{ backgroundColor: documentSettings.template_color }"></div>
              <div class="pl-6">
                <div class="flex justify-between items-center">
                  <div>
                    <h1 class="text-5xl font-bold" :style="{ color: documentSettings.template_color }">{{ displayLabel }}</h1>
                    <p class="text-slate-500 text-lg mt-1">{{ doc.document_number }}</p>
                  </div>
                  <img 
                    v-if="company?.logo_url" 
                    :src="company.logo_url" 
                    alt="Logo" 
                    class="max-w-48 max-h-24 object-contain rounded-xl mt-8"
                  />
                  <div 
                    v-else 
                    class="w-24 h-24 rounded-xl flex items-center justify-center text-slate-400 text-sm"
                    :style="{ backgroundColor: documentSettings.template_color + '15' }"
                  >
                    LOGO
                  </div>
                </div>
              </div>
            </div>

            <!-- Info Cards -->
            <div class="grid grid-cols-3 gap-4 mb-8">
              <div class="p-4 rounded-lg" :style="{ backgroundColor: documentSettings.template_color + '10' }">
                <p class="text-xs font-semibold uppercase" :style="{ color: documentSettings.template_color }">Issue Date</p>
                <p class="text-base font-medium mt-1">{{ formatDate(doc.issue_date) }}</p>
              </div>
              <div class="p-4 rounded-lg" :style="{ backgroundColor: documentSettings.template_color + '10' }">
                <p class="text-xs font-semibold uppercase" :style="{ color: documentSettings.template_color }">Due Date</p>
                <p class="text-base font-medium mt-1">{{ doc.due_date ? formatDate(doc.due_date) : '-' }}</p>
              </div>
              <div class="p-4 rounded-lg" :style="{ backgroundColor: documentSettings.template_color + '10' }">
                <p class="text-xs font-semibold uppercase" :style="{ color: documentSettings.template_color }">Amount Due</p>
                <p class="text-xl font-bold mt-1" :style="{ color: documentSettings.template_color }">{{ formatCurrency(doc.total_amount) }}</p>
              </div>
            </div>

            <!-- From / To Cards -->
            <div class="grid grid-cols-2 gap-6 mb-8">
              <div class="p-5 bg-slate-50 rounded-lg">
                <p class="text-xs font-bold uppercase tracking-wide mb-2" :style="{ color: documentSettings.template_color }">From</p>
                <p class="text-base font-semibold">{{ company?.company_name }}</p>
                <p v-if="company?.address" class="text-sm text-slate-600 mt-1 whitespace-pre-line">{{ company?.address }}</p>
                <p v-if="company?.city" class="text-sm text-slate-600">{{ company?.city }}, {{ company?.state }}</p>
                <p v-if="company?.phone" class="text-sm text-slate-600">{{ company?.phone }}</p>
                <p v-if="company?.email" class="text-sm text-slate-600">{{ company?.email }}</p>
              </div>
              <div class="p-5 bg-slate-50 rounded-lg">
                <p class="text-xs font-bold uppercase tracking-wide mb-2" :style="{ color: documentSettings.template_color }">Bill To</p>
                <p class="text-base font-semibold">{{ doc.customer?.company_name || 'Walk-in Customer' }}</p>
                <p v-if="doc.customer?.address" class="text-sm text-slate-600 mt-1">{{ doc.customer.address }}</p>
              </div>
            </div>

            <!-- Items Table -->
            <div class="rounded-lg overflow-hidden mb-8">
              <table class="w-full">
                <thead>
                  <tr :style="{ backgroundColor: documentSettings.template_color }">
                    <th class="text-left text-white py-4 px-3 text-sm font-semibold w-10">No.</th>
                    <th class="text-left text-white py-4 px-3 text-sm font-semibold">Description</th>
                    <th class="text-center text-white py-4 px-3 text-sm font-semibold w-14">Qty</th>
                    <th class="text-right text-white py-4 px-3 text-sm font-semibold w-20">U/Price</th>
                    <th class="text-right text-white py-4 px-3 text-sm font-semibold w-20">Amt</th>
                    <th class="text-right text-white py-4 px-3 text-sm font-semibold w-14">Disc</th>
                    <th class="text-right text-white py-4 px-3 text-sm font-semibold w-14">Tax</th>
                  </tr>
                </thead>
                <tbody class="bg-slate-50 text-sm">
                  <tr v-for="(item, index) in doc.items" :key="item.id">
                    <td class="py-4 px-3">{{ index + 1 }}</td>
                    <td class="py-4 px-3 font-medium whitespace-pre-line">{{ item.description }}</td>
                    <td class="text-center py-4 px-3">{{ item.quantity }}</td>
                    <td class="text-right py-4 px-3">{{ formatCurrency(item.unit_price) }}</td>
                    <td class="text-right py-4 px-3 font-semibold">{{ formatCurrency(item.subtotal || item.quantity * item.unit_price) }}</td>
                    <td class="text-right py-4 px-3 text-slate-500">{{ item.discount_percent > 0 ? item.discount_percent + '%' : '0.00' }}</td>
                    <td class="text-right py-4 px-3 text-slate-500">{{ item.tax_rate > 0 ? item.tax_rate + '%' : '0.00' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Totals Card -->
            <div class="flex justify-end mb-8">
              <div class="w-80 p-5 rounded-lg" :style="{ backgroundColor: documentSettings.template_color + '10' }">
                <div class="flex justify-between py-2 text-sm"><span class="text-slate-600">Subtotal</span><span class="font-medium">{{ formatCurrency(doc.subtotal) }}</span></div>
                <div class="flex justify-between py-2 text-sm"><span class="text-slate-600">Tax</span><span class="font-medium">{{ formatCurrency(doc.tax_amount) }}</span></div>
                <div v-if="doc.discount_amount > 0" class="flex justify-between py-2 text-sm"><span class="text-slate-600">Discount</span><span class="font-medium text-danger">-{{ formatCurrency(doc.discount_amount) }}</span></div>
                <div class="flex justify-between py-3 mt-2 border-t-2 text-lg font-bold" :style="{ borderColor: documentSettings.template_color }">
                  <span>Total</span>
                  <span :style="{ color: documentSettings.template_color }">{{ formatCurrency(doc.total_amount) }}</span>
                </div>
                <!-- Payment Receipts -->
                <template v-if="documentType === 'invoice' && paymentReceipts.length > 0">
                  <div 
                    v-for="receipt in paymentReceipts" 
                    :key="receipt.id" 
                    class="flex justify-between py-2 text-sm border-t border-slate-200 mt-2"
                  >
                    <a 
                      @click.prevent="goToReceipt(receipt.id)" 
                      class="text-primary hover:underline cursor-pointer print:text-black print:no-underline"
                    >
                      Payment ({{ receipt.receipt_number }})
                    </a>
                    <span class="text-success">-{{ formatCurrency(receipt.amount) }}</span>
                  </div>
                  <div class="flex justify-between py-2 font-bold"><span>Balance</span><span :class="balanceDue > 0 ? 'text-danger' : 'text-success'">{{ formatCurrency(balanceDue) }}</span></div>
                </template>
              </div>
            </div>

            <!-- Bank & Notes -->
            <div class="mb-6" v-if="company?.bank_name || doc.notes || doc.terms">
              <template v-if="company?.bank_name && (documentType === 'invoice' || documentType === 'quotation')">
                <div class="p-4 rounded-lg bg-slate-50 inline-block mb-4">
                  <p class="text-xs font-bold uppercase mb-1" :style="{ color: documentSettings.template_color }">Payment Details</p>
                  <p class="text-sm">{{ company.bank_name }} · {{ company.bank_account_name }} · {{ company.bank_account_number }}</p>
                </div>
              </template>
              <p v-if="doc.notes" class="text-sm text-slate-600 whitespace-pre-line">{{ doc.notes }}</p>
              <p v-if="doc.terms" class="text-sm text-slate-500 mt-2 whitespace-pre-line">{{ doc.terms }}</p>
            </div>

            <!-- Footer Notes -->
            <div 
              v-if="documentSettings.footer_notes" 
              class="p-4 rounded-lg text-center text-sm"
              :style="{ backgroundColor: documentSettings.template_color + '08' }"
            >
              <p class="text-slate-600">{{ documentSettings.footer_notes }}</p>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Payment Modal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition-all duration-200 ease-out"
        leave-active-class="transition-all duration-150 ease-in"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div v-if="showPaymentModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto print:hidden">
          <div class="fixed inset-0 bg-black/60" @click="showPaymentModal = false"></div>
          <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md mx-4 p-6 z-10 animate-modal-in">
            <div class="flex items-center justify-between mb-5">
              <h3 class="text-lg font-medium">Record Payment</h3>
              <button @click="showPaymentModal = false"><Lucide icon="X" class="w-5 h-5" /></button>
            </div>

            <div class="mb-4">
              <div class="text-sm text-slate-500">Balance Due</div>
              <div class="text-2xl font-bold text-primary">{{ formatCurrency(balanceDue) }}</div>
            </div>

            <form @submit.prevent="handleAddPayment">
              <div class="mb-3">
                <label class="block text-sm font-medium mb-1">Amount *</label>
                <input
                  v-model.number="paymentAmount"
                  type="number"
                  step="0.01"
                  :max="balanceDue"
                  class="w-full px-3 py-2 border border-slate-200 rounded-md"
                  required
                />
              </div>
              <div class="mb-3">
                <label class="block text-sm font-medium mb-1">Payment Method</label>
                <select v-model="paymentMethod" class="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="ewallet">E-Wallet</option>
                </select>
              </div>
              <div class="mb-3">
                <label class="block text-sm font-medium mb-1">Reference Number</label>
                <input
                  v-model="paymentReference"
                  type="text"
                  class="w-full px-3 py-2 border border-slate-200 rounded-md"
                  placeholder="Transaction reference"
                />
              </div>
              <div class="mb-3">
                <label class="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  v-model="paymentNotes"
                  class="w-full px-3 py-2 border border-slate-200 rounded-md"
                  rows="2"
                  placeholder="Payment notes"
                ></textarea>
              </div>
              <div class="flex justify-end gap-3 mt-5">
                <Button type="button" variant="outline-secondary" @click="showPaymentModal = false">Cancel</Button>
                <Button type="submit" variant="primary" :disabled="documentsStore.loading || paymentAmount <= 0">
                  {{ documentsStore.loading ? 'Saving...' : 'Record Payment' }}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
@media print {
  .print\\:hidden {
    display: none !important;
  }
  
  .print\\:shadow-none {
    box-shadow: none !important;
  }
  
  .print\\:border-0 {
    border: none !important;
  }
}

/* Print page size - will be set dynamically via JavaScript */
@page {
  margin: 10mm;
}
</style>
