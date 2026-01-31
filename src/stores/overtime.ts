import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "./auth";

export interface OTSettings {
  id: string;
  hourly_rate: number;
  weekday_multiplier: number;
  weekend_multiplier: number;
  holiday_multiplier: number;
  max_hours_per_day: number;
  requires_approval: boolean;
  created_at: string;
  updated_at: string;
}

export interface OTRequest {
  id: string;
  request_number: string;
  user_id: string;
  ot_date: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  reason: string | null;
  day_type: "weekday" | "weekend" | "holiday";
  hourly_rate: number;
  multiplier: number;
  total_amount: number;
  status: "pending" | "approved" | "rejected" | "completed" | "paid";
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  is_paid: boolean;
  paid_at: string | null;
  paid_in_payroll_id: string | null;
  created_at: string;
  updated_at: string;
  user?: { id: string; first_name: string; last_name: string; email: string };
  approver?: { id: string; first_name: string; last_name: string };
}

export interface OTRequestInput {
  ot_date: string;
  start_time: string;
  end_time: string;
  total_hours: number;
  reason?: string;
  day_type?: "weekday" | "weekend" | "holiday";
}

export const useOvertimeStore = defineStore("overtime", () => {
  const settings = ref<OTSettings | null>(null);
  const otRequests = ref<OTRequest[]>([]);
  const allOTRequests = ref<OTRequest[]>([]); // For admin view
  const loading = ref(false);
  const error = ref<string | null>(null);

  const pendingRequests = computed(() => otRequests.value.filter((r) => r.status === "pending"));
  const approvedRequests = computed(() => otRequests.value.filter((r) => r.status === "approved" || r.status === "completed"));

  const allPendingRequests = computed(() => allOTRequests.value.filter((r) => r.status === "pending"));

  // Calculate OT amount based on settings
  const calculateOTAmount = (hours: number, dayType: "weekday" | "weekend" | "holiday") => {
    if (!settings.value) return 0;

    let multiplier = 1;
    switch (dayType) {
      case "weekday":
        multiplier = settings.value.weekday_multiplier;
        break;
      case "weekend":
        multiplier = settings.value.weekend_multiplier;
        break;
      case "holiday":
        multiplier = settings.value.holiday_multiplier;
        break;
    }

    return hours * settings.value.hourly_rate * multiplier;
  };

  async function fetchSettings() {
    try {
      const { data, error: fetchError } = await supabase
        .from("ot_settings")
        .select("*")
        .limit(1)
        .single();

      if (fetchError) throw fetchError;
      settings.value = data;
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch OT settings";
      return { data: null, error: error.value };
    }
  }

  async function updateSettings(updates: Partial<OTSettings>) {
    try {
      loading.value = true;

      if (!settings.value) {
        // Create new settings
        const { data, error: insertError } = await supabase
          .from("ot_settings")
          .insert({
            ...updates,
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (insertError) throw insertError;
        settings.value = data;
        return { data, error: null };
      }

      const { data, error: updateError } = await supabase
        .from("ot_settings")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", settings.value.id)
        .select()
        .single();

      if (updateError) throw updateError;
      settings.value = data;
      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to update OT settings";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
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
        .from("ot_requests")
        .select("*")
        .eq("user_id", authStore.profile.id)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;
      otRequests.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch OT requests";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchAllRequests(filters?: { status?: string; userId?: string }) {
    try {
      loading.value = true;

      let query = supabase
        .from("ot_requests")
        .select("*")
        .order("created_at", { ascending: false });

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.userId) {
        query = query.eq("user_id", filters.userId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      allOTRequests.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch OT requests";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function generateRequestNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, "0");
    const prefix = `OT-${year}${month}-`;

    const { data } = await supabase
      .from("ot_requests")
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

  async function submitRequest(input: OTRequestInput) {
    const authStore = useAuthStore();
    if (!authStore.profile?.id) return { data: null, error: "Not authenticated" };

    try {
      loading.value = true;
      error.value = null;

      // Ensure settings are loaded
      if (!settings.value) {
        await fetchSettings();
      }

      if (!settings.value) {
        throw new Error("OT settings not configured");
      }

      const dayType = input.day_type || "weekday";
      let multiplier = 1;
      switch (dayType) {
        case "weekday":
          multiplier = settings.value.weekday_multiplier;
          break;
        case "weekend":
          multiplier = settings.value.weekend_multiplier;
          break;
        case "holiday":
          multiplier = settings.value.holiday_multiplier;
          break;
      }

      const totalAmount = input.total_hours * settings.value.hourly_rate * multiplier;
      const request_number = await generateRequestNumber();

      const { data, error: insertError } = await supabase
        .from("ot_requests")
        .insert({
          request_number,
          user_id: authStore.profile.id,
          ot_date: input.ot_date,
          start_time: input.start_time,
          end_time: input.end_time,
          total_hours: input.total_hours,
          reason: input.reason || null,
          day_type: dayType,
          hourly_rate: settings.value.hourly_rate,
          multiplier,
          total_amount: totalAmount,
          status: "pending",
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (data) {
        otRequests.value.unshift(data);
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to submit OT request";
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

      const { data, error: updateError } = await supabase
        .from("ot_requests")
        .update({
          status: "approved",
          approved_by: authStore.profile.id,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select()
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = allOTRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          allOTRequests.value[index] = data;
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
        .from("ot_requests")
        .update({
          status: "rejected",
          rejection_reason: reason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select()
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = allOTRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          allOTRequests.value[index] = data;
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

  async function markAsPaid(requestId: string, payrollId?: string) {
    try {
      loading.value = true;

      const { data, error: updateError } = await supabase
        .from("ot_requests")
        .update({
          status: "paid",
          is_paid: true,
          paid_at: new Date().toISOString(),
          paid_in_payroll_id: payrollId || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId)
        .select()
        .single();

      if (updateError) throw updateError;

      // Update local state
      if (data) {
        const index = allOTRequests.value.findIndex((r) => r.id === requestId);
        if (index !== -1) {
          allOTRequests.value[index] = data;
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

  // Get total unpaid OT for a user (for payroll integration)
  async function getUnpaidOTTotal(userId: string) {
    try {
      const { data, error: fetchError } = await supabase
        .from("ot_requests")
        .select("total_amount")
        .eq("user_id", userId)
        .eq("status", "approved")
        .eq("is_paid", false);

      if (fetchError) throw fetchError;

      const total = (data || []).reduce((sum, r) => sum + Number(r.total_amount), 0);
      return { total, error: null };
    } catch (err) {
      return { total: 0, error: err instanceof Error ? err.message : "Failed to get unpaid OT" };
    }
  }

  return {
    settings,
    otRequests,
    allOTRequests,
    loading,
    error,
    pendingRequests,
    approvedRequests,
    allPendingRequests,
    calculateOTAmount,
    fetchSettings,
    updateSettings,
    fetchMyRequests,
    fetchAllRequests,
    submitRequest,
    approveRequest,
    rejectRequest,
    markAsPaid,
    getUnpaidOTTotal,
  };
});
