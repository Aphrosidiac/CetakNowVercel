import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase, handleSupabaseError } from "@/lib/supabase";
import type { Customer } from "./customers";
import type { Document, DocumentItem } from "./documents";

// Malaysia E-Invoice (MyInvois) Status
export type EInvoiceStatus = 
  | "draft"           // Not yet submitted
  | "pending"         // Submitted, awaiting validation
  | "valid"           // Validated by LHDN
  | "invalid"         // Rejected by LHDN
  | "cancelled"       // Cancelled by issuer
  | "rejected";       // Rejected by buyer

// Malaysia E-Invoice Document Types (as per LHDN)
export type EInvoiceDocType = 
  | "01"  // Invoice
  | "02"  // Credit Note
  | "03"  // Debit Note
  | "04"  // Refund Note
  | "11"  // Self-billed Invoice
  | "12"  // Self-billed Credit Note
  | "13"  // Self-billed Debit Note
  | "14"; // Self-billed Refund Note

// Malaysia Tax Types
export type TaxType = 
  | "01"  // Sales Tax
  | "02"  // Service Tax
  | "03"  // Tourism Tax
  | "04"  // High-Value Goods Tax
  | "05"  // Sales Tax on Low Value Goods
  | "06"  // Not Applicable
  | "E";  // Tax exemption

// Classification Codes (MSIC)
export interface ClassificationCode {
  code: string;
  description: string;
}

// E-Invoice Line Item (Malaysia compliant)
export interface EInvoiceItem {
  id?: string;
  einvoice_id?: string;
  classification_code: string;      // MSIC code
  description: string;
  unit_price: number;
  quantity: number;
  measurement_unit: string;         // UN/CEFACT code (e.g., "EA", "KGM", "MTR")
  subtotal: number;
  discount_rate: number;
  discount_amount: number;
  tax_type: TaxType;
  tax_rate: number;
  tax_amount: number;
  total_excluding_tax: number;
  total_including_tax: number;
  sort_order: number;
}

// E-Invoice (Malaysia MyInvois compliant)
export interface EInvoice {
  id: string;
  
  // Document Info
  einvoice_number: string;          // Internal reference
  uuid?: string;                    // LHDN UUID (assigned after submission)
  long_id?: string;                 // LHDN Long ID for QR code
  document_type: EInvoiceDocType;
  document_version: string;         // e.g., "1.0"
  
  // Dates
  issue_date: string;
  issue_time: string;
  validation_date?: string;
  
  // Supplier (Your Company) Info
  supplier_tin: string;             // Tax Identification Number
  supplier_brn: string;             // Business Registration Number (SSM)
  supplier_sst: string | null;      // SST Registration Number
  supplier_ttx: string | null;      // Tourism Tax Registration Number
  supplier_name: string;
  supplier_address_line1: string;
  supplier_address_line2: string | null;
  supplier_city: string;
  supplier_state: string;           // State code (e.g., "14" for KL)
  supplier_postal_code: string;
  supplier_country: string;         // Country code (e.g., "MYS")
  supplier_phone: string | null;
  supplier_email: string | null;
  supplier_msic_code: string;       // Malaysia Standard Industrial Classification
  supplier_msic_description: string;
  
  // Buyer Info
  customer_id: string | null;
  customer?: Customer;
  buyer_tin: string;                // Buyer TIN (or "EI00000000010" for foreign)
  buyer_brn: string | null;         // Buyer BRN
  buyer_sst: string | null;
  buyer_name: string;
  buyer_address_line1: string;
  buyer_address_line2: string | null;
  buyer_city: string;
  buyer_state: string;
  buyer_postal_code: string;
  buyer_country: string;
  buyer_phone: string | null;
  buyer_email: string | null;
  
  // Currency
  currency_code: string;            // e.g., "MYR"
  exchange_rate: number;            // 1.0 for MYR
  
  // Payment Info
  payment_mode: string;             // e.g., "01" Cash, "02" Cheque, "03" Bank Transfer
  payment_terms: string | null;
  payment_due_date: string | null;
  
  // Amounts
  subtotal: number;
  total_discount: number;
  total_tax_amount: number;
  total_excluding_tax: number;
  total_including_tax: number;
  total_payable: number;
  
  // Tax Summary
  tax_summary: TaxSummary[];
  
  // Linked Documents
  linked_invoice_id: string | null;
  linked_document?: Document;
  original_einvoice_id: string | null;  // For credit/debit notes
  
  // Status & Validation
  status: EInvoiceStatus;
  submission_uid?: string;          // Submission batch ID
  validation_errors?: string[];
  rejection_reason?: string;
  
  // QR Code
  qr_code_url?: string;
  
  // Items
  items?: EInvoiceItem[];
  
