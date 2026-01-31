import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";
import { useCartStore, type CartItem } from "./cart";
import { usePosSettingsStore } from "./posSettings";

export type PaymentMethod = "cash" | "card" | "ewallet" | "bank_transfer" | "mixed";
export type PaymentStatus = "paid" | "pending" | "partial" | "refunded" | "cancelled";
export type TransactionStatus = "completed" | "held" | "cancelled" | "refunded";
export type InvoiceStatus = "pending_invoice" | "completed";

export interface SalesTransaction {
    id: string;
    transaction_number: string;
    customer_id: string | null;
    subtotal: number;
    discount_type: "percentage" | "fixed";
    discount_value: number;
    discount_amount: number;
    tax_rate: number;
    tax_amount: number;
    total_amount: number;
    amount_paid: number;
    change_amount: number;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    transaction_status: TransactionStatus;
    cashier_id: string | null;
    notes: string | null;
    refund_reason: string | null;
    refunded_at: string | null;
    refunded_by: string | null;
    original_transaction_id: string | null;
    invoice_status: InvoiceStatus;
    invoice_completed_at: string | null;
    invoice_completed_by: string | null;
    invoice_notes: string | null;
    created_at: string;
    updated_at: string;
    // Joined data
    customer?: {
        id: string;
        company_name: string;
    };
    cashier?: {
        id: string;
        first_name: string;
        last_name: string;
    };
    items?: SalesTransactionItem[];
    payments?: PaymentRecord[];
}

export interface SalesTransactionItem {
    id: string;
    transaction_id: string;
    product_id: string | null;
    product_name: string;
    product_sku: string | null;
    quantity: number;
    unit_price: number;
    discount_type: "percentage" | "fixed";
    discount_value: number;
    discount_amount: number;
    line_total: number;
    created_at: string;
}

export interface PaymentRecord {
    id: string;
    transaction_id: string;
    amount: number;
    payment_method: PaymentMethod;
    reference_number: string | null;
    card_last_four: string | null;
    notes: string | null;
    created_at: string;
}

export interface PaymentInput {
    amount: number;
    payment_method: PaymentMethod;
    reference_number?: string;
    card_last_four?: string;
    notes?: string;
}

interface SalesState {
    transactions: SalesTransaction[];
    currentTransaction: SalesTransaction | null;
    loading: boolean;
    error: string | null;
}

