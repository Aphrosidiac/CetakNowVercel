import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface OrderDesign {
    id: string;
    transaction_id: string | null;
    transaction_item_id: string | null; // Links to specific product in order
    design_data: object;
    thumbnail: string | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface OrderDesignInput {
    transaction_id?: string | null;
    transaction_item_id?: string | null; // Links to specific product in order
    design_data: object;
    thumbnail?: string | null;
    notes?: string | null;
}

interface OrderDesignsState {
    designs: OrderDesign[];
    currentDesign: OrderDesign | null;
    loading: boolean;
    error: string | null;
}

export const useOrderDesignsStore = defineStore("orderDesigns", {
    state: (): OrderDesignsState => ({
        designs: [],
        currentDesign: null,
        loading: false,
        error: null,
    }),

    getters: {
        getDesignById: (state) => (id: string) => {
            return state.designs.find((d) => d.id === id);
        },

        getDesignsByTransaction: (state) => (transactionId: string) => {
            return state.designs.filter((d) => d.transaction_id === transactionId);
        },
    },

    actions: {
        async fetchDesigns() {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("order_designs")
                    .select("*")
                    .order("created_at", { ascending: false });

                if (error) throw error;
                this.designs = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch designs";
            } finally {
                this.loading = false;
            }
        },

        async fetchDesignsByTransaction(transactionId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("order_designs")
                    .select("*")
                    .eq("transaction_id", transactionId)
                    .order("created_at", { ascending: false });

                if (error) throw error;
                return data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch designs";
                return [];
            } finally {
                this.loading = false;
            }
        },

        async createDesign(input: OrderDesignInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("order_designs")
                    .insert([input])
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    this.designs.unshift(data);
                    this.currentDesign = data;
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create design";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateDesign(id: string, input: Partial<OrderDesignInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("order_designs")
                    .update(input)
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.designs.findIndex((d) => d.id === id);
                    if (index !== -1) {
                        this.designs[index] = data;
                    }
                    if (this.currentDesign?.id === id) {
                        this.currentDesign = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update design";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteDesign(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("order_designs")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.designs = this.designs.filter((d) => d.id !== id);
                if (this.currentDesign?.id === id) {
                    this.currentDesign = null;
                }
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete design";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async linkDesignToTransaction(designId: string, transactionId: string) {
            return this.updateDesign(designId, { transaction_id: transactionId });
        },

        setCurrentDesign(design: OrderDesign | null) {
            this.currentDesign = design;
        },

        clearCurrentDesign() {
            this.currentDesign = null;
        },
    },
});
