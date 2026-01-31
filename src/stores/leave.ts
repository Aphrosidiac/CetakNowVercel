import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "./auth";

export interface LeaveType {
  id: string;
  name: string;
  description: string | null;
  default_days: number;
  is_paid: boolean;
  requires_attachment: boolean;
  is_active: boolean;
  created_at: string;
}

export interface LeaveBalance {
  id: string;
  user_id: string;
  leave_type_id: string;
  year: number;
  entitled_days: number;
  used_days: number;
  carried_forward: number;
  leave_type?: LeaveType;
}

export interface LeaveRequest {
  id: string;
  request_number: string;
  user_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string | null;
  attachment_url: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  leave_type?: LeaveType;
  user?: { id: string; first_name: string; last_name: string; email: string };
  approver?: { id: string; first_name: string; last_name: string };
}

export interface LeaveRequestInput {
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days: number;
  reason?: string;
  attachment_url?: string;
}

export const useLeaveStore = defineStore("leave", () => {
  const leaveTypes = ref<LeaveType[]>([]);
  const leaveBalances = ref<LeaveBalance[]>([]);
  const leaveRequests = ref<LeaveRequest[]>([]);
  const allLeaveRequests = ref<LeaveRequest[]>([]); // For admin view
  const loading = ref(false);
  const error = ref<string | null>(null);

  const activeLeaveTypes = computed(() => leaveTypes.value.filter((t) => t.is_active));

  const pendingRequests = computed(() => leaveRequests.value.filter((r) => r.status === "pending"));
  const approvedRequests = computed(() => leaveRequests.value.filter((r) => r.status === "approved"));

  const allPendingRequests = computed(() => allLeaveRequests.value.filter((r) => r.status === "pending"));

  // Get balance for a specific leave type
  const getBalance = (leaveTypeId: string) => {
    const currentYear = new Date().getFullYear();
    return leaveBalances.value.find(
      (b) => b.leave_type_id === leaveTypeId && b.year === currentYear
    );
  };

  // Get remaining days for a leave type
  const getRemainingDays = (leaveTypeId: string) => {
    const balance = getBalance(leaveTypeId);
    if (!balance) return 0;
    return balance.entitled_days + balance.carried_forward - balance.used_days;
  };

  async function fetchLeaveTypes() {
    try {
      const { data, error: fetchError } = await supabase
        .from("leave_types")
        .select("*")
        .order("name");

      if (fetchError) throw fetchError;
      leaveTypes.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch leave types";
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
        .from("leave_balances")
        .select("*, leave_type:leave_types(*)")
        .eq("user_id", authStore.profile.id)
        .eq("year", currentYear);

      if (fetchError) throw fetchError;
      leaveBalances.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch leave balances";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchMyRequests() {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;

      const { data, error: fetchError } = await supabase
        .from("leave_requests")
        .select("*, leave_type:leave_types(*)")
        .eq("user_id", authStore.profile.id)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;
      leaveRequests.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch leave requests";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchAllRequests(filters?: { status?: string; userId?: string }) {
    try {
      loading.value = true;

      let query = supabase
        .from("leave_requests")
        .select("*, leave_type:leave_types(*)")
        .order("created_at", { ascending: false });

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.userId) {
        query = query.eq("user_id", filters.userId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      allLeaveRequests.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch leave requests";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function generateRequestNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");
    const prefix = `LV-${year}${month}-`;

    const { data } = await supabase
      .from("leave_requests")
      .select("request_number")
      .like("request_number", `${prefix}%`)
      .order("request_number", { ascending: false })
      .limit(1);

    let nextNum = 1;
    if (data && data.length > 0) {
      const lastNum = parseInt(data[0].request_number.replace(prefix, ""), 10);
      nextNum = lastNum + 1;
    }

    return `${prefix}${String(nextNum).padStart(4, "0")}`;
  }

  async function submitRequest(input: LeaveRequestInput) {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;
      error.value = null;

      // Check if user has enough balance
      const remaining = getRemainingDays(input.leave_type_id);
      if (remaining < input.total_days) {
        throw new Error(`Insufficient leave balance. You have ${remaining} days remaining.`);
      }

      const request_number = await generateRequestNumber();

      const { data, error: insertError } = await supabase
        .from("leave_requests")
        .insert({
          request_number,
          user_id: authStore.profile.id,
          leave_type_id: input.leave_type_id,
          start_date: input.start_date,
          end_date: input.end_date,
          total_days: input.total_days,
          reason: input.reason || null,
          attachment_url: input.attachment_url || null,
          status: "pending",
        })
        .select("*, leave_type:leave_types(*)")
        .single();

      if (insertError) throw insertError;

      if (data) {
        leaveRequests.value.unshift(data);
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to submit leave request";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function approveRequest(requestId: string) {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;

      // Get the request first
      const request = allLeaveRequests.value.find((r) => r.id === requestId);
      if (!request) throw new Error("Request not found");

      // Update request status
      const { data, error: updateError } = await supabase
        .from("leave_requests")
        .update({
          status: "approved",
          approved_by: authStore.profile.id,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select("*, leave_type:leave_types(*)")
        .single();

      if (updateError) throw updateError;

      // Deduct from balance
      const currentYear = new Date().getFullYear();
      const { error: balanceError } = await supabase.rpc("deduct_leave_balance", {
        p_user_id: request.user_id,
        p_leave_type_id: request.leave_type_id,
        p_year: currentYear,
        p_days: request.total_days,
      });

      // If RPC doesn't exist, do manual update
      if (balanceError) {
        const { data: balance } = await supabase
          .from("leave_balances")
          .select("*")
          .eq("user_id", request.user_id)
          .eq("leave_type_id", request.leave_type_id)
          .eq("year", currentYear)
          .single();

        if (balance) {
          await supabase
            .from("leave_balances")
            .update({ used_days: balance.used_days + request.total_days })
            .eq("id", balance.id);
        }
      }

      // Update local state
      if (data) {
        const index = allLeaveRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          allLeaveRequests.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to approve request";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function rejectRequest(requestId: string, reason: string) {
    try {
      loading.value = true;

      const { data, error: updateError } = await supabase
        .from("leave_requests")
        .update({
          status: "rejected",
          rejection_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select("*, leave_type:leave_types(*)")
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = allLeaveRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          allLeaveRequests.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to reject request";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function cancelRequest(requestId: string) {
    try {
      loading.value = true;

      const { data, error: updateError } = await supabase
        .from("leave_requests")
        .update({
          status: "cancelled",
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select("*, leave_type:leave_types(*)")
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = leaveRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          leaveRequests.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to cancel request";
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

      // Get all active leave types
      const { data: types } = await supabase
        .from("leave_types")
        .select("*")
        .eq("is_active", true);

      if (!types) return { error: "No leave types found" };

      // Create balances for each type
      for (const type of types) {
        await supabase.from("leave_balances").upsert(
          {
            user_id: userId,
            leave_type_id: type.id,
            year: currentYear,
            entitled_days: type.default_days,
            used_days: 0,
            carried_forward: 0,
          },
          { onConflict: "user_id,leave_type_id,year" }
        );
      }

      return { error: null };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to initialize balances" };
    }
  }

  return {
    leaveTypes,
    leaveBalances,
    leaveRequests,
    allLeaveRequests,
    loading,
    error,
    activeLeaveTypes,
    pendingRequests,
    approvedRequests,
    allPendingRequests,
    getBalance,
    getRemainingDays,
    fetchLeaveTypes,
    fetchMyBalances,
    fetchMyRequests,
    fetchAllRequests,
    submitRequest,
    approveRequest,
    rejectRequest,
    cancelRequest,
    initializeBalances,
  };
});
