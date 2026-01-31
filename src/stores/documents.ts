import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import type { Customer } from "./customers";
import { useDesignJobsStore } from "./designJobs";

export type DocumentType = "quotation" | "invoice" | "purchase_order" | "receipt" | "delivery_order";
export type DocumentStatus = "draft" | "pending" | "approved" | "sent" | "paid" | "partial" | "overdue" | "cancelled" | "completed" | "outstanding" | "coming_due";

// Invoice-specific payment statuses
export type InvoicePaymentStatus = "outstanding" | "coming_due" | "overdue" | "partial" | "paid";

export interface DocumentItem {
  id?: string;
  document_id?: string;
  product_id?: string;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  discount_percent: number;
  tax_rate: number;
  subtotal?: number;
  tax_amount?: number;
  total?: number;
  sort_order?: number;
}

export interface Document {
  id: string;
  document_type: DocumentType;
  document_number: string;
  reference_number: string | null;
  customer_id: string | null;
  customer?: Customer;
  issue_date: string;
  due_date: string | null;
  delivery_date: string | null;
  status: DocumentStatus;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  paid_amount: number;
  notes: string | null;
  terms: string | null;
  footer_note: string | null;
  linked_quotation_id: string | null;
  linked_invoice_id: string | null;
  linked_po_id: string | null;
  salesperson_id: string | null;
  salesperson?: { id: string; first_name: string; last_name: string };
  items?: DocumentItem[];
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentFormData {
  document_type: DocumentType;
  customer_id?: string;
  reference_number?: string;
  issue_date?: string;
  due_date?: string;
  delivery_date?: string;
  status?: DocumentStatus;
  discount_amount?: number;
  notes?: string;
  terms?: string;
  footer_note?: string;
  linked_quotation_id?: string;
  linked_invoice_id?: string;
  linked_po_id?: string;
  salesperson_id?: string;
  items?: DocumentItem[];
}

export interface CompanySettings {
  id: string;
  company_name: string;
  // Address fields (matching database)
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  phone: string | null;
  fax: string | null;
  email: string | null;
  website: string | null;
  // Registration numbers
  registration_number: string | null;
  tax_number: string | null;
  sst_number: string | null;
  logo_url: string | null;
  // Document prefixes
  quotation_prefix: string;
  invoice_prefix: string;
  po_prefix: string;
  receipt_prefix: string;
  do_prefix: string;
  // Defaults
  default_payment_terms: string | null;
  default_quotation_validity: string | null;
  // Bank details
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_swift_code: string | null;
}

export const useDocumentsStore = defineStore("documents", () => {
  const documents = ref<Document[]>([]);
  const currentDocument = ref<Document | null>(null);
  const companySettings = ref<CompanySettings | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Cache tracking - which document type is currently loaded
  const loadedDocumentType = ref<DocumentType | null>(null);
  const lastFetchTime = ref<number>(0);
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes cache

  // Pagination
  const currentPage = ref(1);
  const pageSize = ref(10);
  const totalCount = ref(0);

  const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

  async function fetchCompanySettings() {
    try {
      const { data, error: fetchError } = await supabase
        .from("company_settings")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (fetchError) throw fetchError;
      
      // If no settings exist, create default
      if (!data) {
        const { data: newSettings, error: insertError } = await supabase
          .from("company_settings")
          .insert({
            company_name: "CetakNow Sdn Bhd",
            quotation_prefix: "QT",
            invoice_prefix: "INV",
            po_prefix: "PO",
            receipt_prefix: "RCP",
            do_prefix: "DO",
          })
          .select()
          .single();
        
        if (insertError) {
          console.error("Failed to create default settings:", insertError);
          // Use fallback settings
          companySettings.value = {
            id: "",
            company_name: "CetakNow Sdn Bhd",
            address: null,
            city: null,
            state: null,
            postal_code: null,
            country: "Malaysia",
            phone: null,
            fax: null,
            email: null,
            website: null,
            registration_number: null,
            tax_number: null,
            sst_number: null,
            logo_url: null,
            quotation_prefix: "QT",
            invoice_prefix: "INV",
            po_prefix: "PO",
            receipt_prefix: "RCP",
            do_prefix: "DO",
            default_payment_terms: null,
            default_quotation_validity: null,
            bank_name: null,
            bank_account_name: null,
            bank_account_number: null,
            bank_swift_code: null,
          };
          return { data: companySettings.value, error: null };
        }
        companySettings.value = newSettings;
        return { data: newSettings, error: null };
      }
      
      companySettings.value = data;
      return { data, error: null };
    } catch (err) {
      console.error("Error fetching company settings:", err);
      return { data: null, error: err instanceof Error ? err.message : "Failed to fetch settings" };
    }
  }

  async function updateCompanySettings(settings: Partial<CompanySettings>) {
    try {
      loading.value = true;
      
      const { data, error: updateError } = await supabase
        .from("company_settings")
        .update({
          ...settings,
          updated_at: new Date().toISOString(),
        })
        .eq("id", companySettings.value?.id)
        .select()
        .single();

      if (updateError) throw updateError;
      companySettings.value = data;
      return { data, error: null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Failed to update settings" };
    } finally {
      loading.value = false;
    }
  }

  async function fetchDocuments(
    type?: DocumentType,
    status?: DocumentStatus,
    page = 1,
    limit = 10,
    searchQuery?: string,
    forceRefresh = false
  ) {
    // Check if we can use cached data (same type, no filters, page 1, within cache duration)
    const now = Date.now();
    const isCacheValid = !forceRefresh &&
      type === loadedDocumentType.value &&
      !status &&
      !searchQuery &&
      page === 1 &&
      documents.value.length > 0 &&
      (now - lastFetchTime.value) < CACHE_DURATION;

    if (isCacheValid) {
      // Use cached data, no loading needed
      return;
    }

    try {
      loading.value = true;
      error.value = null;
      currentPage.value = page;
      pageSize.value = limit;

      let query = supabase
        .from("documents")
        .select("*, customer:customers(*), salesperson:salesperson_id(id, first_name, last_name)", { count: "exact" });

      if (type) {
        query = query.eq("document_type", type);
      }

      if (status) {
        query = query.eq("status", status);
      }

      if (searchQuery) {
        query = query.or(`document_number.ilike.%${searchQuery}%,reference_number.ilike.%${searchQuery}%`);
      }

      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data, error: fetchError, count } = await query
        .order("created_at", { ascending: false })
        .range(from, to);

      if (fetchError) throw fetchError;
      
      documents.value = data || [];
      totalCount.value = count || 0;
      
      // Update cache tracking
      loadedDocumentType.value = type || null;
      lastFetchTime.value = now;
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch documents";
      console.error("Error fetching documents:", err);
    } finally {
      loading.value = false;
    }
  }

  async function getDocument(idOrNumber: string) {
    try {
      loading.value = true;
      error.value = null;

      // Check if it's a UUID or document number
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrNumber);
      const filterColumn = isUUID ? "id" : "document_number";

      const { data, error: fetchError } = await supabase
        .from("documents")
        .select(`
          *,
          customer:customers(*),
          items:document_items(*, product:products(*))
        `)
        .eq(filterColumn, idOrNumber)
        .order("sort_order", { foreignTable: "document_items", ascending: true })
        .single();

      if (fetchError) throw fetchError;
      
      console.log("Fetched document:", data);
      currentDocument.value = data;
      return { data, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch document";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function createDocument(formData: DocumentFormData) {
    try {
      loading.value = true;
      error.value = null;

      const { data: { user } } = await supabase.auth.getUser();

      // Generate document number - try RPC first, fallback to client-side
      let docNumber: string;
      const { data: rpcNumber, error: rpcError } = await supabase.rpc("generate_document_number", {
        doc_type: formData.document_type,
      });

      if (rpcError || !rpcNumber) {
        // Fallback: generate client-side
        const prefixes: Record<DocumentType, string> = {
          quotation: "QT",
          invoice: "INV",
          purchase_order: "PO",
          receipt: "RCP",
          delivery_order: "DO",
        };
        const prefix = prefixes[formData.document_type];
        const year = new Date().getFullYear().toString().slice(-2);
        const random = Math.floor(Math.random() * 99999).toString().padStart(5, "0");
        docNumber = `${prefix}${year}-${random}`;
      } else {
        docNumber = rpcNumber;
      }

      const { items, ...documentData } = formData;

      // Calculate totals from items
      let subtotal = 0;
      let taxAmount = 0;
      if (items && items.length > 0) {
        items.forEach(item => {
          const qty = Number(item.quantity) || 0;
          const price = Number(item.unit_price) || 0;
          const discount = Number(item.discount_percent) || 0;
          const tax = Number(item.tax_rate) || 0;
          const itemSubtotal = qty * price * (1 - discount / 100);
          subtotal += itemSubtotal;
          taxAmount += itemSubtotal * tax / 100;
        });
      }
      const discountAmount = Number(documentData.discount_amount) || 0;
      const totalAmount = subtotal + taxAmount - discountAmount;

      // Prepare insert data - only include fields that exist in the table
      // Convert empty strings to null for date fields
      const insertData = {
        document_type: documentData.document_type,
        document_number: docNumber,
        reference_number: documentData.reference_number || null,
        customer_id: documentData.customer_id || null,
        issue_date: documentData.issue_date && documentData.issue_date !== "" 
          ? documentData.issue_date 
          : new Date().toISOString().split("T")[0],
        due_date: documentData.due_date && documentData.due_date !== "" 
          ? documentData.due_date 
          : null,
        delivery_date: documentData.delivery_date && documentData.delivery_date !== "" 
          ? documentData.delivery_date 
          : null,
        status: documentData.status || "draft",
        subtotal: subtotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        notes: documentData.notes || null,
        terms: documentData.terms || null,
        footer_note: documentData.footer_note || null,
        salesperson_id: documentData.salesperson_id || null,
        created_by: user?.id,
      };

      console.log("Inserting document:", insertData);

      // Create document
      const { data: doc, error: insertError } = await supabase
        .from("documents")
        .insert(insertData)
        .select()
        .single();

      if (insertError) {
        console.error("Document insert error:", insertError);
        throw insertError;
      }

      // Insert items if provided
      if (items && items.length > 0) {
        const itemsWithDocId = items.map((item, index) => {
          // Remove id and product fields, keep only database columns
          const { id, product, ...itemWithoutId } = item as any;
          return {
            document_id: doc.id,
            product_id: itemWithoutId.product_id || null,
            description: itemWithoutId.description || "",
            quantity: itemWithoutId.quantity || 1,
            unit: itemWithoutId.unit || "pcs",
            unit_price: itemWithoutId.unit_price || 0,
            discount_percent: itemWithoutId.discount_percent || 0,
            tax_rate: itemWithoutId.tax_rate || 0,
            subtotal: (itemWithoutId.quantity || 1) * (itemWithoutId.unit_price || 0) * (1 - (itemWithoutId.discount_percent || 0) / 100),
            tax_amount: 0,
            total: 0,
            sort_order: index,
          };
        });

        console.log("Inserting items:", itemsWithDocId);

        const { data: insertedItems, error: itemsError } = await supabase
          .from("document_items")
          .insert(itemsWithDocId)
          .select();

        console.log("Inserted items result:", insertedItems, itemsError);

        if (itemsError) throw itemsError;
      }

      // Fetch complete document with items
      await getDocument(doc.id);

      // If this is an invoice, automatically create a design job
      if (formData.document_type === "invoice" && currentDocument.value) {
        try {
          const designJobsStore = useDesignJobsStore();
          const customerName = currentDocument.value.customer?.company_name || "Unknown Customer";
          await designJobsStore.createJob({
            invoice_id: doc.id,
            title: `${docNumber} - ${customerName}`,
            status: "pending",
            deadline: currentDocument.value.due_date || null,
          });
          console.log("Design job created for invoice:", docNumber);
        } catch (designErr) {
          console.error("Failed to create design job:", designErr);
          // Don't fail the invoice creation if design job fails
        }
      }

      return { data: currentDocument.value, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create document";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function updateDocument(id: string, formData: Partial<DocumentFormData>) {
    try {
      loading.value = true;
      error.value = null;

      const { items, ...documentData } = formData;

      // Calculate totals from items
      let subtotal = 0;
      let taxAmount = 0;
      if (items && items.length > 0) {
        items.forEach(item => {
          const qty = Number(item.quantity) || 0;
          const price = Number(item.unit_price) || 0;
          const discount = Number(item.discount_percent) || 0;
          const tax = Number(item.tax_rate) || 0;
          const itemSubtotal = qty * price * (1 - discount / 100);
          subtotal += itemSubtotal;
          taxAmount += itemSubtotal * tax / 100;
        });
      }
      const discountAmount = Number(documentData.discount_amount) || 0;
      const totalAmount = subtotal + taxAmount - discountAmount;

      // Clean up empty strings to null for date fields
      const cleanedData = {
        ...documentData,
        due_date: documentData.due_date || null,
        delivery_date: documentData.delivery_date || null,
        reference_number: documentData.reference_number || null,
        notes: documentData.notes || null,
        terms: documentData.terms || null,
        footer_note: documentData.footer_note || null,
        linked_quotation_id: documentData.linked_quotation_id || null,
        linked_invoice_id: documentData.linked_invoice_id || null,
        linked_po_id: documentData.linked_po_id || null,
        subtotal: subtotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
      };

      // Update document
      const { error: updateError } = await supabase
        .from("documents")
        .update({
          ...cleanedData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (updateError) {
        console.error("Update document error:", updateError, "Data:", documentData);
        throw updateError;
      }

      // Update items if provided
      if (items) {
        // Delete existing items
        await supabase.from("document_items").delete().eq("document_id", id);

        // Insert new items
        if (items.length > 0) {
          const itemsWithDocId = items.map((item, index) => {
            // Remove id and product fields, keep only database columns
            const { id: itemId, product, ...itemWithoutId } = item as any;
            return {
              document_id: id,
              product_id: itemWithoutId.product_id || null,
              description: itemWithoutId.description || "",
              quantity: itemWithoutId.quantity || 1,
              unit: itemWithoutId.unit || "pcs",
              unit_price: itemWithoutId.unit_price || 0,
              discount_percent: itemWithoutId.discount_percent || 0,
              tax_rate: itemWithoutId.tax_rate || 0,
              subtotal: (itemWithoutId.quantity || 1) * (itemWithoutId.unit_price || 0) * (1 - (itemWithoutId.discount_percent || 0) / 100),
              tax_amount: 0,
              total: 0,
              sort_order: index,
            };
          });

          console.log("Updating items:", itemsWithDocId);

          const { error: itemsError } = await supabase
            .from("document_items")
            .insert(itemsWithDocId);

          if (itemsError) throw itemsError;
        }
      }

      // Fetch updated document
      await getDocument(id);

      return { data: currentDocument.value, error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update document";
      error.value = message;
      return { data: null, error: message };
    } finally {
      loading.value = false;
    }
  }

  async function deleteDocument(id: string) {
    try {
      loading.value = true;
      error.value = null;

      const { error: deleteError } = await supabase
        .from("documents")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      documents.value = documents.value.filter((d) => d.id !== id);
      return { error: null };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete document";
      error.value = message;
      return { error: message };
    } finally {
      loading.value = false;
    }
  }

  async function updateDocumentStatus(id: string, status: DocumentStatus) {
    try {
      loading.value = true;

      const updateData: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };

      if (status === "approved") {
        const { data: { user } } = await supabase.auth.getUser();
        updateData.approved_by = user?.id;
        updateData.approved_at = new Date().toISOString();
      }

      const { error: updateError } = await supabase
        .from("documents")
        .update(updateData)
        .eq("id", id);

      if (updateError) throw updateError;

      // Update local state
      const index = documents.value.findIndex((d) => d.id === id);
      if (index !== -1) {
        documents.value[index].status = status;
      }

      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to update status" };
    } finally {
      loading.value = false;
    }
  }

  async function addPayment(documentId: string, amount: number, paymentMethod: string, reference?: string, notes?: string) {
    try {
      loading.value = true;

      const { data: { user } } = await supabase.auth.getUser();

      const { error: insertError } = await supabase
        .from("payments")
        .insert({
          document_id: documentId,
          amount,
          payment_method: paymentMethod,
          reference_number: reference,
          notes,
          created_by: user?.id,
        });

      if (insertError) throw insertError;

      // Refresh document to get updated paid_amount
      await getDocument(documentId);

      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to add payment" };
    } finally {
      loading.value = false;
    }
  }

  async function convertDocument(sourceId: string, targetType: DocumentType) {
    try {
      loading.value = true;

      // Get source document with items
      const { data: source, error: fetchError } = await getDocument(sourceId);
      if (fetchError || !source) throw new Error(fetchError || "Source document not found");

      // Create new document based on source
      const formData: DocumentFormData = {
        document_type: targetType,
        customer_id: source.customer_id || undefined,
        notes: source.notes || undefined,
        terms: source.terms || undefined,
        items: source.items?.map((item: DocumentItem) => ({
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unit_price: item.unit_price,
          discount_percent: item.discount_percent,
          tax_rate: item.tax_rate,
        })),
      };

      // Link to source document
      if (source.document_type === "quotation") {
        formData.linked_quotation_id = sourceId;
      } else if (source.document_type === "invoice") {
        formData.linked_invoice_id = sourceId;
      }

      const result = await createDocument(formData);
      return result;
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : "Failed to convert document" };
    } finally {
      loading.value = false;
    }
  }

  function getStatusColor(status: DocumentStatus) {
    const colors: Record<DocumentStatus, string> = {
      draft: "bg-slate-200 text-slate-600",
      pending: "bg-warning/20 text-warning",
      approved: "bg-primary/20 text-primary",
      sent: "bg-info/20 text-info",
      paid: "bg-success/20 text-success",
      partial: "bg-amber-200 text-amber-700",
      overdue: "bg-danger/20 text-danger",
      cancelled: "bg-slate-300 text-slate-500",
      completed: "bg-success/20 text-success",
      outstanding: "bg-slate-200 text-slate-600",
      coming_due: "bg-amber-100 text-amber-700",
    };
    return colors[status] || "bg-slate-200 text-slate-600";
  }

  function getDocumentTypeLabel(type: DocumentType) {
    const labels: Record<DocumentType, string> = {
      quotation: "Quotation",
      invoice: "Invoice",
      purchase_order: "Purchase Order",
      receipt: "Receipt",
      delivery_order: "Delivery Order",
    };
    return labels[type];
  }

  return {
    documents,
    currentDocument,
    companySettings,
    loading,
    error,
    currentPage,
    pageSize,
    totalCount,
    totalPages,
    fetchCompanySettings,
    updateCompanySettings,
    fetchDocuments,
    getDocument,
    createDocument,
    updateDocument,
    deleteDocument,
    updateDocumentStatus,
    addPayment,
    convertDocument,
    getStatusColor,
    getDocumentTypeLabel,
  };
});
