import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";
import { useCashBookStore } from "./cashBook";

export interface PayrollItem {
    type: string;
    amount: number;
    description?: string;
}

export interface Payroll {
    id: string;
    user_id: string;
    period_month: number;
    period_year: number;
    basic_salary: number;
    allowances: PayrollItem[];
    overtime: PayrollItem[];
    bonuses: PayrollItem[];
    deductions: PayrollItem[];
    total_allowances: number;
    total_overtime: number;
    total_bonuses: number;
    total_deductions: number;
    gross_amount: number;
    net_amount: number;
    payment_status: "pending" | "processing" | "paid";
    payment_date: string | null;
    payment_method: string | null;
    bank_account_id: string | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
    user?: {
        id: string;
        first_name: string;
        last_name: string;
        email: string;
    };
}

export interface PayrollInput {
    user_id: string;
    period_month: number;
    period_year: number;
    basic_salary: number;
    allowances?: PayrollItem[];
    overtime?: PayrollItem[];
    bonuses?: PayrollItem[];
    deductions?: PayrollItem[];
    total_allowances?: number;
    total_overtime?: number;
    total_bonuses?: number;
    total_deductions?: number;
    gross_amount?: number;
    net_amount?: number;
    payment_status?: string;
    payment_date?: string | null;
    payment_method?: string | null;
    bank_account_id?: string | null;
    notes?: string | null;
}

interface PayrollState {
    payrolls: Payroll[];
    loading: boolean;
    error: string | null;
}

