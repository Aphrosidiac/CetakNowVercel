import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface BankStatement {
    id: string;
    bank_account_id: string;
    statement_month: number;
    statement_year: number;
    opening_balance: number;
    closing_balance: number;
    total_credits: number;
    total_debits: number;
    file_url: string | null;
    notes: string | null;
    uploaded_by: string | null;
    created_at: string;
    updated_at: string;
    bank_account?: { id: string; bank_name: string; account_number: string };
}

export interface BankStatementInput {
    bank_account_id: string;
    statement_month: number;
    statement_year: number;
    opening_balance: number;
    closing_balance: number;
    total_credits?: number;
    total_debits?: number;
    file_url?: string | null;
    notes?: string | null;
}

interface BankStatementsState {
    statements: BankStatement[];
    loading: boolean;
    error: string | null;
}

export const useBankStatementsStore = defineStore("bankStatements", {
    state: (): BankStatementsState => ({
        statements: [],
        loading: false,
        error: null,
    }),

    getters: {
        getStatementsByAccount: (state) => (accountId: string) => {
            return state.statements.filter((s) => s.bank_account_id === accountId);
        },

        getStatementsByYear: (state) => (year: number) => {
            return state.statements.filter((s) => s.statement_year === year);
        },

        getStatement: (state) => (accountId: string, month: number, year: number) => {
            return state.statements.find(
                (s) => s.bank_account_id === accountId && s.statement_month === month && s.statement_year === year
            );
        },
    },

    actions: {
        async fetchStatements(filters?: { bankAccountId?: string; year?: number }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("bank_statements")
                    .select(`
                        *,
                        bank_account:bank_accounts(id, bank_name, account_number)
                    `)
                    .order("statement_year", { ascending: false })
                    .order("statement_month", { ascending: false });

                if (filters?.bankAccountId) {
                    query = query.eq("bank_account_id", filters.bankAccountId);
                }
                if (filters?.year) {
                    query = query.eq("statement_year", filters.year);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.statements = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch bank statements";
            } finally {
                this.loading = false;
            }
        },

        async createStatement(input: BankStatementInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("bank_statements")
                    .insert([input])
                    .select(`
                        *,
                        bank_account:bank_accounts(id, bank_name, account_number)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.statements.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create bank statement";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateStatement(id: string, input: Partial<BankStatementInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("bank_statements")
                    .update(input)
                    .eq("id", id)
                    .select(`
                        *,
                        bank_account:bank_accounts(id, bank_name, account_number)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.statements.findIndex((s) => s.id === id);
                    if (index !== -1) {
                        this.statements[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update bank statement";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteStatement(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("bank_statements")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.statements = this.statements.filter((s) => s.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete bank statement";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
