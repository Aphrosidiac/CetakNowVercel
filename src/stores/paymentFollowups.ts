import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface PaymentFollowup {
    id: string;
    reference_type: string;
    reference_id: string;
    reference_number: string | null;
    party_type: "customer" | "supplier";
    party_id: string | null;
    party_name: string | null;
    due_date: string;
    amount_due: number;
    amount_paid: number;
    status: "pending" | "reminded" | "overdue" | "paid" | "cancelled";
    last_followup_date: string | null;
    followup_count: number;
    next_followup_date: string | null;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface PaymentFollowupInput {
    reference_type: string;
    reference_id: string;
    reference_number?: string | null;
    party_type: "customer" | "supplier";
    party_id?: string | null;
    party_name?: string | null;
    due_date: string;
    amount_due: number;
    amount_paid?: number;
    status?: string;
    next_followup_date?: string | null;
    notes?: string | null;
}

interface PaymentFollowupsState {
    followups: PaymentFollowup[];
    loading: boolean;
    error: string | null;
}

export const usePaymentFollowupsStore = defineStore("paymentFollowups", {
    state: (): PaymentFollowupsState => ({
        followups: [],
        loading: false,
        error: null,
    }),

    getters: {
        pendingFollowups: (state) => state.followups.filter((f) => f.status === "pending" || f.status === "reminded"),
        overdueFollowups: (state) => state.followups.filter((f) => f.status === "overdue"),
        customerFollowups: (state) => state.followups.filter((f) => f.party_type === "customer"),
        supplierFollowups: (state) => state.followups.filter((f) => f.party_type === "supplier"),

        totalOverdue: (state) => {
            return state.followups
                .filter((f) => f.status === "overdue")
                .reduce((sum, f) => sum + (Number(f.amount_due) - Number(f.amount_paid)), 0);
        },

        upcomingFollowups: (state) => {
            const today = new Date().toISOString().split("T")[0];
            const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
            return state.followups.filter(
                (f) => f.next_followup_date && f.next_followup_date >= today && f.next_followup_date <= nextWeek
            );
        },
    },

    actions: {
        async fetchFollowups(filters?: { status?: string; partyType?: string; referenceType?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("payment_followups")
                    .select("*")
                    .order("due_date", { ascending: true });

                if (filters?.status) {
                    query = query.eq("status", filters.status);
                }
                if (filters?.partyType) {
                    query = query.eq("party_type", filters.partyType);
                }
                if (filters?.referenceType) {
                    query = query.eq("reference_type", filters.referenceType);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.followups = data || [];

                // Auto-update overdue status
                await this.checkOverdueStatus();
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch payment followups";
            } finally {
                this.loading = false;
            }
        },

        async checkOverdueStatus() {
            const today = new Date().toISOString().split("T")[0];
            const overdueItems = this.followups.filter(
                (f) => f.due_date < today && f.status !== "overdue" && f.status !== "paid" && f.status !== "cancelled"
            );

            for (const item of overdueItems) {
                await this.updateFollowup(item.id, { status: "overdue" });
            }
        },

        async createFollowup(input: PaymentFollowupInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("payment_followups")
                    .insert([input])
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    this.followups.push(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create payment followup";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateFollowup(id: string, input: Partial<PaymentFollowupInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("payment_followups")
                    .update(input)
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.followups.findIndex((f) => f.id === id);
                    if (index !== -1) {
                        this.followups[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update payment followup";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async recordFollowup(id: string, notes: string, nextFollowupDate?: string) {
            const followup = this.followups.find((f) => f.id === id);
            if (!followup) return { error: "Followup not found" };

            return this.updateFollowup(id, {
                status: "reminded",
                notes: followup.notes ? `${followup.notes}\n${new Date().toLocaleDateString()}: ${notes}` : notes,
                next_followup_date: nextFollowupDate,
            });
        },

        async markAsPaid(id: string, amountPaid: number) {
            const followup = this.followups.find((f) => f.id === id);
            if (!followup) return { error: "Followup not found" };

            const totalPaid = Number(followup.amount_paid) + amountPaid;
            const isPaidInFull = totalPaid >= Number(followup.amount_due);

            return this.updateFollowup(id, {
                amount_paid: totalPaid,
                status: isPaidInFull ? "paid" : followup.status,
            });
        },

        async deleteFollowup(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("payment_followups")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.followups = this.followups.filter((f) => f.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete followup";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
