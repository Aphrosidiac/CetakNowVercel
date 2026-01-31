import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";

export interface AttendanceSettings {
  id: string;
  clock_in_time: string;
  clock_out_time: string;
  grace_period_minutes: number;
  require_selfie: boolean;
  allow_gallery_upload: boolean;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  attendance_date: string;
  clock_in_time: string | null;
  clock_in_photo_url: string | null;
  clock_in_location: { lat: number; lng: number } | null;
  is_late: boolean;
  late_minutes: number;
  clock_out_time: string | null;
  clock_out_photo_url: string | null;
  clock_out_location: { lat: number; lng: number } | null;
  is_early_leave: boolean;
  early_leave_minutes: number;
  total_work_minutes: number | null;
  is_suspicious: boolean;
  suspicious_reason: string | null;
  flagged_by: string | null;
  flagged_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    staff_code: string | null;
    avatar_url: string | null;
    department?: { name: string } | null;
    position?: { name: string } | null;
  };
  flagged_by_user?: {
    first_name: string;
    last_name: string;
  };
}

export const useAttendanceStore = defineStore("attendance", () => {
  const settings = ref<AttendanceSettings | null>(null);
  const records = ref<AttendanceRecord[]>([]);
  const myRecords = ref<AttendanceRecord[]>([]);
  const todayRecord = ref<AttendanceRecord | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Fetch attendance settings
  const fetchSettings = async () => {
    try {
      const { data, error: err } = await supabase
        .from("attendance_settings")
        .select("*")
        .single();

      if (err && err.code !== "PGRST116") throw err;
      settings.value = data;
      return data;
    } catch (err: any) {
      console.error("Error fetching attendance settings:", err);
      error.value = err.message;
      return null;
    }
  };

  // Update attendance settings
  const updateSettings = async (updates: Partial<AttendanceSettings>) => {
    try {
      if (!settings.value?.id) {
        // Insert new settings
        const { data, error: err } = await supabase
          .from("attendance_settings")
          .insert(updates)
          .select()
          .single();

        if (err) throw err;
        settings.value = data;
        return data;
      }

      const { data, error: err } = await supabase
        .from("attendance_settings")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", settings.value.id)
        .select()
        .single();

      if (err) throw err;
      settings.value = data;
      return data;
    } catch (err: any) {
      console.error("Error updating attendance settings:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Fetch all attendance records (for HR)
  const fetchAllRecords = async (filters?: {
    startDate?: string;
    endDate?: string;
    userId?: string;
    isLate?: boolean;
    isSuspicious?: boolean;
    departmentId?: string;
  }) => {
    loading.value = true;
    try {
      let query = supabase
        .from("attendance_records")
        .select(`
          *,
          user:profiles!attendance_records_user_id_fkey(
            id, first_name, last_name, email, staff_code, avatar_url,
            department:departments(name),
            position:positions(name)
          ),
          flagged_by_user:profiles!attendance_records_flagged_by_fkey(
            first_name, last_name
          )
        `)
        .order("attendance_date", { ascending: false })
        .order("clock_in_time", { ascending: false });

      if (filters?.startDate) {
        query = query.gte("attendance_date", filters.startDate);
      }
      if (filters?.endDate) {
        query = query.lte("attendance_date", filters.endDate);
      }
      if (filters?.userId) {
        query = query.eq("user_id", filters.userId);
      }
      if (filters?.isLate !== undefined) {
        query = query.eq("is_late", filters.isLate);
      }
      if (filters?.isSuspicious !== undefined) {
        query = query.eq("is_suspicious", filters.isSuspicious);
      }

      const { data, error: err } = await query;

      if (err) throw err;
      records.value = data || [];
      return data;
    } catch (err: any) {
      console.error("Error fetching attendance records:", err);
      error.value = err.message;
      return [];
    } finally {
      loading.value = false;
    }
  };

  // Fetch my attendance records
  const fetchMyRecords = async (userId: string, month?: string) => {
    loading.value = true;
    try {
      let query = supabase
        .from("attendance_records")
        .select("*")
        .eq("user_id", userId)
        .order("attendance_date", { ascending: false });

      if (month) {
        const startOfMonth = `${month}-01`;
        const endOfMonth = new Date(
          parseInt(month.split("-")[0]),
          parseInt(month.split("-")[1]),
          0
        ).toISOString().split("T")[0];
        query = query.gte("attendance_date", startOfMonth).lte("attendance_date", endOfMonth);
      }

      const { data, error: err } = await query;

      if (err) throw err;
      myRecords.value = data || [];
      return data;
    } catch (err: any) {
      console.error("Error fetching my attendance records:", err);
      error.value = err.message;
      return [];
    } finally {
      loading.value = false;
    }
  };

  // Fetch today's record for current user
  const fetchTodayRecord = async (userId: string) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const { data, error: err } = await supabase
        .from("attendance_records")
        .select("*")
        .eq("user_id", userId)
        .eq("attendance_date", today)
        .single();

      if (err && err.code !== "PGRST116") throw err;
      todayRecord.value = data;
      return data;
    } catch (err: any) {
      console.error("Error fetching today's record:", err);
      error.value = err.message;
      return null;
    }
  };

  // Clock In
  const clockIn = async (
    userId: string,
    photoUrl: string,
    location?: { lat: number; lng: number }
  ) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const now = new Date().toISOString();
      
      // Debug: Log clock in time being sent
      const clockInDate = new Date();
      console.log("=== CLOCK IN DEBUG ===");
      console.log("Clock in time (ISO):", now);
      console.log("Clock in time (local):", clockInDate.toLocaleString());
      console.log("Clock in hour:", clockInDate.getHours());
      console.log("Clock in minute:", clockInDate.getMinutes());
      console.log("Settings clock_in_time:", settings.value?.clock_in_time);
      
      // Calculate expected late minutes locally for comparison
      if (settings.value?.clock_in_time) {
        const [schedHour, schedMin] = settings.value.clock_in_time.split(':').map(Number);
        const scheduledMinutes = schedHour * 60 + schedMin;
        const actualMinutes = clockInDate.getHours() * 60 + clockInDate.getMinutes();
        const expectedLateMinutes = actualMinutes - scheduledMinutes;
        console.log("Scheduled time (from settings):", settings.value.clock_in_time);
        console.log("Scheduled minutes since midnight:", scheduledMinutes);
        console.log("Actual minutes since midnight:", actualMinutes);
        console.log("Expected late minutes (local calc):", expectedLateMinutes);
      }

      // Calculate late status on frontend (more reliable than DB trigger)
      let isLate = false;
      let lateMinutes = 0;
      
      if (settings.value?.clock_in_time) {
        const [schedHour, schedMin] = settings.value.clock_in_time.split(':').map(Number);
        const graceMinutes = settings.value.grace_period_minutes || 0;
        const scheduledMinutes = schedHour * 60 + schedMin + graceMinutes;
        const actualMinutes = clockInDate.getHours() * 60 + clockInDate.getMinutes();
        
        if (actualMinutes > scheduledMinutes) {
          isLate = true;
          lateMinutes = actualMinutes - (schedHour * 60 + schedMin); // Late from scheduled time, not threshold
        }
      }

      const { data, error: err } = await supabase
        .from("attendance_records")
        .insert({
          user_id: userId,
          attendance_date: today,
          clock_in_time: now,
          clock_in_photo_url: photoUrl,
          clock_in_location: location || null,
          is_late: isLate,
          late_minutes: lateMinutes,
        })
        .select()
        .single();

      if (err) throw err;
      
      // Debug: Log what the database returned
      console.log("=== DATABASE RESPONSE ===");
      console.log("Sent is_late:", isLate);
      console.log("Sent late_minutes:", lateMinutes);
      console.log("Returned is_late:", data.is_late);
      console.log("Returned late_minutes:", data.late_minutes);
      console.log("=========================");
      
      todayRecord.value = data;
      return data;
    } catch (err: any) {
      console.error("Error clocking in:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Clock Out
  const clockOut = async (
    recordId: string,
    photoUrl: string,
    location?: { lat: number; lng: number }
  ) => {
    try {
      const now = new Date().toISOString();

      const { data, error: err } = await supabase
        .from("attendance_records")
        .update({
          clock_out_time: now,
          clock_out_photo_url: photoUrl,
          clock_out_location: location || null,
          updated_at: now,
        })
        .eq("id", recordId)
        .select()
        .single();

      if (err) throw err;
      todayRecord.value = data;
      return data;
    } catch (err: any) {
      console.error("Error clocking out:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Upload attendance photo
  const uploadPhoto = async (file: File | Blob, userId: string, type: "in" | "out") => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const timestamp = Date.now();
      const fileName = `${userId}/${today}/${type}_${timestamp}.jpg`;

      const { data, error: err } = await supabase.storage
        .from("attendance-photos")
        .upload(fileName, file, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (err) throw err;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("attendance-photos")
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (err: any) {
      console.error("Error uploading photo:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Flag attendance as suspicious (HR)
  const flagAsSuspicious = async (
    recordId: string,
    flaggedBy: string,
    reason: string
  ) => {
    try {
      const { data, error: err } = await supabase
        .from("attendance_records")
        .update({
          is_suspicious: true,
          suspicious_reason: reason,
          flagged_by: flaggedBy,
          flagged_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", recordId)
        .select()
        .single();

      if (err) throw err;

      // Update in local records
      const index = records.value.findIndex((r) => r.id === recordId);
      if (index !== -1) {
        records.value[index] = { ...records.value[index], ...data };
      }

      return data;
    } catch (err: any) {
      console.error("Error flagging attendance:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Clear suspicious flag
  const clearSuspiciousFlag = async (recordId: string) => {
    try {
      const { data, error: err } = await supabase
        .from("attendance_records")
        .update({
          is_suspicious: false,
          suspicious_reason: null,
          flagged_by: null,
          flagged_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", recordId)
        .select()
        .single();

      if (err) throw err;

      // Update in local records
      const index = records.value.findIndex((r) => r.id === recordId);
      if (index !== -1) {
        records.value[index] = { ...records.value[index], ...data };
      }

      return data;
    } catch (err: any) {
      console.error("Error clearing suspicious flag:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Get attendance record by ID
  const getRecordById = async (recordId: string) => {
    try {
      const { data, error: err } = await supabase
        .from("attendance_records")
        .select(`
          *,
          user:profiles!attendance_records_user_id_fkey(
            id, first_name, last_name, email, staff_code, avatar_url,
            department:departments(name),
            position:positions(name)
          ),
          flagged_by_user:profiles!attendance_records_flagged_by_fkey(
            first_name, last_name
          )
        `)
        .eq("id", recordId)
        .single();

      if (err) throw err;
      return data;
    } catch (err: any) {
      console.error("Error fetching attendance record:", err);
      error.value = err.message;
      return null;
    }
  };

  // Delete attendance record (HR only - for development)
  const deleteRecord = async (record: AttendanceRecord) => {
    try {
      // Delete photos from storage if they exist
      const photosToDelete: string[] = [];
      
      if (record.clock_in_photo_url) {
        // Extract file path from URL
        const clockInPath = record.clock_in_photo_url.split('/attendance-photos/')[1];
        if (clockInPath) photosToDelete.push(clockInPath);
      }
      
      if (record.clock_out_photo_url) {
        const clockOutPath = record.clock_out_photo_url.split('/attendance-photos/')[1];
        if (clockOutPath) photosToDelete.push(clockOutPath);
      }

      // Delete photos from storage
      if (photosToDelete.length > 0) {
        const { error: storageErr } = await supabase.storage
          .from("attendance-photos")
          .remove(photosToDelete);
        
        if (storageErr) {
          console.warn("Error deleting photos:", storageErr);
        }
      }

      // Delete the record from database
      const { error: err } = await supabase
        .from("attendance_records")
        .delete()
        .eq("id", record.id);

      if (err) throw err;

      // Remove from local records
      records.value = records.value.filter((r) => r.id !== record.id);
      myRecords.value = myRecords.value.filter((r) => r.id !== record.id);
      if (todayRecord.value?.id === record.id) {
        todayRecord.value = null;
      }

      return true;
    } catch (err: any) {
      console.error("Error deleting attendance record:", err);
      error.value = err.message;
      throw err;
    }
  };

  // Stats
  const stats = computed(() => {
    const total = records.value.length;
    const late = records.value.filter((r) => r.is_late).length;
    const suspicious = records.value.filter((r) => r.is_suspicious).length;
    const onTime = total - late;

    return {
      total,
      late,
      suspicious,
      onTime,
      latePercentage: total > 0 ? Math.round((late / total) * 100) : 0,
    };
  });

  return {
    settings,
    records,
    myRecords,
    todayRecord,
    loading,
    error,
    stats,
    fetchSettings,
    updateSettings,
    fetchAllRecords,
    fetchMyRecords,
    fetchTodayRecord,
    clockIn,
    clockOut,
    uploadPhoto,
    flagAsSuspicious,
    clearSuspiciousFlag,
    getRecordById,
    deleteRecord,
  };
});
