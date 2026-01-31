import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";
import { useCashBookStore } from "./cashBook";

export interface CreditNote {
    id: string;
    credit_note_number: string;
    credit_type: "customer" | "supplier";
    customer_id: string | null;
    supplier_id: string | null;
    original_document_type: string | null;
    original_document_id: string | null;
    amount: number;
    reason: string;
    status: "pending" | "approved" | "applied" | "cancelled";
    applied_to_document_type: string | null;
    applied_to_document_id: string | null;
    notes: string | null;
    created_by: string | null;
    approved_by: string | null;
    approved_at: string | null;
    created_at: string;
    updated_at: string;
    customer?: { id: string; company_name: string };
    supplier?: { id: string; supplier_name: string };
}

export interface CreditNoteInput {
    credit_type: "customer" | "supplier";
    customer_id?: string | null;
    supplier_id?: string | null;
    original_document_type?: string | null;
    original_document_id?: string | null;
    amount: number;
    reason: string;
    status?: string;
    notes?: string | null;
}

interface CreditNotesState {
    creditNotes: CreditNote[];
    loading: boolean;
    error: string | null;
}

export const useCreditNotesStore = defineStore("creditNotes", {
    state: (): CreditNotesState => ({
        creditNotes: [],
        loading: false,
        error: null,
    }),

    getters: {
        customerCreditNotes: (state) => state.creditNotes.filter((cn) => cn.credit_type === "customer"),
        supplierCreditNotes: (state) => state.creditNotes.filter((cn) => cn.credit_type === "supplier"),
        pendingCreditNotes: (state) => state.creditNotes.filter((cn) => cn.status === "pending"),

        totalCustomerCredits: (state) => {
            return state.creditNotes
                .filter((cn) => cn.credit_type === "customer" && cn.status !== "cancelled")
                .reduce((sum, cn) => sum + Number(cn.amount), 0);
        },

        totalSupplierCredits: (state) => {
            return state.creditNotes
                .filter((cn) => cn.credit_type === "supplier" && cn.status !== "cancelled")
                .reduce((sum, cn) => sum + Number(cn.amount), 0);
        },
    },

    actions: {
        async fetchCreditNotes(filters?: { creditType?: string; status?: string; customerId?: string; supplierId?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("credit_notes")
                    .select(`
                        *,
                        customer:customers(id, company_name),
                        supplier:suppliers(id, supplier_name)
                    `)
                    .order("created_at", { ascending: false });

                if (filters?.creditType) {
                    query = query.eq("credit_type", filters.creditType);
                }
                if (filters?.status) {
                    query = query.eq("status", filters.status);
                }
                if (filters?.customerId) {
                    query = query.eq("customer_id", filters.customerId);
                }
                if (filters?.supplierId) {
                    query = query.eq("supplier_id", filters.supplierId);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.creditNotes = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch credit notes";
            } finally {
                this.loading = false;
            }
        },

        async generateCreditNoteNumber(): Promise<string> {
            const year = new Date().getFullYear();
            const month = String(new Date().getMonth() + 1).padStart(2, "0");
            const prefix = `CN-${year}${month}-`;

            const { data } = await supabase
                .from("credit_notes")
                .select("credit_note_number")
                .like("credit_note_number", `${prefix}%`)
                .order("credit_note_number", { ascending: false })
                .limit(1);

            let nextNum = 1;
            if (data && data.length > 0) {
                const lastNum = parseInt(data[0].credit_note_number.replace(prefix, ""), 10);
                nextNum = lastNum + 1;
            }

            return `${prefix}${String(nextNum).padStart(4, "0")}`;
        },

        async createCreditNote(input: CreditNoteInput) {
            this.loading = true;
            this.error = null;

            try {
                const credit_note_number = await this.generateCreditNoteNumber();
                const { data, error } = await supabase
                    .from("credit_notes")
                    .insert([{ ...input, credit_note_number }])
                    .select(`
                        *,
                        customer:customers(id, company_name),
                        supplier:suppliers(id, supplier_name)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.creditNotes.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create credit note";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateCreditNote(id: string, input: Partial<CreditNoteInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("credit_notes")
                    .update(input)
                    .eq("id", id)
                    .select(`
                        *,
                        customer:customers(id, company_name),
                        supplier:suppliers(id, supplier_name)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.creditNotes.findIndex((cn) => cn.id === id);
                    if (index !== -1) {
                        this.creditNotes[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update credit note";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async approveCreditNote(id: string, approvedBy: string) {
            return this.updateCreditNote(id, { status: "approved" });
        },

        async applyCreditNote(id: string, documentType: string, documentId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("credit_notes")
                    .update({
                        status: "applied",
                        applied_to_document_type: documentType,
                        applied_to_document_id: documentId,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.creditNotes.findIndex((cn) => cn.id === id);
                    if (index !== -1) {
                        this.creditNotes[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to apply credit note";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteCreditNote(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("credit_notes")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.creditNotes = this.creditNotes.filter((cn) => cn.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete credit note";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async markAsReceived(id: string, bankAccountId: string) {
            this.loading = true;
            this.error = null;

            try {
                const creditNote = this.creditNotes.find((cn) => cn.id === id);
                if (!creditNote) throw new Error("Credit note not found");

                // Add to bank account
                const { data: bankAccount, error: fetchError } = await supabase
                    .from("bank_accounts")
                    .select("current_balance")
                    .eq("id", bankAccountId)
                    .single();

                if (fetchError) throw fetchError;

                const newBalance = Number(bankAccount.current_balance) + Number(creditNote.amount);
                const { error: updateError } = await supabase
                    .from("bank_accounts")
                    .update({ current_balance: newBalance })
                    .eq("id", bankAccountId);

                if (updateError) throw updateError;

                // Update credit note status to applied
                const { data, error } = await supabase
                    .from("credit_notes")
                    .update({ status: "applied" })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.creditNotes.findIndex((cn) => cn.id === id);
                    if (index !== -1) {
                        this.creditNotes[index] = data;
                    }
                }

                // Record in cash book as income
                const cashBookStore = useCashBookStore();
                const partyName = creditNote.credit_type === "customer" 
                    ? creditNote.customer?.company_name || "Unknown Customer"
                    : creditNote.supplier?.supplier_name || "Unknown Supplier";
                
                await cashBookStore.createEntry({
                    transaction_date: new Date().toISOString().split("T")[0],
                    entry_type: "income",
                    category: `Credit Note - ${creditNote.credit_type === "customer" ? "Customer" : "Supplier"}`,
                    description: `${creditNote.credit_note_number} - ${partyName} - ${creditNote.reason}`,
                    reference_type: "credit_note",
                    reference_id: id,
                    amount: Number(creditNote.amount),
                    bank_account_id: bankAccountId,
                });

                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to mark as received";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async cancelCreditNote(id: string) {
            return this.updateCreditNote(id, { status: "cancelled" });
        },
    },
});