  // Audit
  created_by: string | null;
  submitted_at: string | null;
  validated_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaxSummary {
  tax_type: TaxType;
  tax_rate: number;
  taxable_amount: number;
  tax_amount: number;
}

export interface EInvoiceFormData {
  document_type: EInvoiceDocType;
  customer_id?: string;
  issue_date?: string;
  issue_time?: string;
  currency_code?: string;
  exchange_rate?: number;
  payment_mode?: string;
  payment_terms?: string;
  payment_due_date?: string;
  linked_invoice_id?: string;
  original_einvoice_id?: string;
  items?: Partial<EInvoiceItem>[];
}

// Malaysia State Codes
export const MALAYSIA_STATES: Record<string, string> = {
  "01": "Johor",
  "02": "Kedah",
  "03": "Kelantan",
  "04": "Melaka",
  "05": "Negeri Sembilan",
  "06": "Pahang",
  "07": "Pulau Pinang",
  "08": "Perak",
  "09": "Perlis",
  "10": "Selangor",
  "11": "Terengganu",
  "12": "Sabah",
  "13": "Sarawak",
  "14": "Wilayah Persekutuan Kuala Lumpur",
  "15": "Wilayah Persekutuan Labuan",
  "16": "Wilayah Persekutuan Putrajaya",
  "17": "Not Applicable",
};

// Payment Modes
export const PAYMENT_MODES: Record<string, string> = {
  "01": "Cash",
  "02": "Cheque",
  "03": "Bank Transfer",
  "04": "Credit Card",
  "05": "Debit Card",
  "06": "E-Wallet",
  "07": "Digital Bank",
  "08": "Others",
};

// Document Type Labels
export const EINVOICE_DOC_TYPES: Record<EInvoiceDocType, string> = {
  "01": "Invoice",
  "02": "Credit Note",
  "03": "Debit Note",
  "04": "Refund Note",
  "11": "Self-billed Invoice",
  "12": "Self-billed Credit Note",
  "13": "Self-billed Debit Note",
  "14": "Self-billed Refund Note",
};

// Tax Type Labels
export const TAX_TYPES: Record<TaxType, string> = {
  "01": "Sales Tax",
  "02": "Service Tax",
  "03": "Tourism Tax",
  "04": "High-Value Goods Tax",
  "05": "Sales Tax on Low Value Goods",
  "06": "Not Applicable",
  "E": "Tax Exemption",
};

// Common Measurement Units (UN/CEFACT)
export const MEASUREMENT_UNITS: Record<string, string> = {
  "EA": "Each/Unit",
  "KGM": "Kilogram",
  "MTR": "Metre",
  "LTR": "Litre",
  "PCE": "Piece",
  "SET": "Set",
  "BOX": "Box",
  "PK": "Pack",
  "HR": "Hour",
  "DAY": "Day",
  "MON": "Month",
};

export const useEInvoiceStore = defineStore("einvoice", () => {
  const einvoices = ref<EInvoice[]>([]);
  const currentEInvoice = ref<EInvoice | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Fetch all e-invoices
  async function fetchEInvoices(filters?: { status?: EInvoiceStatus; document_type?: EInvoiceDocType }) {
    try {
      loading.value = true;
      error.value = null;

      let query = supabase
        .from("e_invoices")
        .select(`
          *,
          customer:customers(*)
        `)
        .order("created_at", { ascending: false });

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.document_type) {
        query = query.eq("document_type", filters.document_type);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        if (handleSupabaseError(fetchError)) return;
        throw fetchError;
      }

      einvoices.value = data || [];
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch e-invoices";
      console.error("Error fetching e-invoices:", err);
    } finally {
      loading.value = false;
    }
  }

  // Get single e-invoice with items
  async function getEInvoice(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: fetchError } = await supabase
        .from("e_invoices")
        .select(`
          *,
          customer:customers(*),
          items:e_invoice_items(*)
        `)
        .eq("id", id)
        .single();

      if (fetchError) {
        if (handleSupabaseError(fetchError)) return { data: null, error: fetchError.message };
        throw fetchError;
      }

      currentEInvoice.value = data;
      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to fetch e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Create e-invoice from existing invoice
  async function createFromInvoice(invoiceId: string) {
    try {
      loading.value = true;
      error.value = null;

      // Fetch the invoice with items
      const { data: invoice, error: invoiceError } = await supabase
        .from("documents")
        .select(`
          *,
          customer:customers(*),
          items:document_items(*)
        `)
        .eq("id", invoiceId)
        .eq("document_type", "invoice")
        .single();

      if (invoiceError) throw invoiceError;
      if (!invoice) throw new Error("Invoice not found");

      // Create e-invoice data
      const einvoiceData = {
        document_type: "01" as EInvoiceDocType,
        linked_invoice_id: invoiceId,
        customer_id: invoice.customer_id,
        issue_date: new Date().toISOString().split("T")[0],
        issue_time: new Date().toTimeString().split(" ")[0],
        currency_code: "MYR",
        exchange_rate: 1,
        payment_mode: "03", // Bank Transfer
        subtotal: invoice.subtotal,
        total_discount: invoice.discount_amount,
        total_tax_amount: invoice.tax_amount,
        total_excluding_tax: invoice.subtotal - invoice.discount_amount,
        total_including_tax: invoice.total_amount,
        total_payable: invoice.total_amount,
        status: "draft" as EInvoiceStatus,
        // Buyer info from customer
        buyer_tin: invoice.customer?.tax_id || "EI00000000010",
        buyer_name: invoice.customer?.company_name || "",
        buyer_address_line1: invoice.customer?.address || "",
        buyer_city: invoice.customer?.city || "",
        buyer_state: "14", // Default KL
        buyer_postal_code: invoice.customer?.postal_code || "",
        buyer_country: "MYS",
        buyer_phone: invoice.customer?.phone || null,
        buyer_email: invoice.customer?.email || null,
      };

      const { data, error: createError } = await supabase
        .from("e_invoices")
        .insert(einvoiceData)
        .select()
        .single();

      if (createError) throw createError;

      // Create e-invoice items from invoice items
      if (invoice.items && invoice.items.length > 0) {
        const einvoiceItems = invoice.items.map((item: any, index: number) => ({
          einvoice_id: data.id,
          classification_code: "46510", // Default: Wholesale of computers
          description: item.description,
          unit_price: item.unit_price,
          quantity: item.quantity,
          measurement_unit: "EA",
          subtotal: item.subtotal,
          discount_rate: item.discount_percent,
          discount_amount: (item.subtotal * item.discount_percent) / 100,
          tax_type: "02" as TaxType, // Service Tax
          tax_rate: item.tax_rate,
          tax_amount: item.tax_amount,
          total_excluding_tax: item.subtotal - ((item.subtotal * item.discount_percent) / 100),
          total_including_tax: item.total,
          sort_order: index,
        }));

        await supabase.from("e_invoice_items").insert(einvoiceItems);
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to create e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Create new e-invoice
  async function createEInvoice(formData: EInvoiceFormData) {
    try {
      loading.value = true;
      error.value = null;

      const { items, ...einvoiceData } = formData;

      const { data, error: createError } = await supabase
        .from("e_invoices")
        .insert({
          ...einvoiceData,
          status: "draft",
        })
        .select()
        .single();

      if (createError) throw createError;

      // Create items if provided
      if (items && items.length > 0) {
        const einvoiceItems = items.map((item, index) => ({
          ...item,
          einvoice_id: data.id,
          sort_order: index,
        }));

        await supabase.from("e_invoice_items").insert(einvoiceItems);
      }

      await fetchEInvoices();
      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to create e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Update e-invoice (only draft status)
  async function updateEInvoice(id: string, formData: Partial<EInvoiceFormData>) {
    try {
      loading.value = true;
      error.value = null;

      const { items, ...einvoiceData } = formData;

      const { data, error: updateError } = await supabase
        .from("e_invoices")
        .update(einvoiceData)
        .eq("id", id)
        .eq("status", "draft") // Can only update drafts
        .select()
        .single();

      if (updateError) throw updateError;

      // Update items if provided
      if (items) {
        // Delete existing items
        await supabase.from("e_invoice_items").delete().eq("einvoice_id", id);

        // Insert new items
        if (items.length > 0) {
          const einvoiceItems = items.map((item, index) => ({
            ...item,
            einvoice_id: id,
            sort_order: index,
          }));

          await supabase.from("e_invoice_items").insert(einvoiceItems);
        }
      }

      await fetchEInvoices();
      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to update e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Submit e-invoice to LHDN (placeholder - actual API integration needed)
  async function submitToLHDN(id: string) {
    try {
      loading.value = true;
      error.value = null;

      // TODO: Implement actual LHDN MyInvois API integration
      // 1. Generate XML/JSON payload per LHDN specification
      // 2. Sign with digital certificate
      // 3. Submit to LHDN API
      // 4. Store UUID and Long ID from response

      // For now, just update status to pending
      const { data, error: updateError } = await supabase
        .from("e_invoices")
        .update({
          status: "pending",
          submitted_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("status", "draft")
        .select()
        .single();

      if (updateError) throw updateError;

      await fetchEInvoices();
      return { data, error: null, message: "E-Invoice submitted for validation" };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to submit e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Cancel e-invoice
  async function cancelEInvoice(id: string, reason: string) {
    try {
      loading.value = true;
      error.value = null;

      const { data, error: updateError } = await supabase
        .from("e_invoices")
        .update({
          status: "cancelled",
          rejection_reason: reason,
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", id)
        .in("status", ["draft", "valid"]) // Can cancel draft or valid
        .select()
        .single();

      if (updateError) throw updateError;

      await fetchEInvoices();
      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to cancel e-invoice";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Delete e-invoice (only draft)
  async function deleteEInvoice(id: string) {
    try {
      loading.value = true;
      error.value = null;

      // Delete items first
      await supabase.from("e_invoice_items").delete().eq("einvoice_id", id);

      // Delete e-invoice
      const { error: deleteError } = await supabase
        .from("e_invoices")
        .delete()
        .eq("id", id)
        .eq("status", "draft"); // Can only delete drafts

      if (deleteError) throw deleteError;

      await fetchEInvoices();
      return { error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to delete e-invoice";
      error.value = errorMsg;
      return { error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  return {
    // State
    einvoices,
    currentEInvoice,
    loading,
    error,
    // Actions
    fetchEInvoices,
    getEInvoice,
    createFromInvoice,
    createEInvoice,
    updateEInvoice,
    submitToLHDN,
    cancelEInvoice,
    deleteEInvoice,
  };
});
