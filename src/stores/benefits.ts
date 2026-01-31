import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "./auth";
import { useCashBookStore } from "./cashBook";

export interface BenefitType {
  id: string;
  name: string;
  description: string | null;
  annual_limit: number;
  requires_receipt: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BenefitBalance {
  id: string;
  user_id: string;
  benefit_type_id: string;
  year: number;
  limit_amount: number;
  used_amount: number;
  benefit_type?: BenefitType;
}

export interface BenefitClaim {
  id: string;
  claim_number: string;
  user_id: string;
  benefit_type_id: string;
  amount: number;
  description: string | null;
  receipt_url: string | null;
  claim_date: string;
  status: "pending" | "approved" | "rejected" | "paid";
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  paid_at: string | null;
  payment_method: string | null;
  bank_account_id: string | null;
  created_at: string;
  updated_at: string;
  benefit_type?: BenefitType;
  user?: { id: string; first_name: string; last_name: string; email: string };
}

export interface BenefitClaimInput {
  benefit_type_id: string;
  amount: number;
  description?: string;
  receipt_url?: string;
  claim_date: string;
}

export const useBenefitsStore = defineStore("benefits", () => {
  const benefitTypes = ref<BenefitType[]>([]);
  const benefitBalances = ref<BenefitBalance[]>([]);
  const benefitClaims = ref<BenefitClaim[]>([]);
  const allBenefitClaims = ref<BenefitClaim[]>([]); // For admin view
  const loading = ref(false);
  const error = ref<string | null>(null);

  const activeBenefitTypes = computed(() => benefitTypes.value.filter((t) => t.is_active));

  const pendingClaims = computed(() => benefitClaims.value.filter((c) => c.status === "pending"));
  const approvedClaims = computed(() => benefitClaims.value.filter((c) => c.status === "approved"));

  const allPendingClaims = computed(() => allBenefitClaims.value.filter((c) => c.status === "pending"));

  // Get balance for a specific benefit type
  const getBalance = (benefitTypeId: string) => {
    const currentYear = new Date().getFullYear();
    return benefitBalances.value.find(
      (b) => b.benefit_type_id === benefitTypeId && b.year === currentYear
    );
  };

  // Get remaining amount for a benefit type
  const getRemainingAmount = (benefitTypeId: string) => {
    const balance = getBalance(benefitTypeId);
    if (!balance) return 0;
    return balance.limit_amount - balance.used_amount;
  };

  async function fetchBenefitTypes() {
    try {
      const { data, error: fetchError } = await supabase
        .from("benefit_types")
        .select("*")
        .order("name");

      if (fetchError) throw fetchError;
      benefitTypes.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch benefit types";
      return { data: null, error: error.value };
    }
  }

  async function fetchMyBalances() {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;
      const currentYear = new Date().getFullYear();

      const { data, error: fetchError } = await supabase
        .from("benefit_balances")
        .select("*, benefit_type:benefit_types(*)")
        .eq("user_id", authStore.profile.id)
        .eq("year", currentYear);

      if (fetchError) throw fetchError;
      benefitBalances.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch benefit balances";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchMyClaims() {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;

      const { data, error: fetchError } = await supabase
        .from("benefit_claims")
        .select("*, benefit_type:benefit_types(*)")
        .eq("user_id", authStore.profile.id)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;
      benefitClaims.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch benefit claims";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchAllClaims(filters?: { status?: string; userId?: string }) {
    try {
      loading.value = true;

      let query = supabase
        .from("benefit_claims")
        .select("*, benefit_type:benefit_types(*)")
        .order("created_at", { ascending: false });

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.userId) {
        query = query.eq("user_id", filters.userId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      allBenefitClaims.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch benefit claims";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function generateClaimNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");
    const prefix = `BEN-${year}${month}-`;
    const timestamp = Date.now().toString().slice(-6);

    // Use timestamp-based claim number to avoid conflicts
    // Format: BEN-YYYYMM-XXXXXX (where X is last 6 digits of timestamp)
    return `${prefix}${timestamp}`;
  }

  async function submitClaim(input: BenefitClaimInput) {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;
      error.value = null;

      // Check if user has enough balance
      const balance = getBalance(input.benefit_type_id);
      if (!balance) {
        throw new Error("You don't have a benefit balance set up for this type. Please contact HR to assign your benefit entitlements.");
      }
      
      const remaining = balance.limit_amount - balance.used_amount;
      if (remaining < input.amount) {
        throw new Error(`Insufficient benefit balance. You have RM${remaining.toFixed(2)} remaining.`);
      }

      const claim_number = await generateClaimNumber();

      console.log("=== BENEFIT CLAIM DEBUG ===");
      console.log("User ID:", authStore.profile.id);
      console.log("Benefit Type ID:", input.benefit_type_id);
      console.log("Amount:", input.amount);
      console.log("Claim Number:", claim_number);
      
      const { data, error: insertError } = await supabase
        .from("benefit_claims")
        .insert({
          claim_number,
          user_id: authStore.profile.id,
          benefit_type_id: input.benefit_type_id,
          amount: input.amount,
          description: input.description || null,
          receipt_url: input.receipt_url || null,
          claim_date: input.claim_date,
          status: "pending",
        })
        .select("*, benefit_type:benefit_types(*)")
        .single();

      console.log("Insert result:", { data, insertError });
      
      if (insertError) {
        console.error("Insert error details:", insertError);
        throw insertError;
      }

      if (data) {
        benefitClaims.value.unshift(data);
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to submit benefit claim";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function approveClaim(claimId: string) {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;

      // Get the claim first
      const claim = allBenefitClaims.value.find((c) => c.id === claimId);
      if (!claim) throw new Error("Claim not found");

      // Update claim status
      const { data, error: updateError } = await supabase
        .from("benefit_claims")
        .update({
          status: "approved",
          approved_by: authStore.profile.id,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", claimId)
        .select("*, benefit_type:benefit_types(*)")
        .single();

      if (updateError) throw updateError;

      // Deduct from balance
      const currentYear = new Date().getFullYear();
      const { data: balance } = await supabase
        .from("benefit_balances")
        .select("*")
        .eq("user_id", claim.user_id)
        .eq("benefit_type_id", claim.benefit_type_id)
        .eq("year", currentYear)
        .single();

      if (balance) {
        await supabase
          .from("benefit_balances")
          .update({ used_amount: balance.used_amount + claim.amount })
          .eq("id", balance.id);
      }

      // Update local state
      if (data) {
        const index = allBenefitClaims.value.findIndex((c) => c.id === claimId);
        if (index !== -1) {
          allBenefitClaims.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to approve claim";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function rejectClaim(claimId: string, reason: string) {
    try {
      loading.value = true;

      const { data, error: updateError } = await supabase
        .from("benefit_claims")
        .update({
          status: "rejected",
          rejection_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", claimId)
        .select("*, benefit_type:benefit_types(*)")
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = allBenefitClaims.value.findIndex((c) => c.id === claimId);
        if (index !== -1) {
          allBenefitClaims.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to reject claim";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function markAsPaid(claimId: string, paymentMethod: string, bankAccountId?: string) {
    try {
      loading.value = true;

      // Get the claim first
      const claim = allBenefitClaims.value.find((c) => c.id === claimId);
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

      const { data, error: updateError } = await supabase
        .from("benefit_claims")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
          payment_method: paymentMethod,
          bank_account_id: bankAccountId || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", claimId)
        .select("*, benefit_type:benefit_types(*)")
        .single();

      if (updateError) throw updateError;

      // Record in cash book
      const cashBookStore = useCashBookStore();
      await cashBookStore.createEntry({
        transaction_date: new Date().toISOString().split("T")[0],
        entry_type: "expense",
        category: "Staff Benefits",
        description: `${claim.benefit_type?.name || "Benefit"} claim - ${claim.claim_number}`,
        reference_type: "benefit_claim",
        reference_id: claimId,
        amount: claim.amount,
        bank_account_id: bankAccountId,
      });

      // Update local state
      if (data) {
        const index = allBenefitClaims.value.findIndex((c) => c.id === claimId);
        if (index !== -1) {
          allBenefitClaims.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to mark as paid";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Initialize balances for a user (admin function)
  async function initializeBalances(userId: string) {
    try {
      const currentYear = new Date().getFullYear();

      // Get all active benefit types
      const { data: types } = await supabase
        .from("benefit_types")
        .select("*")
        .eq("is_active", true);

      if (!types) return { error: "No benefit types found" };

      // Create balances for each type
      for (const type of types) {
        await supabase.from("benefit_balances").upsert(
          {
            user_id: userId,
            benefit_type_id: type.id,
            year: currentYear,
            limit_amount: type.annual_limit,
            used_amount: 0,
          },
          { onConflict: "user_id,benefit_type_id,year" }
        );
      }

      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to initialize balances" };
    }
  }

  return {
    benefitTypes,
    benefitBalances,
    benefitClaims,
    allBenefitClaims,
    loading,
    error,
    activeBenefitTypes,
    pendingClaims,
    approvedClaims,
    allPendingClaims,
    getBalance,
    getRemainingAmount,
    fetchBenefitTypes,
    fetchMyBalances,
    fetchMyClaims,
    fetchAllClaims,
    submitClaim,
    approveClaim,
    rejectClaim,
    markAsPaid,
    initializeBalances,
  };
});