export const useSalesStore = defineStore("sales", {
    state: (): SalesState => ({
        transactions: [],
        currentTransaction: null,
        loading: false,
        error: null,
    }),

    getters: {
        todayTransactions: (state) => {
            const today = new Date().toISOString().split("T")[0];
            return state.transactions.filter(t => 
                t.created_at.startsWith(today) && t.transaction_status === "completed"
            );
        },

        todayTotal(): number {
            return this.todayTransactions.reduce((sum, t) => sum + t.total_amount, 0);
        },

        todayCount(): number {
            return this.todayTransactions.length;
        },

        completedTransactions: (state) => 
            state.transactions.filter(t => t.transaction_status === "completed"),

        refundedTransactions: (state) => 
            state.transactions.filter(t => t.transaction_status === "refunded"),

        cancelledTransactions: (state) => 
            state.transactions.filter(t => t.transaction_status === "cancelled"),

        pendingInvoiceTransactions: (state) => 
            state.transactions.filter(t => 
                t.transaction_status === "completed" && 
                t.invoice_status === "pending_invoice"
            ),

        invoiceCompletedTransactions: (state) => 
            state.transactions.filter(t => t.invoice_status === "completed"),
    },

    actions: {
        async fetchTransactions(options?: {
            startDate?: string;
            endDate?: string;
            status?: TransactionStatus;
            limit?: number;
        }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("sales_transactions")
                    .select(`
                        *,
                        customer:customers(id, company_name),
                        cashier:profiles!sales_transactions_cashier_id_fkey(id, first_name, last_name)
                    `)
                    .order("created_at", { ascending: false });

                if (options?.startDate) {
                    query = query.gte("created_at", options.startDate);
                }
                if (options?.endDate) {
                    query = query.lte("created_at", options.endDate + "T23:59:59");
                }
                if (options?.status) {
                    query = query.eq("transaction_status", options.status);
                }
                if (options?.limit) {
                    query = query.limit(options.limit);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.transactions = (data || []) as SalesTransaction[];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch transactions";
            } finally {
                this.loading = false;
            }
        },

        async fetchTransactionById(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("sales_transactions")
                    .select(`
                        *,
                        customer:customers(id, company_name),
                        cashier:profiles!sales_transactions_cashier_id_fkey(id, first_name, last_name),
                        items:sales_transaction_items(*),
                        payments:payment_records(*)
                    `)
                    .eq("id", id)
                    .single();

                if (error) throw error;
                this.currentTransaction = data as SalesTransaction;
                return { data: this.currentTransaction, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to fetch transaction";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async generateTransactionNumber(): Promise<string> {
            try {
                const { data, error } = await supabase.rpc("generate_transaction_number");
                if (error) throw error;
                return data as string;
            } catch {
                // Fallback: generate locally
                const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
                const count = this.transactions.filter(
                    t => t.transaction_number.startsWith(`TXN-${today}`)
                ).length + 1;
                return `TXN-${today}-${String(count).padStart(4, "0")}`;
            }
        },

        async createTransaction(payments: PaymentInput[], cashierId: string) {
            this.loading = true;
            this.error = null;

            const cartStore = useCartStore();
            const posSettings = usePosSettingsStore();

            if (cartStore.isEmpty) {
                this.error = "Cart is empty";
                this.loading = false;
                return { data: null, error: "Cart is empty" };
            }

            try {
                const transactionNumber = await this.generateTransactionNumber();
                const cartData = cartStore.getCartData();

                // Calculate total paid
                const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
                const changeAmount = Math.max(0, totalPaid - cartData.total_amount);

                // Determine payment method
                let paymentMethod: PaymentMethod = "cash";
                if (payments.length > 1) {
                    paymentMethod = "mixed";
                } else if (payments.length === 1) {
                    paymentMethod = payments[0].payment_method;
                }

                // Create transaction
                const { data: transaction, error: txError } = await supabase
                    .from("sales_transactions")
                    .insert([{
                        transaction_number: transactionNumber,
                        customer_id: cartData.customer_id || null,
                        subtotal: cartData.subtotal,
                        discount_type: cartData.discount_type,
                        discount_value: cartData.discount_value,
                        discount_amount: cartData.discount_amount,
                        tax_rate: cartData.tax_rate,
                        tax_amount: cartData.tax_amount,
                        total_amount: cartData.total_amount,
                        amount_paid: totalPaid,
                        change_amount: changeAmount,
                        payment_method: paymentMethod,
                        payment_status: "paid",
                        transaction_status: "completed",
                        invoice_status: "pending_invoice",
                        cashier_id: cashierId,
                        notes: cartData.notes || null,
                    }])
                    .select()
                    .single();

                if (txError) throw txError;

                // Create transaction items and get their IDs back
                const items = cartData.items.map((item: CartItem) => ({
                    transaction_id: transaction.id,
                    product_id: item.product_id,
                    product_name: item.product_name,
                    product_sku: item.product_sku,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    discount_type: item.discount_type,
                    discount_value: item.discount_value,
                    discount_amount: item.discount_amount,
                    line_total: item.line_total,
                }));

                const { data: insertedItems, error: itemsError } = await supabase
                    .from("sales_transaction_items")
                    .insert(items)
                    .select();

                if (itemsError) throw itemsError;

                // Map cart item IDs to transaction item IDs for design linking
                const cartToTransactionItemMap: Record<string, string> = {};
                if (insertedItems) {
                    cartData.items.forEach((cartItem: CartItem, index: number) => {
                        if (insertedItems[index]) {
                            cartToTransactionItemMap[cartItem.id] = insertedItems[index].id;
                        }
                    });
                }

                // Create payment records
                const paymentRecords = payments.map(p => ({
                    transaction_id: transaction.id,
                    amount: p.amount,
                    payment_method: p.payment_method,
                    reference_number: p.reference_number || null,
                    card_last_four: p.card_last_four || null,
                    notes: p.notes || null,
                }));

                const { error: paymentsError } = await supabase
                    .from("payment_records")
                    .insert(paymentRecords);

                if (paymentsError) throw paymentsError;

                // Get cart items with designs before clearing (for saving product designs)
                const cartItemsWithDesigns = cartData.items.filter((item: CartItem) => item.designs && item.designs.length > 0);

                // Clear cart after successful transaction
                cartStore.clearCart();

                // Fetch the complete transaction with relations
                await this.fetchTransactionById(transaction.id);

                return { 
                    data: this.currentTransaction, 
                    error: null,
                    cartToTransactionItemMap,
                    cartItemsWithDesigns,
                };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create transaction";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async refundTransaction(transactionId: string, reason: string, refundedBy: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("sales_transactions")
                    .update({
                        transaction_status: "refunded",
                        payment_status: "refunded",
                        refund_reason: reason,
                        refunded_at: new Date().toISOString(),
                        refunded_by: refundedBy,
                    })
                    .eq("id", transactionId)
                    .select()
                    .single();

                if (error) throw error;

                // Update local state
                const index = this.transactions.findIndex(t => t.id === transactionId);
                if (index !== -1) {
                    this.transactions[index] = data as SalesTransaction;
                }

                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to refund transaction";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async cancelTransaction(transactionId: string, reason: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("sales_transactions")
                    .update({
                        transaction_status: "cancelled",
                        payment_status: "cancelled",
                        notes: reason,
                    })
                    .eq("id", transactionId)
                    .select()
                    .single();

                if (error) throw error;

                // Update local state
                const index = this.transactions.findIndex(t => t.id === transactionId);
                if (index !== -1) {
                    this.transactions[index] = data as SalesTransaction;
                }

                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to cancel transaction";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async markInvoiceCompleted(transactionId: string, notes?: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data: { user } } = await supabase.auth.getUser();

                const { data, error } = await supabase
                    .from("sales_transactions")
                    .update({
                        invoice_status: "completed",
                        invoice_completed_at: new Date().toISOString(),
                        invoice_completed_by: user?.id,
                        invoice_notes: notes || null,
                    })
                    .eq("id", transactionId)
                    .select()
                    .single();

                if (error) throw error;

                // Update local state
                const index = this.transactions.findIndex(t => t.id === transactionId);
                if (index !== -1) {
                    this.transactions[index] = data as SalesTransaction;
                }

                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to mark invoice as completed";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        // Get daily summary
        async getDailySummary(date: string) {
            try {
                const { data, error } = await supabase
                    .from("sales_transactions")
                    .select("*")
                    .gte("created_at", date + "T00:00:00")
                    .lte("created_at", date + "T23:59:59")
                    .eq("transaction_status", "completed");

                if (error) throw error;

                const transactions = data || [];
                
                return {
                    date,
                    transaction_count: transactions.length,
                    total_sales: transactions.reduce((sum, t) => sum + t.total_amount, 0),
                    total_tax: transactions.reduce((sum, t) => sum + t.tax_amount, 0),
                    total_discount: transactions.reduce((sum, t) => sum + t.discount_amount, 0),
                    cash_total: transactions
                        .filter(t => t.payment_method === "cash")
                        .reduce((sum, t) => sum + t.total_amount, 0),
                    card_total: transactions
                        .filter(t => t.payment_method === "card")
                        .reduce((sum, t) => sum + t.total_amount, 0),
                    ewallet_total: transactions
                        .filter(t => t.payment_method === "ewallet")
                        .reduce((sum, t) => sum + t.total_amount, 0),
                    bank_transfer_total: transactions
                        .filter(t => t.payment_method === "bank_transfer")
                        .reduce((sum, t) => sum + t.total_amount, 0),
                };
            } catch (err) {
                console.error("Error getting daily summary:", err);
                return null;
            }
        },
    },
});
