import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface PosSetting {
    id: string;
    setting_key: string;
    setting_value: string;
    description: string | null;
    created_at: string;
    updated_at: string;
}

interface PosSettingsState {
    settings: Record<string, string>;
    loading: boolean;
    error: string | null;
}

export const usePosSettingsStore = defineStore("posSettings", {
    state: (): PosSettingsState => ({
        settings: {},
        loading: false,
        error: null,
    }),

    getters: {
        taxRate: (state) => parseFloat(state.settings.tax_rate || "6"),
        taxName: (state) => state.settings.tax_name || "SST",
        taxEnabled: (state) => state.settings.tax_enabled === "true",
        currency: (state) => state.settings.currency || "MYR",
        currencySymbol: (state) => state.settings.currency_symbol || "RM",
        receiptHeader: (state) => state.settings.receipt_header || "CetakNow Printing Services",
        receiptFooter: (state) => state.settings.receipt_footer || "Thank you for your business!",
        receiptAddress: (state) => state.settings.receipt_address || "",
        receiptPhone: (state) => state.settings.receipt_phone || "",
    },

    actions: {
        async fetchSettings() {
            this.loading = true;
            this.error = null;

            try {
                console.log("Fetching POS settings...");
                const { data, error } = await supabase
                    .from("pos_settings")
                    .select("*");

                console.log("POS settings result:", { data, error });
                if (error) throw error;

                // Convert array to key-value object
                this.settings = (data || []).reduce((acc, item) => {
                    acc[item.setting_key] = item.setting_value;
                    return acc;
                }, {} as Record<string, string>);
                console.log("POS settings loaded:", this.settings);
            } catch (err: unknown) {
                console.error("POS settings fetch error:", err);
                this.error = err instanceof Error ? err.message : "Failed to fetch POS settings";
            } finally {
                this.loading = false;
            }
        },

        async updateSetting(key: string, value: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("pos_settings")
                    .update({ setting_value: value })
                    .eq("setting_key", key);

                if (error) throw error;

                this.settings[key] = value;
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update setting";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateMultipleSettings(updates: Record<string, string>) {
            this.loading = true;
            this.error = null;

            try {
                for (const [key, value] of Object.entries(updates)) {
                    const { error } = await supabase
                        .from("pos_settings")
                        .update({ setting_value: value })
                        .eq("setting_key", key);

                    if (error) throw error;
                    this.settings[key] = value;
                }
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update settings";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        // Calculate tax amount
        calculateTax(subtotal: number): number {
            if (!this.taxEnabled) return 0;
            return subtotal * (this.taxRate / 100);
        },

        // Format currency
        formatCurrency(amount: number): string {
            return `${this.currencySymbol} ${amount.toFixed(2)}`;
        },
    },
});
