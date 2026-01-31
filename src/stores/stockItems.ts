import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export type StockCategory = "paper" | "ink" | "plate" | "chemical" | "spare_parts" | "packaging" | "other";
export type StockStatus = "available" | "reserved" | "low_stock" | "out_of_stock" | "discontinued";

export interface StockItem {
    id: string;
    stock_code: string;
    item_name: string;
    category: StockCategory;
    specifications: Record<string, unknown> | null;
    supplier_id: string | null;
    rack_location: string | null;
    quantity: number;
    unit: string;
    min_stock_level: number;
    unit_cost: number;
    date_received: string | null;
    expiry_date: string | null;
    batch_number: string | null;
    status: StockStatus;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
    // Joined data
    supplier?: {
        id: string;
        supplier_name: string;
        supplier_code: string;
    };
}

export interface StockItemInput {
    item_name: string;
    category: StockCategory;
    specifications?: Record<string, unknown>;
    supplier_id?: string | null;
    rack_location?: string;
    quantity: number;
    unit: string;
    min_stock_level?: number;
    unit_cost?: number;
    date_received?: string;
    expiry_date?: string | null;
    batch_number?: string;
    notes?: string;
}

export interface RackLocation {
    id: string;
    location_code: string;
    location_name: string;
    zone: string | null;
    row_number: string | null;
    shelf_number: string | null;
    capacity: string | null;
    notes: string | null;
    is_active: boolean;
}

interface StockItemsState {
    stockItems: StockItem[];
    rackLocations: RackLocation[];
    loading: boolean;
    error: string | null;
}

