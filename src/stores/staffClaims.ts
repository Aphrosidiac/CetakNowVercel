import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";
import { useCashBookStore } from "./cashBook";

export interface ClaimType {
    id: string;
    name: string;
    description: string | null;
    max_amount: number | null;
    requires_receipt: boolean;
    is_active: boolean;
    created_at: string;
}

export interface StaffClaim {
    id: string;
    claim_number: string;
    user_id: string;
    claim_type_id: string | null;
    description: string;
    amount: number;
    receipt_url: string | null;
    expense_date: string;
    status: "pending" | "approved" | "rejected" | "paid";
    rejection_reason: string | null;
    notes: string | null;
    submitted_at: string;
    approved_by: string | null;
    approved_at: string | null;
    paid_at: string | null;
    payment_method: string | null;
    bank_account_id: string | null;
    created_at: string;
    updated_at: string;
    claim_type?: ClaimType;
    user?: { id: string; first_name: string; last_name: string; email: string };
}

export interface StaffClaimInput {
    user_id: string;
    claim_type_id?: string | null;
    description: string;
    amount: number;
    receipt_url?: string | null;
    expense_date: string;
    notes?: string | null;
}

interface StaffClaimsState {
    claims: StaffClaim[];
    claimTypes: ClaimType[];
    loading: boolean;
    error: string | null;
}

export const useStaffClaimsStore = defineStore("staffClaims", {
    state: (): StaffClaimsState => ({
        claims: [],
        claimTypes: [],
        loading: false,
        error: null,
    }),

    getters: {
        pendingClaims: (state) => state.claims.filter((c) => c.status === "pending"),
        approvedClaims: (state) => state.claims.filter((c) => c.status === "approved"),
        paidClaims: (state) => state.claims.filter((c) => c.status === "paid"),

        totalPending: (state) => {
            return state.claims
                .filter((c) => c.status === "pending")
                .reduce((sum, c) => sum + Number(c.amount), 0);
        },

        totalApproved: (state) => {
            return state.claims
                .filter((c) => c.status === "approved")
                .reduce((sum, c) => sum + Number(c.amount), 0);
        },

        activeClaimTypes: (state) => state.claimTypes.filter((ct) => ct.is_active),

        getClaimsByUser: (state) => (userId: string) => {
            return state.claims.filter((c) => c.user_id === userId);
        },
    },

    actions: {
        async fetchClaimTypes() {
            try {
                const { data, error } = await supabase
                    .from("claim_types")
                    .select("*")
                    .order("name");

                if (error) throw error;
                this.claimTypes = data || [];
            } catch (err: unknown) {
                console.error("Failed to fetch claim types:", err);
            }
        },

        async fetchClaims(filters?: { status?: string; userId?: string; startDate?: string; endDate?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("staff_claims")
                    .select("*")
                    .order("submitted_at", { ascending: false });

                if (filters?.status) {
                    query = query.eq("status", filters.status);
                }
                if (filters?.userId) {
                    query = query.eq("user_id", filters.userId);
                }
                if (filters?.startDate) {
                    query = query.gte("expense_date", filters.startDate);
                }
                if (filters?.endDate) {
                    query = query.lte("expense_date", filters.endDate);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.claims = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch staff claims";
            } finally {
                this.loading = false;
            }
        },

        async generateClaimNumber(): Promise<string> {
            const year = new Date().getFullYear();
            const month = String(new Date().getMonth() + 1).padStart(2, "0");
            const prefix = `CLM-${year}${month}-`;

            const { data } = await supabase
                .from("staff_claims")
                .select("claim_number")
                .like("claim_number", `${prefix}%`)
                .order("claim_number", { ascending: false })
                .limit(1);

            let nextNum = 1;
            if (data && data.length > 0) {
                const lastNum = parseInt(data[0].claim_number.replace(prefix, ""), 10);
                nextNum = lastNum + 1;
            }

            return `${prefix}${String(nextNum).padStart(4, "0")}`;
        },

        async createClaim(input: StaffClaimInput) {
            this.loading = true;
            this.error = null;

            try {
                const claim_number = await this.generateClaimNumber();
                
                // Build insert data, converting empty strings to null
                const insertData: Record<string, unknown> = {
                    claim_number,
                    user_id: input.user_id,
                    description: input.description,
                    amount: input.amount,
                    expense_date: input.expense_date,
                    submitted_at: new Date().toISOString(),
                };
                
                // Only add optional fields if they have values
                if (input.claim_type_id && input.claim_type_id !== "") {
                    insertData.claim_type_id = input.claim_type_id;
                }
                if (input.receipt_url && input.receipt_url !== "") {
                    insertData.receipt_url = input.receipt_url;
                }
                if (input.notes && input.notes !== "") {
                    insertData.notes = input.notes;
                }
                
                console.log("Creating claim with data:", insertData);
                
                const { data, error } = await supabase
                    .from("staff_claims")
                    .insert([insertData])
                    .select("*")
                    .single();

                if (error) {
                    console.error("Supabase error:", error);
                    throw error;
                }
                if (data) {
                    this.claims.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                console.error("Claim creation error:", err);
                const errorMsg = err instanceof Error ? err.message : "Failed to create claim";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async approveClaim(id: string, approvedBy: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("staff_claims")
                    .update({
                        status: "approved",
                        approved_by: approvedBy,
                        approved_at: new Date().toISOString(),
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.claims.findIndex((c) => c.id === id);
                    if (index !== -1) {
                        this.claims[index] = { ...this.claims[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to approve claim";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async rejectClaim(id: string, reason: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("staff_claims")
                    .update({
                        status: "rejected",
                        rejection_reason: reason,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.claims.findIndex((c) => c.id === id);
                    if (index !== -1) {
                        this.claims[index] = { ...this.claims[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to reject claim";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async markAsPaid(id: string, paymentMethod: string, bankAccountId?: string) {
            this.loading = true;
            this.error = null;

            try {
                // Get the claim first
                const claim = this.claims.find((c) => c.id === id);
                if (!claim) throw new Error("Claim not found");

                // If paying via bank transfer, deduct from bank account
                if (paymentMethod === "bank_transfer" && bankAccountId) {
                    const { data: bankAccount, error: fetchError } = await supabase
                        .from("bank_accounts")
                        .select("current_balance")
                        .eq("id", bankAccountId)
                        .single();

                    if (fetchError) throw fetchError;

                    const newBalance = Number(bankAccount.current_balance) - Number(claim.amount);
                    const { error: updateError } = await supabase
                        .from("bank_accounts")
                        .update({ current_balance: newBalance })
                        .eq("id", bankAccountId);

                    if (updateError) throw updateError;
                }

                const { data, error } = await supabase
                    .from("staff_claims")
                    .update({
                        status: "paid",
                        paid_at: new Date().toISOString(),
                        payment_method: paymentMethod,
                        bank_account_id: bankAccountId,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.claims.findIndex((c) => c.id === id);
                    if (index !== -1) {
                        this.claims[index] = { ...this.claims[index], ...data };
                    }
                }

                // Record in cash book
                const cashBookStore = useCashBookStore();
                const employeeName = `${claim.user?.first_name || ""} ${claim.user?.last_name || ""}`.trim() || "Unknown";
                const claimTypeName = claim.claim_type?.name || "General";
                await cashBookStore.recordStaffClaimPayment(
                    id,
                    Number(claim.amount),
                    employeeName,
                    claimTypeName,
                    bankAccountId
                );

                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to mark claim as paid";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteClaim(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("staff_claims")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.claims = this.claims.filter((c) => c.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete claim";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
