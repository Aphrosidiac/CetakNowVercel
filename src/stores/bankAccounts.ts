import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface BankAccount {
    id: string;
    bank_name: string;
    account_number: string;
    account_name: string;
    account_type: string;
    current_balance: number;
    currency: string;
    is_active: boolean;
    notes: string | null;
    created_at: string;
    updated_at: string;
}

export interface BankAccountInput {
    bank_name: string;
    account_number: string;
    account_name: string;
    account_type?: string;
    current_balance?: number;
    currency?: string;
    is_active?: boolean;
    notes?: string | null;
}

interface BankAccountsState {
    accounts: BankAccount[];
    loading: boolean;
    error: string | null;
}

export const useBankAccountsStore = defineStore("bankAccounts", {
    state: (): BankAccountsState => ({
        accounts: [],
        loading: false,
        error: null,
    }),

    getters: {
        activeAccounts: (state) => state.accounts.filter((a) => a.is_active),
        
        getAccountById: (state) => (id: string) => {
            return state.accounts.find((a) => a.id === id);
        },

        totalBalance: (state) => {
            return state.accounts
                .filter((a) => a.is_active)
                .reduce((sum, a) => sum + Number(a.current_balance), 0);
        },
    },

    actions: {
        async fetchAccounts() {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("bank_accounts")
                    .select("*")
                    .order("bank_name");

                if (error) throw error;
                this.accounts = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch bank accounts";
            } finally {
                this.loading = false;
            }
        },

        async createAccount(input: BankAccountInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("bank_accounts")
                    .insert([input])
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    this.accounts.push(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create bank account";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateAccount(id: string, input: Partial<BankAccountInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("bank_accounts")
                    .update(input)
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.accounts.findIndex((a) => a.id === id);
                    if (index !== -1) {
                        this.accounts[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update bank account";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteAccount(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("bank_accounts")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.accounts = this.accounts.filter((a) => a.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete bank account";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateBalance(id: string, amount: number, operation: "add" | "subtract") {
            const account = this.accounts.find((a) => a.id === id);
            if (!account) return { error: "Account not found" };

            const newBalance = operation === "add" 
                ? Number(account.current_balance) + amount 
                : Number(account.current_balance) - amount;

            return this.updateAccount(id, { current_balance: newBalance });
        },
    },
});
