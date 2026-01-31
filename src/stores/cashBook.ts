import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface CashBookEntry {
    id: string;
    transaction_date: string;
    entry_type: "income" | "expense";
    category: string;
    description: string;
    reference_type: string | null;
    reference_id: string | null;
    amount: number;
    bank_account_id: string | null;
    balance_after: number | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    bank_account?: { id: string; bank_name: string; account_number: string };
}

export interface CashBookInput {
    transaction_date: string;
    entry_type: "income" | "expense";
    category: string;
    description: string;
    reference_type?: string | null;
    reference_id?: string | null;
    amount: number;
    bank_account_id?: string | null;
    notes?: string | null;
}

interface CashBookState {
    entries: CashBookEntry[];
    loading: boolean;
    error: string | null;
}

export const useCashBookStore = defineStore("cashBook", {
    state: (): CashBookState => ({
        entries: [],
        loading: false,
        error: null,
    }),

    getters: {
        incomeEntries: (state) => state.entries.filter((e) => e.entry_type === "income"),
        expenseEntries: (state) => state.entries.filter((e) => e.entry_type === "expense"),

        totalIncome: (state) => {
            return state.entries
                .filter((e) => e.entry_type === "income")
                .reduce((sum, e) => sum + Number(e.amount), 0);
        },

        totalExpense: (state) => {
            return state.entries
                .filter((e) => e.entry_type === "expense")
                .reduce((sum, e) => sum + Number(e.amount), 0);
        },

        netBalance: (state) => {
            const income = state.entries
                .filter((e) => e.entry_type === "income")
                .reduce((sum, e) => sum + Number(e.amount), 0);
            const expense = state.entries
                .filter((e) => e.entry_type === "expense")
                .reduce((sum, e) => sum + Number(e.amount), 0);
            return income - expense;
        },

        entriesByCategory: (state) => {
            const grouped: Record<string, { income: number; expense: number }> = {};
            state.entries.forEach((e) => {
                if (!grouped[e.category]) {
                    grouped[e.category] = { income: 0, expense: 0 };
                }
                if (e.entry_type === "income") {
                    grouped[e.category].income += Number(e.amount);
                } else {
                    grouped[e.category].expense += Number(e.amount);
                }
            });
            return grouped;
        },
    },

    actions: {
        async fetchEntries(filters?: { 
            startDate?: string; 
            endDate?: string; 
            entryType?: string; 
            category?: string;
            bankAccountId?: string;
        }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("cash_book")
                    .select(`
                        *,
                        bank_account:bank_accounts(id, bank_name, account_number)
                    `)
                    .order("transaction_date", { ascending: false })
                    .order("created_at", { ascending: false });

                if (filters?.startDate) {
                    query = query.gte("transaction_date", filters.startDate);
                }
                if (filters?.endDate) {
                    query = query.lte("transaction_date", filters.endDate);
                }
                if (filters?.entryType) {
                    query = query.eq("entry_type", filters.entryType);
                }
                if (filters?.category) {
                    query = query.eq("category", filters.category);
                }
                if (filters?.bankAccountId) {
                    query = query.eq("bank_account_id", filters.bankAccountId);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.entries = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch cash book entries";
            } finally {
                this.loading = false;
            }
        },

        async createEntry(input: CashBookInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("cash_book")
                    .insert([input])
                    .select(`
                        *,
                        bank_account:bank_accounts(id, bank_name, account_number)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.entries.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create cash book entry";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteEntry(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("cash_book")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.entries = this.entries.filter((e) => e.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete entry";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateEntry(id: string, input: { description?: string; notes?: string | null }) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("cash_book")
                    .update(input)
                    .eq("id", id)
                    .select("*")
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.entries.findIndex((e) => e.id === id);
                    if (index !== -1) {
                        this.entries[index] = { ...this.entries[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update entry";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async recordSalesIncome(transactionId: string, amount: number, description: string, bankAccountId?: string) {
            return this.createEntry({
                transaction_date: new Date().toISOString().split("T")[0],
                entry_type: "income",
                category: "Sales",
                description,
                reference_type: "sales_transaction",
                reference_id: transactionId,
                amount,
                bank_account_id: bankAccountId,
            });
        },

        async recordExpensePayment(expenseId: string, amount: number, description: string, category: string, bankAccountId?: string) {
            return this.createEntry({
                transaction_date: new Date().toISOString().split("T")[0],
                entry_type: "expense",
                category,
                description,
                reference_type: "expense",
                reference_id: expenseId,
                amount,
                bank_account_id: bankAccountId,
            });
        },

        async recordPayrollPayment(payrollId: string, amount: number, employeeName: string, periodMonth: number, periodYear: number, bankAccountId?: string) {
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            return this.createEntry({
                transaction_date: new Date().toISOString().split("T")[0],
                entry_type: "expense",
                category: "Payroll",
                description: `Salary payment - ${employeeName} (${monthNames[periodMonth - 1]} ${periodYear})`,
                reference_type: "payroll",
                reference_id: payrollId,
                amount,
                bank_account_id: bankAccountId,
            });
        },

        async recordStaffClaimPayment(claimId: string, amount: number, employeeName: string, claimType: string, bankAccountId?: string) {
            return this.createEntry({
                transaction_date: new Date().toISOString().split("T")[0],
                entry_type: "expense",
                category: "Staff Claims",
                description: `${claimType} claim - ${employeeName}`,
                reference_type: "staff_claim",
                reference_id: claimId,
                amount,
                bank_account_id: bankAccountId,
            });
        },

        async deleteEntryByReference(referenceType: string, referenceId: string) {
            try {
                const { error } = await supabase
                    .from("cash_book")
                    .delete()
                    .eq("reference_type", referenceType)
                    .eq("reference_id", referenceId);

                if (error) throw error;
                this.entries = this.entries.filter(
                    (e) => !(e.reference_type === referenceType && e.reference_id === referenceId)
                );
                return { error: null };
            } catch (err: unknown) {
                return { error: err instanceof Error ? err.message : "Failed to delete entry" };
            }
        },

        async recordPayrollRefund(payrollId: string, amount: number, employeeName: string, periodMonth: number, periodYear: number, bankAccountId?: string) {
            const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
            return this.createEntry({
                transaction_date: new Date().toISOString().split("T")[0],
                entry_type: "income",
                category: "Refund - Payroll",
                description: `Payroll refund - ${employeeName} (${monthNames[periodMonth - 1]} ${periodYear})`,
                reference_type: "payroll_refund",
                reference_id: payrollId,
                amount,
                bank_account_id: bankAccountId,
            });
        },
    },
});
