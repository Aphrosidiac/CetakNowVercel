<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { supabase } from "@/lib/supabase";
import Lucide from "@/components/Base/Lucide";
import type { LucideProps } from "@/components/Base/Lucide/Lucide.vue";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import Alert from "@/components/Base/Alert";

interface DocumentTypeSettings {
  id?: string;
  document_type: string;
  prefix: string;
  suffix: string;
  next_number: number;
  padding_length: number;
  include_year: boolean;
  include_month: boolean;
  year_format: "YY" | "YYYY";
  separator: string;
  // New fields
  template: "standard" | "minimalist" | "modern";
  template_color: string;
  document_label: string;
  footer_notes: string;
  document_size: "A5" | "A4" | "A3";
  // Default content fields
  default_notes: string;
  default_terms: string;
  // Payment term setting
  default_payment_term_days: number;
}

// Template options
const templateOptions = [
  { value: "standard", label: "Standard", description: "Classic professional layout with header and footer" },
  { value: "minimalist", label: "Minimalist", description: "Clean and simple design with minimal elements" },
  { value: "modern", label: "Modern", description: "Contemporary design with bold accents" },
];

// Document size options - real mm dimensions for accurate print preview
const documentSizeOptions = [
  { value: "A5", label: "A5 (148 × 210 mm)", widthMm: 148, heightMm: 210 },
  { value: "A4", label: "A4 (210 × 297 mm)", widthMm: 210, heightMm: 297 },
  { value: "A3", label: "A3 (297 × 420 mm)", widthMm: 297, heightMm: 420 },
];

