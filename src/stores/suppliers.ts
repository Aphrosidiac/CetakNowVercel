import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface Supplier {
    id: string;
    supplier_code: string;
    supplier_name: string;
    contact_person: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
    country: string;
    tax_id: string | null;
    payment_terms: string | null;
    bank_name: string | null;
    bank_account: string | null;
    notes: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface SupplierInput {
    supplier_code: string;
    supplier_name: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
    tax_id?: string;
    payment_terms?: string;
    bank_name?: string;
    bank_account?: string;
    notes?: string;
    is_active?: boolean;
}

interface SuppliersState {
    suppliers: Supplier[];
    loading: boolean;
    error: string | null;
}

export const useSuppliersStore = defineStore("suppliers", {
    state: (): SuppliersState => ({
        suppliers: [],
        loading: false,
        error: null,
    }),

    getters: {
        activeSuppliers: (state) => state.suppliers.filter((s) => s.is_active),

        getSupplierById: (state) => (id: string) => {
            return state.suppliers.find((s) => s.id === id);
        },

        getSupplierByCode: (state) => (code: string) => {
            return state.suppliers.find((s) => s.supplier_code === code);
        },
    },

    actions: {
        async fetchSuppliers() {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("suppliers")
                    .select("*")
                    .order("supplier_name", { ascending: true });

                if (error) throw error;
                this.suppliers = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch suppliers";
            } finally {
                this.loading = false;
            }
        },

        async createSupplier(input: SupplierInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("suppliers")
                    .insert([input])
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    this.suppliers.push(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create supplier";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateSupplier(id: string, input: Partial<SupplierInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("suppliers")
                    .update(input)
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.suppliers.findIndex((s) => s.id === id);
                    if (index !== -1) {
                        this.suppliers[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update supplier";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteSupplier(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("suppliers")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.suppliers = this.suppliers.filter((s) => s.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete supplier";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async generateSupplierCode(): Promise<string> {
            const count = this.suppliers.length + 1;
            return `SUP-${String(count).padStart(4, "0")}`;
        },
    },
});
