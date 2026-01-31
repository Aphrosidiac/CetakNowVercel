import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";
import { useCashBookStore } from "./cashBook";

export interface ExpenseCategory {
    id: string;
    name: string;
    description: string | null;
    is_active: boolean;
    created_at: string;
}

export interface Expense {
    id: string;
    expense_number: string;
    category_id: string | null;
    supplier_id: string | null;
    description: string;
    amount: number;
    tax_amount: number;
    total_amount: number;
    payment_method: string;
    payment_date: string | null;
    bank_account_id: string | null;
    receipt_url: string | null;
    reference_number: string | null;
    status: "pending" | "approved" | "rejected" | "paid";
    notes: string | null;
    created_by: string | null;
    approved_by: string | null;
    approved_at: string | null;
    created_at: string;
    updated_at: string;
    category?: ExpenseCategory;
    supplier?: { id: string; supplier_name: string };
}

export interface ExpenseInput {
    category_id?: string | null;
    supplier_id?: string | null;
    description: string;
    amount: number;
    tax_amount?: number;
    total_amount: number;
    payment_method?: string;
    payment_date?: string | null;
    bank_account_id?: string | null;
    receipt_url?: string | null;
    reference_number?: string | null;
    status?: string;
    notes?: string | null;
}

interface ExpensesState {
    expenses: Expense[];
    categories: ExpenseCategory[];
    loading: boolean;
    error: string | null;
}