export const usePayrollStore = defineStore("payroll", {
    state: (): PayrollState => ({
        payrolls: [],
        loading: false,
        error: null,
    }),

    getters: {
        pendingPayrolls: (state) => state.payrolls.filter((p) => p.payment_status === "pending"),
        paidPayrolls: (state) => state.payrolls.filter((p) => p.payment_status === "paid"),

        totalPendingAmount: (state) => {
            return state.payrolls
                .filter((p) => p.payment_status === "pending")
                .reduce((sum, p) => sum + Number(p.net_amount), 0);
        },

        getPayrollsByPeriod: (state) => (month: number, year: number) => {
            return state.payrolls.filter(
                (p) => p.period_month === month && p.period_year === year
            );
        },

        getPayrollsByUser: (state) => (userId: string) => {
            return state.payrolls.filter((p) => p.user_id === userId);
        },
    },

    actions: {
        async fetchPayrolls(filters?: { month?: number; year?: number; status?: string; userId?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("payroll")
                    .select(`
                        *,
                        user:profiles!payroll_user_id_fkey(id, first_name, last_name, email)
                    `)
                    .order("period_year", { ascending: false })
                    .order("period_month", { ascending: false });

                if (filters?.month) {
                    query = query.eq("period_month", filters.month);
                }
                if (filters?.year) {
                    query = query.eq("period_year", filters.year);
                }
                if (filters?.status) {
                    query = query.eq("payment_status", filters.status);
                }
                if (filters?.userId) {
                    query = query.eq("user_id", filters.userId);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.payrolls = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch payroll";
            } finally {
                this.loading = false;
            }
        },

        calculatePayroll(input: PayrollInput): PayrollInput {
            const totalAllowances = (input.allowances || []).reduce((sum, a) => sum + Number(a.amount), 0);
            const totalOvertime = (input.overtime || []).reduce((sum, o) => sum + Number(o.amount), 0);
            const totalBonuses = (input.bonuses || []).reduce((sum, b) => sum + Number(b.amount), 0);
            const totalDeductions = (input.deductions || []).reduce((sum, d) => sum + Number(d.amount), 0);
            const grossAmount = Number(input.basic_salary) + totalAllowances + totalOvertime + totalBonuses;
            const netAmount = grossAmount - totalDeductions;

            return {
                ...input,
                total_allowances: totalAllowances,
                total_overtime: totalOvertime,
                total_bonuses: totalBonuses,
                total_deductions: totalDeductions,
                gross_amount: grossAmount,
                net_amount: netAmount,
            };
        },

        async createPayroll(input: PayrollInput) {
            this.loading = true;
            this.error = null;

            try {
                const calculatedInput = this.calculatePayroll(input);
                console.log("Creating payroll with data:", calculatedInput);
                
                const { data, error } = await supabase
                    .from("payroll")
                    .insert([calculatedInput])
                    .select(`
                        *,
                        user:profiles!payroll_user_id_fkey(id, first_name, last_name, email)
                    `)
                    .single();

                if (error) {
                    console.error("Supabase error:", error);
                    throw error;
                }
                if (data) {
                    this.payrolls.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                console.error("Payroll creation error:", err);
                let errorMsg = "Failed to create payroll";
                
                // Check for duplicate key error
                if (err && typeof err === "object" && "code" in err) {
                    const supabaseError = err as { code: string; message: string };
                    if (supabaseError.code === "23505" || supabaseError.message?.includes("duplicate key")) {
                        errorMsg = "Payroll already exists for this employee in the selected month/year";
                    } else {
                        errorMsg = supabaseError.message || errorMsg;
                    }
                } else if (err instanceof Error) {
                    errorMsg = err.message;
                }
                
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updatePayroll(id: string, input: Partial<PayrollInput>) {
            this.loading = true;
            this.error = null;

            try {
                let updateData = input;
                if (input.basic_salary !== undefined || input.allowances || input.bonuses || input.deductions) {
                    const existing = this.payrolls.find((p) => p.id === id);
                    if (existing) {
                        updateData = this.calculatePayroll({
                            user_id: existing.user_id,
                            period_month: existing.period_month,
                            period_year: existing.period_year,
                            basic_salary: input.basic_salary ?? existing.basic_salary,
                            allowances: input.allowances ?? existing.allowances,
                            bonuses: input.bonuses ?? existing.bonuses,
                            deductions: input.deductions ?? existing.deductions,
                        });
                    }
                }

                const { data, error } = await supabase
                    .from("payroll")
                    .update(updateData)
                    .eq("id", id)
                    .select(`
                        *,
                        user:user_id(id, first_name, last_name, email)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.payrolls.findIndex((p) => p.id === id);
                    if (index !== -1) {
                        this.payrolls[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update payroll";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async markAsPaid(id: string, paymentDate: string, paymentMethod: string, bankAccountId?: string) {
            this.loading = true;
            this.error = null;

            try {
                // Get the payroll to find the net amount
                const payroll = this.payrolls.find((p) => p.id === id);
                if (!payroll) throw new Error("Payroll not found");

                // If paying via bank transfer, deduct from bank account
                if (paymentMethod === "bank_transfer" && bankAccountId) {
                    const { data: bankAccount, error: fetchError } = await supabase
                        .from("bank_accounts")
                        .select("current_balance")
                        .eq("id", bankAccountId)
                        .single();

                    if (fetchError) throw fetchError;

                    const newBalance = Number(bankAccount.current_balance) - Number(payroll.net_amount);
                    const { error: updateError } = await supabase
                        .from("bank_accounts")
                        .update({ current_balance: newBalance })
                        .eq("id", bankAccountId);

                    if (updateError) throw updateError;
                }

                // Update the payroll status
                const result = await this.updatePayroll(id, {
                    payment_status: "paid",
                    payment_date: paymentDate,
                    payment_method: paymentMethod,
                    bank_account_id: bankAccountId,
                });

                // Record in cash book
                const cashBookStore = useCashBookStore();
                const employeeName = `${payroll.user?.first_name || ""} ${payroll.user?.last_name || ""}`.trim() || "Unknown";
                await cashBookStore.recordPayrollPayment(
                    id,
                    Number(payroll.net_amount),
                    employeeName,
                    payroll.period_month,
                    payroll.period_year,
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

        async deletePayroll(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("payroll")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.payrolls = this.payrolls.filter((p) => p.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete payroll";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async refundPayroll(id: string) {
            this.loading = true;
            this.error = null;

            try {
                // Get the payroll to find the net amount and bank account
                const payroll = this.payrolls.find((p) => p.id === id);
                if (!payroll) throw new Error("Payroll not found");
                if (payroll.payment_status !== "paid") throw new Error("Only paid payrolls can be refunded");

                // If it was paid via bank transfer, add the amount back to the bank account
                if (payroll.payment_method === "bank_transfer" && payroll.bank_account_id) {
                    const { data: bankAccount, error: fetchError } = await supabase
                        .from("bank_accounts")
                        .select("current_balance")
                        .eq("id", payroll.bank_account_id)
                        .single();

                    if (fetchError) throw fetchError;

                    const newBalance = Number(bankAccount.current_balance) + Number(payroll.net_amount);
                    const { error: updateError } = await supabase
                        .from("bank_accounts")
                        .update({ current_balance: newBalance })
                        .eq("id", payroll.bank_account_id);

                    if (updateError) throw updateError;
                }

                // Record refund as income in cash book (instead of deleting the original expense entry)
                const cashBookStore = useCashBookStore();
                const employeeName = `${payroll.user?.first_name || ""} ${payroll.user?.last_name || ""}`.trim() || "Unknown";
                await cashBookStore.recordPayrollRefund(
                    id,
                    Number(payroll.net_amount),
                    employeeName,
                    payroll.period_month,
                    payroll.period_year,
                    payroll.bank_account_id || undefined
                );

                // Delete the payroll record
                const { error } = await supabase
                    .from("payroll")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.payrolls = this.payrolls.filter((p) => p.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to refund payroll";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
