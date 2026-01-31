import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { supabase } from "@/lib/supabase";
import { useAuthStore } from "./auth";

export interface CompanyEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: "holiday" | "meeting" | "training" | "birthday" | "anniversary" | "company" | "other";
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  is_all_day: boolean;
  is_recurring: boolean;
  recurrence_rule: string | null;
  department_id: string | null;
  created_by: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompanyEventInput {
  title: string;
  description?: string;
  event_type: CompanyEvent["event_type"];
  start_date: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  is_all_day?: boolean;
  department_id?: string;
}

export interface StaffBirthday {
  id: string;
  first_name: string;
  last_name: string;
  birthday: string;
  avatar_url: string | null;
  department_id: string | null;
}

export const useCompanyCalendarStore = defineStore("companyCalendar", () => {
  const events = ref<CompanyEvent[]>([]);
  const staffBirthdays = ref<StaffBirthday[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Get events for a specific month
  const getEventsForMonth = (year: number, month: number) => {
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0);

    return events.value.filter((event) => {
      const eventStart = new Date(event.start_date);
      const eventEnd = event.end_date ? new Date(event.end_date) : eventStart;
      return eventStart <= endOfMonth && eventEnd >= startOfMonth;
    });
  };

  // Get holidays
  const holidays = computed(() => events.value.filter((e) => e.event_type === "holiday"));

  // Get today's birthdays
  const todaysBirthdays = computed(() => {
    const today = new Date();
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();

    return staffBirthdays.value.filter((staff) => {
      if (!staff.birthday) return false;
      const birthday = new Date(staff.birthday);
      return birthday.getMonth() + 1 === todayMonth && birthday.getDate() === todayDay;
    });
  });

  // Get upcoming birthdays (next 30 days)
  const upcomingBirthdays = computed(() => {
    const today = new Date();
    const thirtyDaysLater = new Date();
    thirtyDaysLater.setDate(today.getDate() + 30);

    return staffBirthdays.value
      .filter((staff) => {
        if (!staff.birthday) return false;
        const birthday = new Date(staff.birthday);
        // Set birthday to current year for comparison
        birthday.setFullYear(today.getFullYear());
        // If birthday already passed this year, check next year
        if (birthday < today) {
          birthday.setFullYear(today.getFullYear() + 1);
        }
        return birthday >= today && birthday <= thirtyDaysLater;
      })
      .sort((a, b) => {
        const aDate = new Date(a.birthday);
        const bDate = new Date(b.birthday);
        aDate.setFullYear(today.getFullYear());
        bDate.setFullYear(today.getFullYear());
        if (aDate < today) aDate.setFullYear(today.getFullYear() + 1);
        if (bDate < today) bDate.setFullYear(today.getFullYear() + 1);
        return aDate.getTime() - bDate.getTime();
      });
  });

  // Check if a date is a holiday
  const isHoliday = (date: Date) => {
    const dateStr = date.toISOString().split("T")[0];
    return holidays.value.some((h) => {
      const start = h.start_date;
      const end = h.end_date || h.start_date;
      return dateStr >= start && dateStr <= end;
    });
  };

  async function fetchEvents(filters?: { startDate?: string; endDate?: string; eventType?: string }) {
    try {
      loading.value = true;
      error.value = null;

      let query = supabase
        .from("company_events")
        .select("*")
        .eq("is_active", true)
        .order("start_date", { ascending: true });

      if (filters?.startDate) {
        query = query.gte("start_date", filters.startDate);
      }
      if (filters?.endDate) {
        query = query.lte("start_date", filters.endDate);
      }
      if (filters?.eventType) {
        query = query.eq("event_type", filters.eventType);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;
      events.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch events";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function fetchStaffBirthdays() {
    try {
      const { data, error: fetchError } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, birthday, avatar_url, department_id")
        .not("birthday", "is", null)
        .eq("is_active", true);

      if (fetchError) throw fetchError;
      staffBirthdays.value = data || [];
      return { data, error: null };
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to fetch birthdays";
      return { data: null, error: error.value };
    }
  }

  async function createEvent(input: CompanyEventInput) {
    const authStore = useAuthStore();

    try {
      loading.value = true;
      error.value = null;

      const { data, error: insertError } = await supabase
        .from("company_events")
        .insert({
          title: input.title,
          description: input.description || null,
          event_type: input.event_type,
          start_date: input.start_date,
          end_date: input.end_date || input.start_date,
          start_time: input.start_time || null,
          end_time: input.end_time || null,
          is_all_day: input.is_all_day ?? true,
          department_id: input.department_id || null,
          created_by: authStore.profile?.id || null,
          is_active: true,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (data) {
        events.value.push(data);
        // Sort by date
        events.value.sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to create event";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function updateEvent(eventId: string, updates: Partial<CompanyEventInput>) {
    try {
      loading.value = true;

      const { data, error: updateError } = await supabase
        .from("company_events")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", eventId)
        .select()
        .single();

      if (updateError) throw updateError;

      if (data) {
        const index = events.value.findIndex((e) => e.id === eventId);
        if (index !== -1) {
          events.value[index] = data;
        }
      }

      return { data, error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to update event";
      error.value = errorMsg;
      return { data: null, error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  async function deleteEvent(eventId: string) {
    try {
      loading.value = true;

      const { error: deleteError } = await supabase
        .from("company_events")
        .update({ is_active: false })
        .eq("id", eventId);

      if (deleteError) throw deleteError;

      events.value = events.value.filter((e) => e.id !== eventId);
      return { error: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to delete event";
      error.value = errorMsg;
      return { error: errorMsg };
    } finally {
      loading.value = false;
    }
  }

  // Get all events for calendar display (including birthdays as events)
  const getCalendarEvents = computed(() => {
    const calendarEvents: Array<{
      id: string;
      title: string;
      date: string;
      type: string;
      event_type: string;
      color: string;
      description?: string | null;
      is_all_day?: boolean;
      start_time?: string | null;
      end_time?: string | null;
    }> = [];

    // Add regular events
    events.value.forEach((event) => {
      let color = "bg-blue-500";
      switch (event.event_type) {
        case "holiday":
          color = "bg-red-500";
          break;
        case "meeting":
          color = "bg-purple-500";
          break;
        case "training":
          color = "bg-green-500";
          break;
        case "company":
          color = "bg-orange-500";
          break;
        case "birthday":
          color = "bg-pink-500";
          break;
        case "anniversary":
          color = "bg-yellow-500";
          break;
      }

      calendarEvents.push({
        id: event.id,
        title: event.title,
        date: event.start_date,
        type: event.event_type,
        event_type: event.event_type,
        color,
        description: event.description,
        is_all_day: event.is_all_day,
        start_time: event.start_time,
        end_time: event.end_time,
      });
    });

    // Add birthdays
    const currentYear = new Date().getFullYear();
    staffBirthdays.value.forEach((staff) => {
      if (!staff.birthday) return;
      const birthday = new Date(staff.birthday);
      const birthdayThisYear = `${currentYear}-${String(birthday.getMonth() + 1).padStart(2, "0")}-${String(birthday.getDate()).padStart(2, "0")}`;

      calendarEvents.push({
        id: `birthday-${staff.id}`,
        title: `🎂 ${staff.first_name} ${staff.last_name}'s Birthday`,
        date: birthdayThisYear,
        type: "birthday",
        event_type: "birthday",
        color: "bg-pink-500",
        description: null,
        is_all_day: true,
        start_time: null,
        end_time: null,
      });
    });

    return calendarEvents.sort((a, b) => a.date.localeCompare(b.date));
  });

  return {
    events,
    staffBirthdays,
    loading,
    error,
    holidays,
    todaysBirthdays,
    upcomingBirthdays,
    getEventsForMonth,
    isHoliday,
    getCalendarEvents,
    fetchEvents,
    fetchStaffBirthdays,
    createEvent,
    updateEvent,
    deleteEvent,
  };
});