export const useStockItemsStore = defineStore("stockItems", {
    state: (): StockItemsState => ({
        stockItems: [],
        rackLocations: [],
        loading: false,
        error: null,
    }),

    getters: {
        getStockById: (state) => (id: string) => {
            return state.stockItems.find((s) => s.id === id);
        },

        getStockByCode: (state) => (code: string) => {
            return state.stockItems.find((s) => s.stock_code === code);
        },

        getStockByCategory: (state) => (category: StockCategory) => {
            return state.stockItems.filter((s) => s.category === category);
        },

        getStockByRack: (state) => (rackLocation: string) => {
            return state.stockItems.filter((s) => s.rack_location === rackLocation);
        },

        lowStockItems: (state) => state.stockItems.filter(
            (s) => s.status === "low_stock" || s.status === "out_of_stock"
        ),

        discontinuedItems: (state) => state.stockItems.filter((s) => s.status === "discontinued"),

        // Active stock items (excludes discontinued)
        activeStockItems: (state) => state.stockItems.filter((s) => s.status !== "discontinued"),

        stockStats: (state) => ({
            total: state.stockItems.length,
            available: state.stockItems.filter((s) => s.status === "available").length,
            lowStock: state.stockItems.filter((s) => s.status === "low_stock").length,
            outOfStock: state.stockItems.filter((s) => s.status === "out_of_stock").length,
            reserved: state.stockItems.filter((s) => s.status === "reserved").length,
        }),

        categories: () => [
            { value: "paper", label: "Paper" },
            { value: "ink", label: "Ink" },
            { value: "plate", label: "Plate" },
            { value: "chemical", label: "Chemical" },
            { value: "spare_parts", label: "Spare Parts" },
            { value: "packaging", label: "Packaging" },
            { value: "other", label: "Other" },
        ],

        activeRackLocations: (state) => state.rackLocations.filter((r) => r.is_active),

        // Stock items with quantity > 0 for job creation dropdown
        availableStock: (state) => state.stockItems.filter((s) => s.quantity > 0),
    },

    actions: {
        async fetchStockItems() {
            this.loading = true;
            this.error = null;

            try {
                console.log("Fetching stock items from database...");
                const { data, error } = await supabase
                    .from("stock_items")
                    .select(`
            *,
            supplier:suppliers(id, supplier_name, supplier_code)
          `)
                    .order("created_at", { ascending: false });

                if (error) {
                    console.error("Stock fetch error:", error);
                    throw error;
                }
                console.log("Stock items fetched:", data?.map(s => ({ name: s.item_name, qty: s.quantity })));
                this.stockItems = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch stock items";
            } finally {
                this.loading = false;
            }
        },

        async fetchRackLocations() {
            try {
                const { data, error } = await supabase
                    .from("rack_locations")
                    .select("*")
                    .eq("is_active", true)
                    .order("location_code", { ascending: true });

                if (error) throw error;
                this.rackLocations = data || [];
            } catch (err: unknown) {
                console.error("Failed to fetch rack locations:", err);
            }
        },

        async generateStockCode(): Promise<string> {
            try {
                const { data, error } = await supabase.rpc("generate_stock_code");
                if (error) throw error;
                return data as string;
            } catch {
                // Fallback: generate locally
                const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
                const count = this.stockItems.filter(
                    (s) => s.stock_code.startsWith(`STK-${today}`)
                ).length + 1;
                return `STK-${today}-${String(count).padStart(4, "0")}`;
            }
        },

        async createStockItem(input: StockItemInput) {
            this.loading = true;
            this.error = null;

            try {
                // Generate stock code
                const stock_code = await this.generateStockCode();

                const { data, error } = await supabase
                    .from("stock_items")
                    .insert([{
                        ...input,
                        stock_code,
                        date_received: input.date_received || new Date().toISOString(),
                    }])
                    .select(`
            *,
            supplier:suppliers(id, supplier_name, supplier_code)
          `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.stockItems.unshift(data);

                    // Record stock transaction
                    await this.recordTransaction(data.id, "in", input.quantity, "Initial stock entry");
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create stock item";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateStockItem(id: string, input: Partial<StockItemInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("stock_items")
                    .update(input)
                    .eq("id", id)
                    .select(`
            *,
            supplier:suppliers(id, supplier_name, supplier_code)
          `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.stockItems.findIndex((s) => s.id === id);
                    if (index !== -1) {
                        this.stockItems[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update stock item";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async adjustStock(id: string, quantity: number, type: "in" | "out", notes?: string) {
            const item = this.stockItems.find((s) => s.id === id);
            if (!item) return { error: "Stock item not found" };

            const newQuantity = type === "in"
                ? item.quantity + quantity
                : item.quantity - quantity;

            if (newQuantity < 0) {
                return { error: "Insufficient stock" };
            }

            const result = await this.updateStockItem(id, { quantity: newQuantity });

            if (!result.error) {
                await this.recordTransaction(id, type, quantity, notes);
            }

            return result;
        },

        async recordTransaction(
            stockItemId: string,
            type: "in" | "out" | "adjustment",
            quantity: number,
            notes?: string
        ) {
            try {
                const item = this.stockItems.find((s) => s.id === stockItemId);

                await supabase.from("stock_transactions").insert([{
                    stock_item_id: stockItemId,
                    transaction_type: type,
                    quantity,
                    previous_qty: item ? item.quantity - (type === "in" ? quantity : -quantity) : 0,
                    new_qty: item?.quantity || 0,
                    notes,
                }]);
            } catch (err) {
                console.error("Failed to record transaction:", err);
            }
        },

        async deleteStockItem(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("stock_items")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.stockItems = this.stockItems.filter((s) => s.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete stock item";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async toggleDiscontinued(id: string) {
            const item = this.stockItems.find((s) => s.id === id);
            if (!item) return { error: "Stock item not found" };

            const newStatus: StockStatus = item.status === "discontinued" 
                ? (item.quantity <= 0 ? "out_of_stock" : item.quantity <= item.min_stock_level ? "low_stock" : "available")
                : "discontinued";

            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("stock_items")
                    .update({ status: newStatus })
                    .eq("id", id)
                    .select(`
                        *,
                        supplier:suppliers(id, supplier_name, supplier_code)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.stockItems.findIndex((s) => s.id === id);
                    if (index !== -1) {
                        this.stockItems[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update stock status";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