// Template color presets
const templateColorPresets = [
  { name: "Blue", value: "#1e40af" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Purple", value: "#7c3aed" },
  { name: "Red", value: "#dc2626" },
  { name: "Orange", value: "#ea580c" },
  { name: "Green", value: "#16a34a" },
  { name: "Teal", value: "#0d9488" },
  { name: "Slate", value: "#475569" },
];

const documentTypes: Array<{ type: string; label: string; icon: LucideProps["icon"] }> = [
  { type: "quotation", label: "Quotation", icon: "FileEdit" },
  { type: "invoice", label: "Invoice", icon: "Receipt" },
  { type: "purchase_order", label: "Purchase Order", icon: "ClipboardList" },
  { type: "receipt", label: "Receipt", icon: "FileCheck" },
  { type: "delivery_order", label: "Delivery Order", icon: "Truck" },
];

const activeSection = ref("quotation");
const settings = ref<Record<string, DocumentTypeSettings>>({});
const isLoading = ref(false);
const isSaving = ref(false);
const successMessage = ref("");
const errorMessage = ref("");
const showResetModal = ref(false);
const isResetting = ref(false);
const resetConfirmText = ref("");

// Additional Settings - active tab
const additionalSettingsTab = ref<"payment_terms" | null>(null);

// Payment Terms Management
interface PaymentTerm {
  id?: string;
  name: string;
  days: number;
  description: string;
  is_default: boolean;
  is_active: boolean;
}

const paymentTerms = ref<PaymentTerm[]>([]);
const isLoadingPaymentTerms = ref(false);
const showPaymentTermModal = ref(false);
const editingPaymentTerm = ref<PaymentTerm | null>(null);
const paymentTermForm = ref<PaymentTerm>({
  name: "",
  days: 30,
  description: "",
  is_default: false,
  is_active: true,
});
const isSavingPaymentTerm = ref(false);
const isDeletingPaymentTerm = ref(false);

// Fetch payment terms
const fetchPaymentTerms = async () => {
  isLoadingPaymentTerms.value = true;
  try {
    const { data, error } = await supabase
      .from("payment_terms")
      .select("*")
      .order("days", { ascending: true });
    
    if (error) throw error;
    paymentTerms.value = data || [];
  } catch (err) {
    console.error("Error fetching payment terms:", err);
  } finally {
    isLoadingPaymentTerms.value = false;
  }
};

// Open payment term modal for create/edit
const openPaymentTermModal = (term?: PaymentTerm) => {
  if (term) {
    editingPaymentTerm.value = term;
    paymentTermForm.value = { ...term };
  } else {
    editingPaymentTerm.value = null;
    paymentTermForm.value = {
      name: "",
      days: 30,
      description: "",
      is_default: false,
      is_active: true,
    };
  }
  showPaymentTermModal.value = true;
};

// Close payment term modal
const closePaymentTermModal = () => {
  showPaymentTermModal.value = false;
  editingPaymentTerm.value = null;
};

// Save payment term
const savePaymentTerm = async () => {
  if (!paymentTermForm.value.name || paymentTermForm.value.days < 0) {
    errorMessage.value = "Please fill in all required fields";
    return;
  }

  isSavingPaymentTerm.value = true;
  try {
    if (editingPaymentTerm.value?.id) {
      // Update existing
      const { error } = await supabase
        .from("payment_terms")
        .update({
          name: paymentTermForm.value.name,
          days: paymentTermForm.value.days,
          description: paymentTermForm.value.description,
          is_active: paymentTermForm.value.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingPaymentTerm.value.id);
      
      if (error) throw error;
      successMessage.value = "Payment term updated successfully!";
    } else {
      // Create new
      const { error } = await supabase
        .from("payment_terms")
        .insert({
          name: paymentTermForm.value.name,
          days: paymentTermForm.value.days,
          description: paymentTermForm.value.description,
          is_active: paymentTermForm.value.is_active,
        });
      
      if (error) throw error;
      successMessage.value = "Payment term created successfully!";
    }

    await fetchPaymentTerms();
    closePaymentTermModal();
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to save payment term";
  } finally {
    isSavingPaymentTerm.value = false;
  }
};

// Delete payment term
const deletePaymentTerm = async (term: PaymentTerm) => {
  if (!confirm(`Are you sure you want to delete "${term.name}"?`)) return;
  
  isDeletingPaymentTerm.value = true;
  try {
    const { error } = await supabase
      .from("payment_terms")
      .delete()
      .eq("id", term.id);
    
    if (error) throw error;
    successMessage.value = "Payment term deleted successfully!";
    await fetchPaymentTerms();
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to delete payment term";
  } finally {
    isDeletingPaymentTerm.value = false;
  }
};

// Get current active document type info
const activeDocType = computed(() => {
  return documentTypes.find(d => d.type === activeSection.value) || documentTypes[0];
});

// Get current document size settings with computed scale
const activeDocSize = computed(() => {
  const size = settings.value[activeSection.value]?.document_size || "A4";
  const sizeOption = documentSizeOptions.find(s => s.value === size) || documentSizeOptions[1];
  
  // Calculate scale to fit preview container (target ~300px width max)
  const previewMaxWidth = 300;
  const pxPerMm = 3.78; // 96 DPI = 3.78 px per mm
  const realWidthPx = sizeOption.widthMm * pxPerMm;
  const scale = previewMaxWidth / realWidthPx;
  
  return {
    ...sizeOption,
    widthPx: sizeOption.widthMm * pxPerMm,
    heightPx: sizeOption.heightMm * pxPerMm,
    scale: scale,
    scaledWidth: previewMaxWidth,
    scaledHeight: (sizeOption.heightMm * pxPerMm) * scale,
  };
});

// Initialize default settings for each document type
const initializeDefaults = () => {
  const defaults: Record<string, DocumentTypeSettings> = {};
  documentTypes.forEach((doc) => {
    defaults[doc.type] = {
      document_type: doc.type,
      prefix: doc.type === "quotation" ? "QT" :
              doc.type === "invoice" ? "INV" :
              doc.type === "purchase_order" ? "PO" :
              doc.type === "receipt" ? "RCP" :
              doc.type === "delivery_order" ? "DO" : "",
      suffix: "",
      next_number: 1,
      padding_length: 4,
      include_year: true,
      include_month: false,
      year_format: "YYYY",
      separator: "-",
      // New fields with defaults
      template: "standard",
      template_color: "#1e40af",
      document_label: doc.label, // Default to the document type label
      footer_notes: "",
      document_size: "A4",
      // Default content fields
      default_notes: "",
      default_terms: doc.type === "quotation" ? "This quotation is valid for 30 days from the date of issue." :
                     doc.type === "invoice" ? "Payment is due within 30 days of invoice date." : "",
      // Payment term default (30 days)
      default_payment_term_days: 30,
    };
  });
  return defaults;
};

const fetchSettings = async () => {
  isLoading.value = true;
  settings.value = initializeDefaults();

  try {
    const { data, error } = await supabase
      .from("document_settings")
      .select("*");

    if (error) throw error;

    if (data) {
      data.forEach((item) => {
        if (settings.value[item.document_type]) {
          settings.value[item.document_type] = { ...settings.value[item.document_type], ...item };
        }
      });
    }
  } catch (err) {
    console.error("Error fetching document settings:", err);
  } finally {
    isLoading.value = false;
  }
};

const generatePreview = (docSettings: DocumentTypeSettings): string => {
  let format = "";
  
  // Prefix
  if (docSettings.prefix) {
    format += docSettings.prefix;
  }
  
  // Year
  if (docSettings.include_year) {
    if (format) format += docSettings.separator;
    const year = new Date().getFullYear();
    format += docSettings.year_format === "YY" ? String(year).slice(-2) : String(year);
  }
  
  // Month
  if (docSettings.include_month) {
    if (format) format += docSettings.separator;
    format += String(new Date().getMonth() + 1).padStart(2, "0");
  }
  
  // Number
  if (format) format += docSettings.separator;
  format += String(docSettings.next_number).padStart(docSettings.padding_length, "0");
  
  // Suffix
  if (docSettings.suffix) {
    format += docSettings.separator + docSettings.suffix;
  }
  
  return format;
};

const handleSave = async () => {
  isSaving.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    for (const docType of documentTypes) {
      const docSettings = settings.value[docType.type];
      const payload = {
        document_type: docSettings.document_type,
        prefix: docSettings.prefix,
        suffix: docSettings.suffix,
        next_number: docSettings.next_number,
        padding_length: docSettings.padding_length,
        include_year: docSettings.include_year,
        include_month: docSettings.include_month,
        year_format: docSettings.year_format,
        separator: docSettings.separator,
        template: docSettings.template,
        template_color: docSettings.template_color,
        document_label: docSettings.document_label,
        footer_notes: docSettings.footer_notes,
        document_size: docSettings.document_size,
        default_notes: docSettings.default_notes,
        default_terms: docSettings.default_terms,
        default_payment_term_days: docSettings.default_payment_term_days,
        updated_at: new Date().toISOString(),
      };

      if (docSettings.id) {
        // Update existing
        const { error } = await supabase
          .from("document_settings")
          .update(payload)
          .eq("id", docSettings.id);

        if (error) throw error;
      } else {
        // Insert new
        const { data, error } = await supabase
          .from("document_settings")
          .insert(payload)
          .select()
          .single();

        if (error) throw error;
        if (data) settings.value[docType.type].id = data.id;
      }
    }

    successMessage.value = "Document settings saved successfully!";
  } catch (err: any) {
    console.error("Save error:", err);
    errorMessage.value = err?.message || err?.details || JSON.stringify(err) || "Failed to save settings";
  } finally {
    isSaving.value = false;
  }
};

const openResetModal = () => {
  resetConfirmText.value = "";
  showResetModal.value = true;
};

const closeResetModal = () => {
  showResetModal.value = false;
  resetConfirmText.value = "";
};

const handleReset = async () => {
  if (resetConfirmText.value !== "DELETE") {
    errorMessage.value = "Please type DELETE to confirm";
    return;
  }

  isResetting.value = true;
  errorMessage.value = "";
  successMessage.value = "";

  try {
    const docType = activeSection.value;
    
    // Delete all documents of this type
    const { error: deleteError } = await supabase
      .from("documents")
      .delete()
      .eq("document_type", docType);

    if (deleteError) throw deleteError;

    // Reset the counter to 1
    if (settings.value[docType].id) {
      const { error: updateError } = await supabase
        .from("document_settings")
        .update({ 
          next_number: 1,
          updated_at: new Date().toISOString()
        })
        .eq("id", settings.value[docType].id);

      if (updateError) throw updateError;
    }

    // Update local state
    settings.value[docType].next_number = 1;

    successMessage.value = `All ${activeDocType.value.label.toLowerCase()}s have been deleted and the counter has been reset to 1.`;
    closeResetModal();
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to reset";
  } finally {
    isResetting.value = false;
  }
};

onMounted(() => {
  fetchSettings();
  fetchPaymentTerms();
});
</script>

<template>
  <div>
    <div class="flex items-center mt-8 intro-y">
      <h2 class="mr-auto text-lg font-medium">Document Settings</h2>
    </div>

    <div class="grid grid-cols-12 gap-6 mt-5">
      <!-- BEGIN: Side Menu -->
      <div
        class="flex flex-col-reverse col-span-12 lg:col-span-4 2xl:col-span-3 lg:block"
      >
        <div class="mt-5 intro-y box lg:mt-0">
          <div class="relative flex items-center p-5">
            <div class="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Lucide icon="FileText" class="w-6 h-6 text-primary" />
            </div>
            <div class="ml-4 mr-auto">
              <div class="text-base font-medium">Document Configuration</div>
              <div class="text-slate-500 text-sm">Templates, numbering & settings</div>
            </div>
          </div>
          <div class="p-5 border-t border-slate-200/60 dark:border-darkmode-400">
            <a
              v-for="(doc, index) in documentTypes"
              :key="doc.type"
              href="#"
              @click.prevent="activeSection = doc.type; additionalSettingsTab = null"
              :class="[
                'flex items-center',
                index > 0 ? 'mt-5' : '',
                activeSection === doc.type && !additionalSettingsTab ? 'font-medium text-primary' : 'text-slate-500 hover:text-primary'
              ]"
            >
              <Lucide :icon="doc.icon" class="w-4 h-4 mr-2" /> {{ doc.label }}
              <span 
                v-if="settings[doc.type]"
                class="ml-auto text-xs font-mono px-2 py-0.5 rounded"
                :class="activeSection === doc.type && !additionalSettingsTab ? 'bg-primary/10 text-primary' : 'bg-slate-100 dark:bg-darkmode-400 text-slate-500'"
              >
                {{ settings[doc.type].prefix || '---' }}
              </span>
            </a>
          </div>
          
          <!-- Additional Settings Section -->
          <div class="p-5 border-t border-slate-200/60 dark:border-darkmode-400">
            <div class="text-xs text-slate-400 uppercase font-semibold mb-4">Additional Settings</div>
            <a
              href="#"
              @click.prevent="additionalSettingsTab = 'payment_terms'"
              :class="[
                'flex items-center',
                additionalSettingsTab === 'payment_terms' ? 'font-medium text-primary' : 'text-slate-500 hover:text-primary'
              ]"
            >
              <Lucide icon="Calendar" class="w-4 h-4 mr-2" /> Payment Terms
              <span 
                class="ml-auto text-xs px-2 py-0.5 rounded"
                :class="additionalSettingsTab === 'payment_terms' ? 'bg-primary/10 text-primary' : 'bg-slate-100 dark:bg-darkmode-400 text-slate-500'"
              >
                {{ paymentTerms.length }}
              </span>
            </a>
          </div>
        </div>

        <!-- Live Preview Card in Sidebar -->
        <div class="mt-5 intro-y box" v-if="settings[activeSection]">
          <div class="flex items-center p-4 border-b border-slate-200/60 dark:border-darkmode-400">
            <Lucide icon="Eye" class="w-4 h-4 mr-2 text-primary" />
            <h3 class="text-sm font-medium">Live Preview</h3>
            <span class="ml-auto text-xs text-slate-500 bg-slate-100 dark:bg-darkmode-400 px-2 py-0.5 rounded">
              {{ settings[activeSection].document_size }} · {{ templateOptions.find(t => t.value === settings[activeSection].template)?.label }}
            </span>
          </div>
          <div class="p-3">
            <!-- Scaled Document Preview - Accurate print dimensions -->
            <div 
              class="bg-white border border-slate-200 rounded shadow-md overflow-hidden mx-auto"
              :style="{ 
                width: activeDocSize.scaledWidth + 'px',
                height: activeDocSize.scaledHeight + 'px',
              }"
            >
              <!-- Real-size document scaled down -->
              <div 
                class="bg-white origin-top-left"
                :style="{ 
                  width: activeDocSize.widthPx + 'px',
                  height: activeDocSize.heightPx + 'px',
                  transform: `scale(${activeDocSize.scale})`,
                  padding: `${20 / activeDocSize.scale}px`,
                }"
                :class="'font-sans'"
              >
                  <!-- Standard Template Preview - Real print sizes -->
                  <template v-if="settings[activeSection].template === 'standard'">
                    <div class="border-b-4 pb-6 mb-6" :style="{ borderColor: settings[activeSection].template_color }">
                      <div class="flex justify-between items-start">
                        <div class="w-24 h-24 bg-slate-200 rounded flex items-center justify-center text-slate-400 text-sm">LOGO</div>
                        <div class="text-right">
                          <h1 class="text-4xl font-bold uppercase tracking-wide" :style="{ color: settings[activeSection].template_color }">
                            {{ settings[activeSection].document_label || activeDocType.label }}
                          </h1>
                          <p class="text-xl font-mono mt-2">{{ generatePreview(settings[activeSection]) }}</p>
                          <p class="text-sm text-slate-500 mt-1">Date: {{ new Date().toLocaleDateString() }}</p>
                        </div>
                      </div>
                    </div>
                    <div class="grid grid-cols-2 gap-8 mb-8">
                      <div>
                        <p class="text-xs text-slate-400 uppercase font-semibold mb-1">From</p>
                        <p class="text-base font-semibold">Your Company Name</p>
                        <p class="text-sm text-slate-600">123 Business Street</p>
                        <p class="text-sm text-slate-600">City, State 12345</p>
                      </div>
                      <div>
                        <p class="text-xs text-slate-400 uppercase font-semibold mb-1">To</p>
                        <p class="text-base font-semibold">Customer Name</p>
                        <p class="text-sm text-slate-600">456 Customer Avenue</p>
                        <p class="text-sm text-slate-600">City, State 67890</p>
                      </div>
                    </div>
                    <table class="w-full mb-8">
                      <thead>
                        <tr :style="{ backgroundColor: settings[activeSection].template_color }">
                          <th class="text-left text-white py-3 px-4 text-sm">Description</th>
                          <th class="text-center text-white py-3 px-4 text-sm">Qty</th>
                          <th class="text-right text-white py-3 px-4 text-sm">Price</th>
                          <th class="text-right text-white py-3 px-4 text-sm">Amount</th>
                        </tr>
                      </thead>
                      <tbody class="text-sm">
                        <tr class="border-b"><td class="py-3 px-4">Sample Product Item 1</td><td class="text-center py-3 px-4">2</td><td class="text-right py-3 px-4">RM 150.00</td><td class="text-right py-3 px-4">RM 300.00</td></tr>
                        <tr class="border-b"><td class="py-3 px-4">Sample Service Item 2</td><td class="text-center py-3 px-4">1</td><td class="text-right py-3 px-4">RM 500.00</td><td class="text-right py-3 px-4">RM 500.00</td></tr>
                      </tbody>
                    </table>
                    <div class="flex justify-end mb-8">
                      <div class="w-64">
                        <div class="flex justify-between py-2 text-sm border-b"><span>Subtotal</span><span>RM 800.00</span></div>
                        <div class="flex justify-between py-2 text-sm border-b"><span>Tax (6%)</span><span>RM 48.00</span></div>
                        <div class="flex justify-between py-3 text-lg font-bold" :style="{ color: settings[activeSection].template_color }"><span>Total</span><span>RM 848.00</span></div>
                      </div>
                    </div>
                    <div class="border-t pt-4 text-center text-sm text-slate-500" v-if="settings[activeSection].footer_notes">
                      {{ settings[activeSection].footer_notes }}
                    </div>
                  </template>

                  <!-- Minimalist Template Preview - Real print sizes -->
                  <template v-else-if="settings[activeSection].template === 'minimalist'">
                    <div class="mb-10">
                      <div class="flex justify-between items-start">
                        <div class="w-16 h-16 bg-slate-100 rounded flex items-center justify-center text-slate-400 text-xs">LOGO</div>
                        <div class="text-right">
                          <h1 class="text-3xl font-light uppercase tracking-widest" :style="{ color: settings[activeSection].template_color }">
                            {{ settings[activeSection].document_label || activeDocType.label }}
                          </h1>
                          <p class="font-mono text-base mt-2 text-slate-600">{{ generatePreview(settings[activeSection]) }}</p>
                        </div>
                      </div>
                    </div>
                    <div class="flex justify-between text-sm mb-10 pb-6 border-b border-slate-100">
                      <span><span class="text-slate-400">Date:</span> {{ new Date().toLocaleDateString() }}</span>
                      <span><span class="text-slate-400">Due:</span> {{ new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString() }}</span>
                    </div>
                    <div class="grid grid-cols-2 gap-12 mb-10">
                      <div>
                        <p class="text-xs text-slate-400 uppercase tracking-wide mb-2">From</p>
                        <p class="text-base font-medium">Your Company Name</p>
                        <p class="text-sm text-slate-500">123 Business Street, City</p>
                      </div>
                      <div>
                        <p class="text-xs text-slate-400 uppercase tracking-wide mb-2">Bill To</p>
                        <p class="text-base font-medium">Customer Name</p>
                        <p class="text-sm text-slate-500">456 Customer Avenue, City</p>
                      </div>
                    </div>
                    <div class="mb-10">
                      <div class="flex text-xs text-slate-400 uppercase tracking-wide pb-3 border-b border-slate-100">
                        <div class="flex-1">Description</div>
                        <div class="w-20 text-center">Qty</div>
                        <div class="w-28 text-right">Price</div>
                        <div class="w-28 text-right">Amount</div>
                      </div>
                      <div class="flex py-4 text-sm border-b border-slate-50">
                        <div class="flex-1">Sample Product Item 1</div>
                        <div class="w-20 text-center">2</div>
                        <div class="w-28 text-right text-slate-600">RM 150.00</div>
                        <div class="w-28 text-right">RM 300.00</div>
                      </div>
                      <div class="flex py-4 text-sm border-b border-slate-50">
                        <div class="flex-1">Sample Service Item 2</div>
                        <div class="w-20 text-center">1</div>
                        <div class="w-28 text-right text-slate-600">RM 500.00</div>
                        <div class="w-28 text-right">RM 500.00</div>
                      </div>
                    </div>
                    <div class="flex justify-end">
                      <div class="text-right">
                        <p class="text-sm text-slate-400 mb-1">Total Amount</p>
                        <p class="text-4xl font-light" :style="{ color: settings[activeSection].template_color }">RM 848.00</p>
                      </div>
                    </div>
                    <div class="mt-16 text-center text-sm text-slate-400" v-if="settings[activeSection].footer_notes">{{ settings[activeSection].footer_notes }}</div>
                  </template>

                  <!-- Modern Template Preview - Real print sizes -->
                  <template v-else-if="settings[activeSection].template === 'modern'">
                    <div class="relative mb-8">
                      <div class="absolute top-0 left-0 w-2 h-full rounded" :style="{ backgroundColor: settings[activeSection].template_color }"></div>
                      <div class="pl-6">
                        <div class="flex justify-between items-center">
                          <div>
                            <h1 class="text-5xl font-bold" :style="{ color: settings[activeSection].template_color }">{{ settings[activeSection].document_label || activeDocType.label }}</h1>
                            <p class="text-slate-500 text-lg mt-1">{{ generatePreview(settings[activeSection]) }}</p>
                          </div>
                          <div class="w-24 h-24 rounded-xl flex items-center justify-center text-slate-400 text-sm" :style="{ backgroundColor: settings[activeSection].template_color + '15' }">LOGO</div>
                        </div>
                      </div>
                    </div>
                    <div class="grid grid-cols-3 gap-4 mb-8">
                      <div class="p-4 rounded-lg" :style="{ backgroundColor: settings[activeSection].template_color + '10' }">
                        <p class="text-xs font-semibold uppercase" :style="{ color: settings[activeSection].template_color }">Issue Date</p>
                        <p class="text-base font-medium mt-1">{{ new Date().toLocaleDateString() }}</p>
                      </div>
                      <div class="p-4 rounded-lg" :style="{ backgroundColor: settings[activeSection].template_color + '10' }">
                        <p class="text-xs font-semibold uppercase" :style="{ color: settings[activeSection].template_color }">Due Date</p>
                        <p class="text-base font-medium mt-1">{{ new Date(Date.now() + 30*24*60*60*1000).toLocaleDateString() }}</p>
                      </div>
                      <div class="p-4 rounded-lg" :style="{ backgroundColor: settings[activeSection].template_color + '10' }">
                        <p class="text-xs font-semibold uppercase" :style="{ color: settings[activeSection].template_color }">Amount Due</p>
                        <p class="text-xl font-bold mt-1" :style="{ color: settings[activeSection].template_color }">RM 848.00</p>
                      </div>
                    </div>
                    <div class="grid grid-cols-2 gap-6 mb-8">
                      <div class="p-5 bg-slate-50 rounded-lg">
                        <p class="text-xs font-bold uppercase tracking-wide mb-2" :style="{ color: settings[activeSection].template_color }">From</p>
                        <p class="text-base font-semibold">Your Company Name</p>
                        <p class="text-sm text-slate-600 mt-1">123 Business Street, City</p>
                      </div>
                      <div class="p-5 bg-slate-50 rounded-lg">
                        <p class="text-xs font-bold uppercase tracking-wide mb-2" :style="{ color: settings[activeSection].template_color }">Bill To</p>
                        <p class="text-base font-semibold">Customer Name</p>
                        <p class="text-sm text-slate-600 mt-1">456 Customer Avenue, City</p>
                      </div>
                    </div>
                    <div class="rounded-lg overflow-hidden mb-8">
                      <table class="w-full">
                        <thead>
                          <tr :style="{ backgroundColor: settings[activeSection].template_color }">
                            <th class="text-left text-white py-4 px-5 text-sm font-semibold">Item</th>
                            <th class="text-center text-white py-4 px-5 text-sm font-semibold">Qty</th>
                            <th class="text-right text-white py-4 px-5 text-sm font-semibold">Rate</th>
                            <th class="text-right text-white py-4 px-5 text-sm font-semibold">Amount</th>
                          </tr>
                        </thead>
                        <tbody class="bg-slate-50 text-sm">
                          <tr><td class="py-4 px-5 font-medium">Sample Product Item 1</td><td class="text-center py-4 px-5">2</td><td class="text-right py-4 px-5">RM 150.00</td><td class="text-right py-4 px-5 font-semibold">RM 300.00</td></tr>
                          <tr><td class="py-4 px-5 font-medium">Sample Service Item 2</td><td class="text-center py-4 px-5">1</td><td class="text-right py-4 px-5">RM 500.00</td><td class="text-right py-4 px-5 font-semibold">RM 500.00</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <div class="flex justify-end mb-8">
                      <div class="w-72 p-5 rounded-lg" :style="{ backgroundColor: settings[activeSection].template_color + '10' }">
                        <div class="flex justify-between py-2 text-sm"><span class="text-slate-600">Subtotal</span><span class="font-medium">RM 800.00</span></div>
                        <div class="flex justify-between py-2 text-sm"><span class="text-slate-600">Tax (6%)</span><span class="font-medium">RM 48.00</span></div>
                        <div class="flex justify-between py-3 mt-2 border-t-2 text-lg font-bold" :style="{ borderColor: settings[activeSection].template_color }"><span>Total</span><span :style="{ color: settings[activeSection].template_color }">RM 848.00</span></div>
                      </div>
                    </div>
                    <div class="p-4 rounded-lg text-center text-sm" :style="{ backgroundColor: settings[activeSection].template_color + '08' }" v-if="settings[activeSection].footer_notes">
                      <p class="text-slate-600">{{ settings[activeSection].footer_notes }}</p>
                    </div>
                  </template>
                </div>
              </div>
            </div>
          </div>

      </div>
      <!-- END: Side Menu -->

      <!-- BEGIN: Content -->
      <div class="col-span-12 lg:col-span-8 2xl:col-span-9">
        <!-- Alerts -->
        <Alert
          v-if="successMessage"
          variant="soft-success"
          class="mb-5 intro-y"
          dismissible
        >
          {{ successMessage }}
        </Alert>
        <Alert
          v-if="errorMessage"
          variant="soft-danger"
          class="mb-5 intro-y"
          dismissible
        >
          {{ errorMessage }}
        </Alert>

        <!-- Payment Terms Panel -->
        <div v-if="additionalSettingsTab === 'payment_terms'" class="intro-y box">
          <div class="flex items-center p-5 border-b border-slate-200/60 dark:border-darkmode-400">
            <Lucide icon="Calendar" class="w-5 h-5 mr-2 text-primary" />
            <h2 class="mr-auto text-base font-medium">Payment Terms</h2>
            <Button variant="primary" size="sm" @click="openPaymentTermModal()">
              <Lucide icon="Plus" class="w-4 h-4 mr-1" /> Add Term
            </Button>
          </div>
          <div class="p-5">
            <p class="text-sm text-slate-500 mb-5">
              Define payment term periods that can be selected when creating invoices and quotations.
            </p>

            <!-- Loading -->
            <div v-if="isLoadingPaymentTerms" class="text-center py-10">
              <Lucide icon="Loader2" class="w-8 h-8 mx-auto animate-spin text-primary" />
              <p class="mt-2 text-slate-500">Loading payment terms...</p>
            </div>

            <!-- Empty State -->
            <div v-else-if="paymentTerms.length === 0" class="text-center py-10">
              <div class="w-16 h-16 mx-auto bg-slate-100 dark:bg-darkmode-400 rounded-full flex items-center justify-center mb-4">
                <Lucide icon="Calendar" class="w-8 h-8 text-slate-400" />
              </div>
              <h3 class="text-lg font-medium mb-2">No Payment Terms</h3>
              <p class="text-slate-500 mb-4">Create your first payment term to get started.</p>
              <Button variant="primary" @click="openPaymentTermModal()">
                <Lucide icon="Plus" class="w-4 h-4 mr-1" /> Add Payment Term
              </Button>
            </div>

            <!-- Payment Terms List -->
            <div v-else class="space-y-3">
              <div
                v-for="term in paymentTerms"
                :key="term.id"
                class="flex items-center p-4 border border-slate-200 dark:border-darkmode-400 rounded-lg hover:bg-slate-50 dark:hover:bg-darkmode-400 transition-colors"
              >
                <div class="flex-1">
                  <div class="flex items-center gap-2">
                    <span class="font-medium">{{ term.name }}</span>
                    <span v-if="!term.is_active" class="text-xs bg-slate-200 text-slate-500 px-2 py-0.5 rounded">Inactive</span>
                  </div>
                  <div class="text-sm text-slate-500 mt-1">
                    <span class="font-mono bg-slate-100 dark:bg-darkmode-400 px-2 py-0.5 rounded">{{ term.days }} days</span>
                    <span v-if="term.description" class="ml-2">{{ term.description }}</span>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    @click="openPaymentTermModal(term)"
                    class="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded transition-colors"
                    title="Edit"
                  >
                    <Lucide icon="Pencil" class="w-4 h-4" />
                  </button>
                  <button
                    @click="deletePaymentTerm(term)"
                    class="p-2 text-slate-400 hover:text-danger hover:bg-danger/10 rounded transition-colors"
                    title="Delete"
                    :disabled="isDeletingPaymentTerm"
                  >
                    <Lucide icon="Trash2" class="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Document Settings Form -->
        <div v-else class="intro-y box">
          <div class="flex items-center p-5 border-b border-slate-200/60 dark:border-darkmode-400">
            <Lucide :icon="activeDocType.icon" class="w-5 h-5 mr-2 text-primary" />
            <h2 class="mr-auto text-base font-medium">{{ activeDocType.label }} Settings</h2>
          </div>
          <div class="p-5">
            <form v-if="settings[activeSection]" @submit.prevent="handleSave">
              <!-- Preview -->
              <div class="mb-6">
                <div class="bg-slate-100 dark:bg-darkmode-400 rounded-lg p-5">
                  <div class="text-xs text-slate-500 mb-2">Next Document Number Preview</div>
                  <div class="text-2xl font-mono font-semibold text-primary">
                    {{ generatePreview(settings[activeSection]) }}
                  </div>
                </div>
              </div>

              <!-- Document Label Section -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Document Label</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4 mb-8">
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="document-label">Custom Label</FormLabel>
                  <FormInput
                    id="document-label"
                    v-model="settings[activeSection].document_label"
                    type="text"
                    :placeholder="activeDocType.label"
                  />
                  <p class="text-xs text-slate-500 mt-1">Custom name to display on documents (e.g. "Proforma Invoice" instead of "Invoice")</p>
                </div>
              </div>

              <!-- Template Section -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Template Style</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div
                  v-for="tmpl in templateOptions"
                  :key="tmpl.value"
                  @click="settings[activeSection].template = tmpl.value as 'standard' | 'minimalist' | 'modern'"
                  :class="[
                    'relative p-4 border-2 rounded-lg cursor-pointer transition-all hover:border-primary/50',
                    settings[activeSection].template === tmpl.value 
                      ? 'border-primary bg-primary/5' 
                      : 'border-slate-200 dark:border-darkmode-400'
                  ]"
                >
                  <div class="flex items-center justify-between mb-2">
                    <span class="font-medium">{{ tmpl.label }}</span>
                    <div 
                      v-if="settings[activeSection].template === tmpl.value"
                      class="w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                    >
                      <Lucide icon="Check" class="w-3 h-3 text-white" />
                    </div>
                  </div>
                  <p class="text-xs text-slate-500">{{ tmpl.description }}</p>
                </div>
              </div>

              <!-- Template Color Section -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Template Color</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4 mb-8">
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel>Custom Color</FormLabel>
                  <div class="flex items-center gap-3">
                    <input
                      type="color"
                      v-model="settings[activeSection].template_color"
                      class="w-12 h-12 rounded-lg cursor-pointer border-2 border-slate-200"
                    />
                    <FormInput
                      v-model="settings[activeSection].template_color"
                      class="w-32"
                      placeholder="#1e40af"
                    />
                  </div>
                </div>
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel>Preset Colors</FormLabel>
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="color in templateColorPresets"
                      :key="color.value"
                      type="button"
                      @click="settings[activeSection].template_color = color.value"
                      :style="{ backgroundColor: color.value }"
                      :class="[
                        'w-8 h-8 rounded-lg transition-all hover:scale-110',
                        settings[activeSection].template_color === color.value ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                      ]"
                      :title="color.name"
                    />
                  </div>
                </div>
              </div>

              <!-- Document Size Section -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Document Size</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div
                  v-for="size in documentSizeOptions"
                  :key="size.value"
                  @click="settings[activeSection].document_size = size.value as 'A5' | 'A4' | 'A3'"
                  :class="[
                    'relative p-4 border-2 rounded-lg cursor-pointer transition-all hover:border-primary/50 text-center',
                    settings[activeSection].document_size === size.value 
                      ? 'border-primary bg-primary/5' 
                      : 'border-slate-200 dark:border-darkmode-400'
                  ]"
                >
                  <div class="flex items-center justify-center gap-2">
                    <Lucide icon="FileText" class="w-5 h-5" :class="settings[activeSection].document_size === size.value ? 'text-primary' : 'text-slate-400'" />
                    <span class="font-medium">{{ size.value }}</span>
                    <div 
                      v-if="settings[activeSection].document_size === size.value"
                      class="w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                    >
                      <Lucide icon="Check" class="w-3 h-3 text-white" />
                    </div>
                  </div>
                  <p class="text-xs text-slate-500 mt-1">{{ size.label.split(' ')[1] }}</p>
                </div>
              </div>

              <!-- Number Format Section -->
              <div class="flex items-center gap-3 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Number Format</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <!-- Prefix -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="prefix">Prefix</FormLabel>
                  <FormInput
                    id="prefix"
                    v-model="settings[activeSection].prefix"
                    type="text"
                    placeholder="e.g. INV"
                  />
                  <p class="text-xs text-slate-500 mt-1">Text before the number</p>
                </div>

                <!-- Suffix -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="suffix">Suffix</FormLabel>
                  <FormInput
                    id="suffix"
                    v-model="settings[activeSection].suffix"
                    type="text"
                    placeholder="Optional"
                  />
                  <p class="text-xs text-slate-500 mt-1">Text after the number (optional)</p>
                </div>

                <!-- Separator -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="separator">Separator</FormLabel>
                  <select
                    id="separator"
                    v-model="settings[activeSection].separator"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option value="-">Dash (-)</option>
                    <option value="/">Slash (/)</option>
                    <option value=".">Dot (.)</option>
                    <option value="">None</option>
                  </select>
                  <p class="text-xs text-slate-500 mt-1">Character between parts</p>
                </div>

                <!-- Padding Length -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="padding">Number Padding</FormLabel>
                  <select
                    id="padding"
                    v-model.number="settings[activeSection].padding_length"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option :value="3">3 digits (001)</option>
                    <option :value="4">4 digits (0001)</option>
                    <option :value="5">5 digits (00001)</option>
                    <option :value="6">6 digits (000001)</option>
                  </select>
                  <p class="text-xs text-slate-500 mt-1">Zero padding for number</p>
                </div>
              </div>

              <!-- Date Options Section -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Date Options</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <!-- Include Year -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="include-year">Include Year</FormLabel>
                  <select
                    id="include-year"
                    v-model="settings[activeSection].include_year"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option :value="true">Yes</option>
                    <option :value="false">No</option>
                  </select>
                </div>

                <!-- Year Format -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="year-format">Year Format</FormLabel>
                  <select
                    id="year-format"
                    v-model="settings[activeSection].year_format"
                    :disabled="!settings[activeSection].include_year"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent disabled:opacity-50"
                  >
                    <option value="YYYY">YYYY ({{ new Date().getFullYear() }})</option>
                    <option value="YY">YY ({{ String(new Date().getFullYear()).slice(-2) }})</option>
                  </select>
                </div>

                <!-- Include Month -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="include-month">Include Month</FormLabel>
                  <select
                    id="include-month"
                    v-model="settings[activeSection].include_month"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option :value="true">Yes</option>
                    <option :value="false">No</option>
                  </select>
                </div>
              </div>

              <!-- Counter Section -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Counter</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <!-- Next Number -->
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="next-number">Next Number</FormLabel>
                  <FormInput
                    id="next-number"
                    v-model.number="settings[activeSection].next_number"
                    type="number"
                    min="1"
                    placeholder="1"
                  />
                  <p class="text-xs text-slate-500 mt-1">The next sequential number to use</p>
                </div>
              </div>

              <!-- Payment Term Section -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Payment Term</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="payment-term">Default Payment Term</FormLabel>
                  <select
                    id="payment-term"
                    v-model.number="settings[activeSection].default_payment_term_days"
                    class="w-full px-3 py-2 border border-slate-200 rounded-md dark:bg-darkmode-800 dark:border-transparent"
                  >
                    <option v-for="term in paymentTerms.filter(t => t.is_active)" :key="term.id" :value="term.days">
                      {{ term.name }} ({{ term.days }} days)
                    </option>
                    <option v-if="paymentTerms.length === 0" :value="30">Net 30 (30 days)</option>
                  </select>
                  <p class="text-xs text-slate-500 mt-1">Default payment term for new {{ activeDocType.label.toLowerCase() }}s. Due date will be calculated from issue date.</p>
                </div>
              </div>

              <!-- Default Content Section -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Default Content</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="default-notes">Default Notes</FormLabel>
                  <FormTextarea
                    id="default-notes"
                    v-model="settings[activeSection].default_notes"
                    :placeholder="`Default notes for new ${activeDocType.label.toLowerCase()}s`"
                    rows="3"
                  />
                  <p class="text-xs text-slate-500 mt-1">Pre-filled when creating new {{ activeDocType.label.toLowerCase() }}s (can be overwritten)</p>
                </div>
                <div class="col-span-12 sm:col-span-6">
                  <FormLabel for="default-terms">Default Terms & Conditions</FormLabel>
                  <FormTextarea
                    id="default-terms"
                    v-model="settings[activeSection].default_terms"
                    :placeholder="`Default terms for new ${activeDocType.label.toLowerCase()}s`"
                    rows="3"
                  />
                  <p class="text-xs text-slate-500 mt-1">Pre-filled when creating new {{ activeDocType.label.toLowerCase() }}s (can be overwritten)</p>
                </div>
              </div>

              <!-- Footer Notes Section -->
              <div class="flex items-center gap-3 mt-8 mb-4">
                <h3 class="text-sm font-medium text-primary uppercase tracking-wide whitespace-nowrap">Footer Notes</h3>
                <div class="flex-1 h-0.5 bg-primary/30 rounded"></div>
              </div>
              <div class="grid grid-cols-12 gap-x-5 gap-y-4">
                <div class="col-span-12">
                  <FormLabel for="footer-notes">Document Footer Notes</FormLabel>
                  <FormTextarea
                    id="footer-notes"
                    v-model="settings[activeSection].footer_notes"
                    :placeholder="`Notes to appear at the bottom of ${activeDocType.label.toLowerCase()}s (e.g. thank you message)`"
                    rows="3"
                  />
                  <p class="text-xs text-slate-500 mt-1">This footer will always appear on {{ activeDocType.label.toLowerCase() }} documents (cannot be overwritten per document)</p>
                </div>
              </div>

              <div class="flex gap-3 mt-6">
                <Button
                  type="submit"
                  variant="primary"
                  :disabled="isSaving"
                >
                  {{ isSaving ? "Saving..." : "Save Changes" }}
                </Button>
                <Button
                  type="button"
                  variant="outline-danger"
                  @click="openResetModal"
                >
                  <Lucide icon="RotateCcw" class="w-4 h-4 mr-2" />
                  Reset Counter
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <!-- END: Content -->
    </div>

    <!-- Reset Confirmation Modal -->
    <Transition
      enter-active-class="transition duration-200"
      leave-active-class="transition duration-200"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="showResetModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
        <div class="fixed inset-0 bg-black/60" @click="closeResetModal"></div>
        <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md p-6 z-10">
          <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-medium text-danger">Reset {{ activeDocType.label }} Counter</h3>
            <button @click="closeResetModal"><Lucide icon="X" class="w-5 h-5" /></button>
          </div>

          <div class="mb-5">
            <div class="flex items-center p-4 mb-4 bg-danger/10 rounded-lg">
              <Lucide icon="AlertTriangle" class="w-10 h-10 text-danger mr-4" />
              <div>
                <div class="font-medium text-danger">Warning: This action is irreversible!</div>
                <div class="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  This will permanently delete ALL {{ activeDocType.label.toLowerCase() }}s and reset the counter to 1.
                </div>
              </div>
            </div>
            
            <p class="text-sm text-slate-600 dark:text-slate-400 mb-4">
              To confirm, please type <span class="font-mono font-bold text-danger">DELETE</span> below:
            </p>
            
            <FormInput
              v-model="resetConfirmText"
              type="text"
              placeholder="Type DELETE to confirm"
              class="font-mono"
            />
          </div>

          <div class="flex justify-end gap-3">
            <Button type="button" variant="outline-secondary" @click="closeResetModal">
              Cancel
            </Button>
            <Button 
              type="button" 
              variant="danger" 
              :disabled="isResetting || resetConfirmText !== 'DELETE'"
              @click="handleReset"
            >
              <Lucide v-if="isResetting" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
              {{ isResetting ? "Resetting..." : "Reset & Delete All" }}
            </Button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Payment Term Modal -->
    <Transition
      enter-active-class="transition duration-200"
      leave-active-class="transition duration-200"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div v-if="showPaymentTermModal" class="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto p-4">
        <div class="fixed inset-0 bg-black/60" @click="closePaymentTermModal"></div>
        <div class="relative bg-white dark:bg-darkmode-600 rounded-lg shadow-lg w-full max-w-md p-6 z-10">
          <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-medium">
              {{ editingPaymentTerm ? 'Edit Payment Term' : 'Add Payment Term' }}
            </h3>
            <button @click="closePaymentTermModal"><Lucide icon="X" class="w-5 h-5" /></button>
          </div>

          <form @submit.prevent="savePaymentTerm">
            <div class="space-y-4">
              <!-- Name -->
              <div>
                <FormLabel for="term-name">Name *</FormLabel>
                <FormInput
                  id="term-name"
                  v-model="paymentTermForm.name"
                  type="text"
                  placeholder="e.g. Net 30"
                  required
                />
              </div>

              <!-- Days -->
              <div>
                <FormLabel for="term-days">Period (Days) *</FormLabel>
                <div class="flex items-center gap-3">
                  <FormInput
                    id="term-days"
                    v-model.number="paymentTermForm.days"
                    type="number"
                    min="0"
                    max="365"
                    class="flex-1"
                    required
                  />
                  <span class="text-slate-500">days</span>
                </div>
                <p class="text-xs text-slate-500 mt-1">Number of days until payment is due (0 = Due on receipt)</p>
              </div>

              <!-- Quick Select Days -->
              <div>
                <p class="text-xs text-slate-500 mb-2">Quick select:</p>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="days in [0, 7, 14, 15, 30, 45, 60, 90]"
                    :key="days"
                    type="button"
                    @click="paymentTermForm.days = days; if (!paymentTermForm.name) paymentTermForm.name = days === 0 ? 'Due on Receipt' : `Net ${days}`"
                    :class="[
                      'px-2 py-1 text-xs rounded border transition-colors',
                      paymentTermForm.days === days 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-slate-200 dark:border-darkmode-400 hover:border-primary'
                    ]"
                  >
                    {{ days === 0 ? 'Due on Receipt' : `${days} days` }}
                  </button>
                </div>
              </div>

              <!-- Description -->
              <div>
                <FormLabel for="term-description">Description</FormLabel>
                <FormTextarea
                  id="term-description"
                  v-model="paymentTermForm.description"
                  placeholder="e.g. Payment due within 30 days of invoice date"
                  rows="2"
                />
              </div>

              <!-- Options -->
              <div class="flex items-center gap-6">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    v-model="paymentTermForm.is_active"
                    class="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  <span class="text-sm">Active</span>
                </label>
              </div>
            </div>

            <div class="flex justify-end gap-3 mt-6">
              <Button type="button" variant="outline-secondary" @click="closePaymentTermModal">
                Cancel
              </Button>
              <Button type="submit" variant="primary" :disabled="isSavingPaymentTerm">
                <Lucide v-if="isSavingPaymentTerm" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
                {{ isSavingPaymentTerm ? 'Saving...' : (editingPaymentTerm ? 'Update' : 'Create') }}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </div>
</template>