export const useExpensesStore = defineStore("expenses", {
    state: (): ExpensesState => ({
        expenses: [],
        categories: [],
        loading: false,
        error: null,
    }),

    getters: {
        pendingExpenses: (state) => state.expenses.filter((e) => e.status === "pending"),
        approvedExpenses: (state) => state.expenses.filter((e) => e.status === "approved"),
        paidExpenses: (state) => state.expenses.filter((e) => e.status === "paid"),
        
        totalPending: (state) => {
            return state.expenses
                .filter((e) => e.status === "pending")
                .reduce((sum, e) => sum + Number(e.total_amount), 0);
        },

        totalPaid: (state) => {
            return state.expenses
                .filter((e) => e.status === "paid")
                .reduce((sum, e) => sum + Number(e.total_amount), 0);
        },

        activeCategories: (state) => state.categories.filter((c) => c.is_active),
    },

    actions: {
        async fetchCategories() {
            try {
                const { data, error } = await supabase
                    .from("expense_categories")
                    .select("*")
                    .order("name");

                if (error) throw error;
                this.categories = data || [];
            } catch (err: unknown) {
                console.error("Failed to fetch expense categories:", err);
            }
        },

        async fetchExpenses(filters?: { startDate?: string; endDate?: string; status?: string; categoryId?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("expenses")
                    .select("*")
                    .order("created_at", { ascending: false });

                if (filters?.startDate) {
                    query = query.gte("payment_date", filters.startDate);
                }
                if (filters?.endDate) {
                    query = query.lte("payment_date", filters.endDate);
                }
                if (filters?.status) {
                    query = query.eq("status", filters.status);
                }
                if (filters?.categoryId) {
                    query = query.eq("category_id", filters.categoryId);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.expenses = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch expenses";
            } finally {
                this.loading = false;
            }
        },

        async generateExpenseNumber(): Promise<string> {
            const year = new Date().getFullYear();
            const month = String(new Date().getMonth() + 1).padStart(2, "0");
            const prefix = `EXP-${year}${month}-`;

            const { data } = await supabase
                .from("expenses")
                .select("expense_number")
                .like("expense_number", `${prefix}%`)
                .order("expense_number", { ascending: false })
                .limit(1);

            let nextNum = 1;
            if (data && data.length > 0) {
                const lastNum = parseInt(data[0].expense_number.replace(prefix, ""), 10);
                nextNum = lastNum + 1;
            }

            return `${prefix}${String(nextNum).padStart(4, "0")}`;
        },

        async createExpense(input: ExpenseInput) {
            this.loading = true;
            this.error = null;

            try {
                // Generate expense number
                const expense_number = await this.generateExpenseNumber();
                // Convert empty strings to null for UUID fields and remove undefined values
                const insertData: Record<string, unknown> = {
                    expense_number,
                    description: input.description,
                    amount: input.amount,
                    total_amount: input.total_amount,
                };
                
                // Only add optional fields if they have values
                if (input.category_id && input.category_id !== "") insertData.category_id = input.category_id;
                if (input.supplier_id && input.supplier_id !== "") insertData.supplier_id = input.supplier_id;
                if (input.bank_account_id && input.bank_account_id !== "") insertData.bank_account_id = input.bank_account_id;
                if (input.tax_amount !== undefined) insertData.tax_amount = input.tax_amount;
                if (input.payment_method) insertData.payment_method = input.payment_method;
                if (input.payment_date && input.payment_date !== "") insertData.payment_date = input.payment_date;
                if (input.receipt_url && input.receipt_url !== "") insertData.receipt_url = input.receipt_url;
                if (input.reference_number && input.reference_number !== "") insertData.reference_number = input.reference_number;
                if (input.notes && input.notes !== "") insertData.notes = input.notes;
                if (input.status) insertData.status = input.status;
                
                console.log("Creating expense with data:", insertData);
                
                const { data, error } = await supabase
                    .from("expenses")
                    .insert([insertData])
                    .select("*")
                    .single();

                if (error) {
                    console.error("Supabase error:", error);
                    throw error;
                }
                if (data) {
                    this.expenses.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create expense";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateExpense(id: string, input: Partial<ExpenseInput>) {
            this.loading = true;
            this.error = null;

            try {
                // Build update data, converting empty strings to null
                const updateData: Record<string, unknown> = {};
                
                if (input.description !== undefined) updateData.description = input.description;
                if (input.amount !== undefined) updateData.amount = input.amount;
                if (input.total_amount !== undefined) updateData.total_amount = input.total_amount;
                if (input.tax_amount !== undefined) updateData.tax_amount = input.tax_amount;
                if (input.payment_method !== undefined) updateData.payment_method = input.payment_method;
                if (input.status !== undefined) updateData.status = input.status;
                
                // Handle UUID fields - convert empty strings to null
                if (input.category_id !== undefined) {
                    updateData.category_id = input.category_id === "" ? null : input.category_id;
                }
                if (input.supplier_id !== undefined) {
                    updateData.supplier_id = input.supplier_id === "" ? null : input.supplier_id;
                }
                if (input.bank_account_id !== undefined) {
                    updateData.bank_account_id = input.bank_account_id === "" ? null : input.bank_account_id;
                }
                
                // Handle date and string fields - convert empty strings to null
                if (input.payment_date !== undefined) {
                    updateData.payment_date = input.payment_date === "" ? null : input.payment_date;
                }
                if (input.receipt_url !== undefined) {
                    updateData.receipt_url = input.receipt_url === "" ? null : input.receipt_url;
                }
                if (input.reference_number !== undefined) {
                    updateData.reference_number = input.reference_number === "" ? null : input.reference_number;
                }
                if (input.notes !== undefined) {
                    updateData.notes = input.notes === "" ? null : input.notes;
                }
                
                const { data, error } = await supabase
                    .from("expenses")
                    .update(updateData)
                    .eq("id", id)
                    .select("*")
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.expenses.findIndex((e) => e.id === id);
                    if (index !== -1) {
                        this.expenses[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update expense";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async approveExpense(id: string, approvedBy: string) {
            return this.updateExpense(id, {
                status: "approved",
            });
        },

        async markAsPaid(id: string, paymentDate: string, paymentMethod: string, bankAccountId?: string) {
            this.loading = true;
            this.error = null;

            try {
                // Get the expense to find the total amount
                const expense = this.expenses.find((e) => e.id === id);
                if (!expense) throw new Error("Expense not found");

                // If paying via bank transfer, deduct from bank account
                if (paymentMethod === "bank_transfer" && bankAccountId) {
                    const { data: bankAccount, error: fetchError } = await supabase
                        .from("bank_accounts")
                        .select("current_balance")
                        .eq("id", bankAccountId)
                        .single();

                    if (fetchError) throw fetchError;

                    const newBalance = Number(bankAccount.current_balance) - Number(expense.total_amount);
                    const { error: updateError } = await supabase
                        .from("bank_accounts")
                        .update({ current_balance: newBalance })
                        .eq("id", bankAccountId);

                    if (updateError) throw updateError;
                }

                // Update the expense status
                const result = await this.updateExpense(id, {
                    status: "paid",
                    payment_date: paymentDate,
                    payment_method: paymentMethod,
                    bank_account_id: bankAccountId,
                });

                // Record in cash book
                const cashBookStore = useCashBookStore();
                const category = this.categories.find((c) => c.id === expense.category_id);
                await cashBookStore.recordExpensePayment(
                    id,
                    Number(expense.total_amount),
                    expense.description,
                    category?.name || "Expense",
                    bankAccountId
                );

                return result;
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to process payment";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteExpense(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("expenses")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.expenses = this.expenses.filter((e) => e.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete expense";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
