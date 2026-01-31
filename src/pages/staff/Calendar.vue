<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useCompanyCalendarStore, type CompanyEvent } from "@/stores/companyCalendar";
import { useAuthStore } from "@/stores/auth";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const calendarStore = useCompanyCalendarStore();
const authStore = useAuthStore();

const loading = ref(true);
const showEventModal = ref(false);
const showEventDetailModal = ref(false);
const showBirthdayModal = ref(false);
const selectedEvent = ref<CompanyEvent | null>(null);
const selectedBirthday = ref<{ id: string; first_name: string; last_name: string; birthday: string; avatar_url: string | null } | null>(null);
const formError = ref("");
const formSuccess = ref("");

const currentDate = ref(new Date());
const currentYear = computed(() => currentDate.value.getFullYear());
const currentMonth = computed(() => currentDate.value.getMonth());
const viewMode = ref<'month' | 'week' | 'day' | 'list'>('month');

const formData = ref({
  title: "",
  description: "",
  event_type: "company" as CompanyEvent["event_type"],
  start_date: "",
  end_date: "",
  is_all_day: true,
});

const eventTypeOptions = [
  { value: "holiday", label: "Public Holiday" },
  { value: "company", label: "Company Event" },
  { value: "meeting", label: "Meeting" },
  { value: "training", label: "Training" },
  { value: "other", label: "Other" },
];

const isAdmin = computed(() => authStore.isAdmin);

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const upcomingEventsList = computed(() => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return calendarStore.events
    .filter(e => new Date(e.start_date) >= today)
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());
});

const allEventsList = computed(() => {
  return calendarStore.events
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());
});

onMounted(async () => {
  try {
    await Promise.all([
      calendarStore.fetchEvents(),
      calendarStore.fetchStaffBirthdays(),
    ]);
  } catch (err) {
    console.error("Error loading calendar data:", err);
  } finally {
    loading.value = false;
  }
});

// Generate calendar days for current month
const calendarDays = computed(() => {
  const year = currentYear.value;
  const month = currentMonth.value;
  
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startPadding = firstDay.getDay();
  const totalDays = lastDay.getDate();
  
  const days: Array<{
    date: Date;
    day: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    events: Array<{ id: string; title: string; type: string; color: string }>;
  }> = [];
  
  // Previous month padding
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startPadding - 1; i >= 0; i--) {
    const date = new Date(year, month - 1, prevMonthLastDay - i);
    days.push({
      date,
      day: prevMonthLastDay - i,
      isCurrentMonth: false,
      isToday: false,
      events: [],
    });
  }
  
  // Current month days
  const today = new Date();
  for (let i = 1; i <= totalDays; i++) {
    const date = new Date(year, month, i);
    const dateStr = date.toISOString().split("T")[0];
    const dayEvents = calendarStore.getCalendarEvents.filter((e) => e.date === dateStr);
    
    days.push({
      date,
      day: i,
      isCurrentMonth: true,
      isToday: date.toDateString() === today.toDateString(),
      events: dayEvents,
    });
  }
  
  // Next month padding
  const remainingDays = 42 - days.length; // 6 rows * 7 days
  for (let i = 1; i <= remainingDays; i++) {
    const date = new Date(year, month + 1, i);
    days.push({
      date,
      day: i,
      isCurrentMonth: false,
      isToday: false,
      events: [],
    });
  }
  
  return days;
});

// Week view data
const weekDays = computed(() => {
  const date = new Date(currentDate.value);
  const day = date.getDay();
  const diff = date.getDate() - day;
  const weekStart = new Date(date.setDate(diff));
  
  const days: Array<{
    date: Date;
    day: number;
    dayName: string;
    isToday: boolean;
    events: Array<{ id: string; title: string; type: string; color: string }>;
  }> = [];
  
  const today = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    const dayEvents = calendarStore.getCalendarEvents.filter((e) => e.date === dateStr);
    
    days.push({
      date: d,
      day: d.getDate(),
      dayName: dayNames[d.getDay()],
      isToday: d.toDateString() === today.toDateString(),
      events: dayEvents,
    });
  }
  
  return days;
});

// Day view data
const dayEvents = computed(() => {
  const dateStr = currentDate.value.toISOString().split("T")[0];
  return calendarStore.getCalendarEvents.filter((e) => e.date === dateStr);
});

const currentDayName = computed(() => {
  return currentDate.value.toLocaleDateString('en-MY', { weekday: 'long' });
});

const prevPeriod = () => {
  if (viewMode.value === 'month') {
    currentDate.value = new Date(currentYear.value, currentMonth.value - 1, 1);
  } else if (viewMode.value === 'week') {
    const d = new Date(currentDate.value);
    d.setDate(d.getDate() - 7);
    currentDate.value = d;
  } else if (viewMode.value === 'day') {
    const d = new Date(currentDate.value);
    d.setDate(d.getDate() - 1);
    currentDate.value = d;
  }
};

const nextPeriod = () => {
  if (viewMode.value === 'month') {
    currentDate.value = new Date(currentYear.value, currentMonth.value + 1, 1);
  } else if (viewMode.value === 'week') {
    const d = new Date(currentDate.value);
    d.setDate(d.getDate() + 7);
    currentDate.value = d;
  } else if (viewMode.value === 'day') {
    const d = new Date(currentDate.value);
    d.setDate(d.getDate() + 1);
    currentDate.value = d;
  }
};

const goToToday = () => {
  currentDate.value = new Date();
};

const headerTitle = computed(() => {
  if (viewMode.value === 'month') {
    return `${monthNames[currentMonth.value]} ${currentYear.value}`;
  } else if (viewMode.value === 'week') {
    const start = weekDays.value[0];
    const end = weekDays.value[6];
    if (start.date.getMonth() === end.date.getMonth()) {
      return `${start.day} - ${end.day} ${monthNames[start.date.getMonth()]} ${start.date.getFullYear()}`;
    }
    return `${start.day} ${monthNames[start.date.getMonth()].slice(0, 3)} - ${end.day} ${monthNames[end.date.getMonth()].slice(0, 3)} ${end.date.getFullYear()}`;
  } else if (viewMode.value === 'day') {
    return currentDate.value.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  return `${monthNames[currentMonth.value]} ${currentYear.value}`;
});

const resetForm = () => {
  formData.value = {
    title: "",
    description: "",
    event_type: "company",
    start_date: "",
    end_date: "",
    is_all_day: true,
  };
  formError.value = "";
};

const openEventModal = () => {
  resetForm();
  showEventModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.title) {
    formError.value = "Title is required";
    return;
  }
  if (!formData.value.start_date) {
    formError.value = "Start date is required";
    return;
  }

  formError.value = "";

  const { error } = await calendarStore.createEvent({
    title: formData.value.title,
    description: formData.value.description || undefined,
    event_type: formData.value.event_type,
    start_date: formData.value.start_date,
    end_date: formData.value.end_date || undefined,
    is_all_day: formData.value.is_all_day,
  });

  if (error) {
    formError.value = error;
  } else {
    showEventModal.value = false;
    formSuccess.value = "Event created successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const viewEventDetail = (eventId: string) => {
  // Check if it's a birthday event
  if (eventId.startsWith('birthday-')) {
    const staffId = eventId.replace('birthday-', '');
    const staff = calendarStore.staffBirthdays.find((s) => s.id === staffId);
    if (staff) {
      selectedBirthday.value = staff;
      showBirthdayModal.value = true;
    }
    return;
  }
  
  const event = calendarStore.events.find((e) => e.id === eventId);
  if (event) {
    selectedEvent.value = event;
    showEventDetailModal.value = true;
  }
};

const getEventBadgeClass = (type: string) => {
  switch (type) {
    case 'holiday':
      return 'bg-rose-500 text-white shadow-rose-200/50 hover:bg-rose-600';
    case 'meeting':
      return 'bg-violet-500 text-white shadow-violet-200/50 hover:bg-violet-600';
    case 'training':
      return 'bg-emerald-500 text-white shadow-emerald-200/50 hover:bg-emerald-600';
    case 'company':
      return 'bg-amber-500 text-white shadow-amber-200/50 hover:bg-amber-600';
    case 'birthday':
      return 'bg-pink-500 text-white shadow-pink-200/50 hover:bg-pink-600';
    case 'anniversary':
      return 'bg-cyan-500 text-white shadow-cyan-200/50 hover:bg-cyan-600';
    default:
      return 'bg-blue-500 text-white shadow-blue-200/50 hover:bg-blue-600';
  }
};

const getEventBorderClass = (type: string) => {
  // Sidebar event cards - Vibrant pastel look
  switch (type) {
    case 'holiday':
      return 'bg-sky-50 border-l-[4px] border-sky-500 hover:bg-sky-100 text-sky-900';
    case 'meeting':
      return 'bg-violet-50 border-l-[4px] border-violet-500 hover:bg-violet-100 text-violet-900';
    case 'training':
      return 'bg-emerald-50 border-l-[4px] border-emerald-500 hover:bg-emerald-100 text-emerald-900';
    case 'company':
      return 'bg-amber-50 border-l-[4px] border-amber-500 hover:bg-amber-100 text-amber-900';
    case 'birthday':
      return 'bg-pink-50 border-l-[4px] border-pink-500 hover:bg-pink-100 text-pink-900';
    case 'anniversary':
      return 'bg-cyan-50 border-l-[4px] border-cyan-500 hover:bg-cyan-100 text-cyan-900';
    default:
      return 'bg-blue-50 border-l-[4px] border-blue-500 hover:bg-blue-100 text-blue-900';
  }
};

const getEventIconColor = (type: string) => {
  switch (type) {
    case 'holiday': return 'text-sky-500';
    case 'meeting': return 'text-violet-500';
    case 'training': return 'text-emerald-500';
    case 'company': return 'text-amber-500';
    case 'birthday': return 'text-pink-500';
    case 'anniversary': return 'text-cyan-500';
    default: return 'text-blue-500';
  }
};

const calculateAge = (birthday: string) => {
  const today = new Date();
  const birthDate = new Date(birthday);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const getEventTypeLabel = (type: string) => {
  const option = eventTypeOptions.find((o) => o.value === type);
  return option?.label || type;
};

const getEventTypeColor = (type: string) => {
  switch (type) {
    case "holiday": return "text-red-600";
    case "meeting": return "text-purple-600";
    case "training": return "text-green-600";
    case "company": return "text-orange-600";
    case "birthday": return "text-pink-600";
    default: return "text-blue-600";
  }
};
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Calendar</h2>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Calendar Layout -->
    <div v-else class="grid grid-cols-12 gap-5">
      <!-- Left Sidebar - Event List -->
      <div class="col-span-12 lg:col-span-3 flex flex-col gap-5 h-full">
        <!-- Add Event Button -->
        <div class="intro-y box p-4 shadow-sm border-0 flex-shrink-0">
          <Button v-if="isAdmin" variant="primary" @click="openEventModal" class="w-full shadow-md shadow-primary/20 hover:shadow-lg transition-all">
            <Lucide icon="Plus" class="w-4 h-4 mr-2" />
            Add New Schedule
          </Button>
        </div>

        <!-- Upcoming Events List -->
        <div class="intro-y box overflow-hidden shadow-md border border-slate-100 flex-1 flex flex-col min-h-0" style="max-height: calc(100vh - 250px);">
          <div class="p-5 border-b border-indigo-100 bg-indigo-50/50 flex-shrink-0">
            <h3 class="font-bold text-indigo-900 flex items-center gap-2.5 text-base">
              <div class="w-8 h-8 rounded-lg bg-white shadow-sm text-indigo-600 flex items-center justify-center">
                <Lucide icon="CalendarDays" class="w-4 h-4" />
              </div>
              Upcoming Events
            </h3>
          </div>
          <div class="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50/50">
            <div
              v-for="event in upcomingEventsList"
              :key="event.id"
              class="p-3.5 rounded-xl cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md shadow-sm border border-transparent"
              :class="getEventBorderClass(event.event_type)"
              @click="viewEventDetail(event.id)"
            >
              <div class="flex items-start gap-3">
                <div class="flex-shrink-0 mt-0.5 p-1.5 bg-white/60 rounded-lg backdrop-blur-sm">
                  <Lucide
                    :icon="event.event_type === 'holiday' ? 'PartyPopper' : event.event_type === 'meeting' ? 'Users' : 'Calendar'"
                    class="w-4 h-4"
                    :class="getEventIconColor(event.event_type)"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <div class="font-semibold text-sm truncate leading-snug">{{ event.title }}</div>
                  <div class="text-xs opacity-80 mt-1 flex items-center gap-1.5 font-medium">
                    <Lucide icon="Clock" class="w-3 h-3" />
                    {{ new Date(event.start_date).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) }}
                    <span v-if="event.end_date && event.end_date !== event.start_date">
                      - {{ new Date(event.end_date).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="upcomingEventsList.length === 0" class="p-10 text-center">
              <div class="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3 rotate-12">
                <Lucide icon="CalendarX" class="w-8 h-8 text-slate-400" />
              </div>
              <div class="text-slate-500 font-medium">No upcoming events</div>
            </div>
          </div>
        </div>
      </div>
      <div class="col-span-12 lg:col-span-9">
        <div class="intro-y box overflow-hidden shadow-sm border-0 h-full flex flex-col">
          <!-- Calendar Header -->
          <div class="flex items-center justify-between p-6 border-b border-slate-100 bg-white/80 backdrop-blur-md sticky top-0 z-10">
            <div class="flex items-center gap-3">
              <div class="flex bg-slate-100 p-1 rounded-xl shadow-inner">
                <Button variant="outline-secondary" size="sm" @click="prevPeriod" class="h-9 w-9 p-0 hover:bg-white hover:shadow-sm hover:text-primary rounded-lg transition-all">
                  <Lucide icon="ChevronLeft" class="w-5 h-5 text-slate-600" />
                </Button>
                <Button variant="outline-secondary" size="sm" @click="nextPeriod" class="h-9 w-9 p-0 hover:bg-white hover:shadow-sm hover:text-primary rounded-lg transition-all">
                  <Lucide icon="ChevronRight" class="w-5 h-5 text-slate-600" />
                </Button>
              </div>
              <Button variant="outline-primary" size="sm" @click="goToToday" class="h-9 px-5 font-semibold rounded-xl border-primary/20 hover:bg-primary/5 text-primary">
                Today
              </Button>
            </div>
            
            <h3 class="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
              <span class="text-primary">{{ headerTitle }}</span>
            </h3>

            <div class="flex items-center gap-1 bg-slate-100 p-1.5 rounded-xl shadow-inner">
              <button
                v-for="mode in ['month', 'week', 'day', 'list']"
                :key="mode"
                @click="viewMode = mode as any"
                :class="[
                  'px-5 py-2 text-sm rounded-lg transition-all duration-200 capitalize font-semibold',
                  viewMode === mode 
                    ? 'bg-primary text-white shadow-md shadow-primary/20 scale-100' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-white/60'
                ]"
              >
                {{ mode }}
              </button>
            </div>
          </div>

          <!-- Month View -->
          <template v-if="viewMode === 'month'">
            <!-- Day Headers -->
            <div class="grid grid-cols-7 bg-primary/5 border-b border-primary/10">
              <div
                v-for="day in dayNames"
                :key="day"
                class="py-4 text-center font-bold text-primary text-xs uppercase tracking-widest cursor-default"
              >
                {{ day }}
              </div>
            </div>

            <!-- Calendar Grid -->
            <div class="grid grid-cols-7 flex-1 auto-rows-fr bg-slate-100 gap-px border-b border-slate-100">
            <div
              v-for="(day, index) in calendarDays"
              :key="index"
              class="min-h-[140px] p-2.5 bg-white transition-all relative group hover:bg-slate-50"
              :class="{
                'bg-slate-50/50 text-slate-400': !day.isCurrentMonth,
                'bg-blue-50/20': day.isToday,
              }"
            >
              <div
                class="text-sm font-semibold mb-2 flex items-center justify-center w-8 h-8 rounded-full transition-all duration-300"
                :class="{
                  'text-slate-400': !day.isCurrentMonth,
                  'bg-primary text-white shadow-lg shadow-primary/40 scale-110 ring-2 ring-primary/20': day.isToday,
                  'text-slate-700 group-hover:bg-slate-100': day.isCurrentMonth && !day.isToday,
                }"
              >
                {{ day.day }}
              </div>
              <div class="space-y-1.5">
                <div
                  v-for="event in day.events.slice(0, 3)"
                  :key="event.id"
                  class="text-[11px] px-2.5 py-1.5 rounded-lg truncate cursor-pointer transition-all hover:scale-[1.03] hover:shadow-md font-semibold flex items-center gap-1.5 tracking-tight shadow-sm"
                  :class="getEventBadgeClass(event.type)"
                  @click="viewEventDetail(event.id)"
                  :title="event.title"
                >
                  <span v-if="event.type === 'birthday'" class="text-[10px] -ml-0.5">🎂</span>
                  <span v-else-if="event.type === 'holiday'" class="text-[10px] -ml-0.5">🎉</span>
                  <span class="truncate">{{ event.title.replace('🎂 ', '') }}</span>
                </div>
                <div
                  v-if="day.events.length > 3"
                  class="text-[10px] text-slate-400 px-2 font-medium hover:text-primary transition-colors cursor-pointer"
                >
                  +{{ day.events.length - 3 }} more
                </div>
              </div>
            </div>
          </div>
          </template>

          <!-- Week View -->
          <template v-else-if="viewMode === 'week'">
            <div class="grid grid-cols-7 border-b border-primary/10 bg-primary/5">
              <div
                v-for="day in weekDays"
                :key="day.date.toISOString()"
                class="p-3 text-center border-r border-primary/5 last:border-r-0"
              >
                <div class="text-xs uppercase font-bold text-primary tracking-widest">{{ day.dayName }}</div>
                <div
                  class="text-lg font-semibold mt-1 w-8 h-8 mx-auto flex items-center justify-center rounded-full transition-all duration-300"
                  :class="day.isToday ? 'bg-primary text-white shadow-lg shadow-primary/30 scale-110' : 'text-slate-600'"
                >
                  {{ day.day }}
                </div>
              </div>
            </div>
            <div class="grid grid-cols-7 min-h-[400px] bg-slate-50 flex-1">
              <div
                v-for="day in weekDays"
                :key="day.date.toISOString()"
                class="p-2 border-r border-slate-100 last:border-r-0 hover:bg-white transition-colors"
                :class="day.isToday ? 'bg-blue-50/30' : ''"
              >
                <div class="space-y-1.5">
                  <div
                    v-for="event in day.events"
                    :key="event.id"
                    class="text-[11px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all hover:scale-[1.02] hover:shadow-md font-semibold tracking-tight shadow-sm border border-white/20"
                    :class="getEventBadgeClass(event.type)"
                    @click="viewEventDetail(event.id)"
                    :title="event.title"
                  >
                    <div class="flex items-center gap-1.5">
                      <span v-if="event.type === 'birthday'" class="text-[10px]">🎂</span>
                      <span v-else-if="event.type === 'holiday'" class="text-[10px]">🎉</span>
                      <span class="truncate">{{ event.title.replace('🎂 ', '') }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- Day View -->
          <template v-else-if="viewMode === 'day'">
            <div class="p-8 h-full flex flex-col items-center justify-center bg-slate-50/30">
              <div class="text-center mb-8">
                <div class="text-6xl font-black text-primary drop-shadow-sm">{{ currentDate.getDate() }}</div>
                <div class="text-xl text-slate-500 font-medium mt-2 uppercase tracking-widest">{{ currentDayName }}</div>
              </div>
              <div v-if="dayEvents.length > 0" class="space-y-4 w-full max-w-lg">
                <div
                  v-for="event in dayEvents"
                  :key="event.id"
                  class="p-5 rounded-2xl cursor-pointer transition-all hover:scale-[1.02] hover:shadow-lg shadow-md border-l-[6px] bg-white group"
                  :class="getEventBorderClass(event.event_type).replace('bg-', 'border-')"
                  @click="viewEventDetail(event.id)"
                >
                  <div class="flex items-start gap-4">
                    <div class="p-3 rounded-xl bg-slate-50 group-hover:bg-white transition-colors">
                      <Lucide 
                        :icon="event.event_type === 'holiday' ? 'PartyPopper' : event.event_type === 'meeting' ? 'Users' : 'Calendar'" 
                        class="w-6 h-6"
                        :class="getEventIconColor(event.event_type)"
                      />
                    </div>
                    <div>
                      <div class="font-bold text-lg text-slate-800 flex items-center gap-2">
                        <span v-if="event.event_type === 'birthday'">🎂</span>
                        <span v-else-if="event.event_type === 'holiday'">🎉</span>
                        {{ event.title.replace('🎂 ', '') }}
                      </div>
                      <div class="flex items-center gap-3 mt-2 text-sm font-medium">
                        <span class="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 capitalize">
                          {{ event.event_type }}
                        </span>
                        <span v-if="!event.is_all_day && event.start_time" class="text-slate-500 flex items-center gap-1">
                          <Lucide icon="Clock" class="w-3.5 h-3.5" />
                          {{ event.start_time }} - {{ event.end_time }}
                        </span>
                      </div>
                      <div v-if="event.description" class="text-slate-500 mt-2 text-sm line-clamp-2">
                        {{ event.description }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div v-else class="text-center py-12">
                <div class="w-20 h-20 bg-white rounded-3xl shadow-sm flex items-center justify-center mx-auto mb-4 rotate-12 ring-4 ring-slate-50">
                  <Lucide icon="CalendarCheck" class="w-10 h-10 text-slate-300" />
                </div>
                <div class="text-xl font-semibold text-slate-600">No Events</div>
                <div class="text-slate-400 mt-1">Enjoy your free time!</div>
              </div>
            </div>
          </template>

          <!-- List View -->
          <div v-else-if="viewMode === 'list'" class="flex-1 overflow-y-auto bg-slate-50/30">
            <div class="max-w-4xl mx-auto p-6 space-y-4">
              <div
                v-for="event in allEventsList"
                :key="event.id"
                class="p-5 rounded-2xl bg-white hover:shadow-md transition-all cursor-pointer border border-slate-100 group relative overflow-hidden"
                @click="viewEventDetail(event.id)"
              >
                <!-- Color Bar -->
                <div class="absolute left-0 top-0 bottom-0 w-1.5" :class="getEventBadgeClass(event.event_type).split(' ')[0]"></div>
                
                <div class="flex items-start gap-6 pl-2">
                  <div class="flex-shrink-0 w-20 text-center py-1 bg-slate-50 rounded-xl border border-slate-100 group-hover:bg-white group-hover:shadow-sm transition-all">
                    <div class="text-2xl font-black text-slate-800">
                      {{ new Date(event.start_date).getDate() }}
                    </div>
                    <div class="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {{ new Date(event.start_date).toLocaleDateString('en-MY', { month: 'short' }) }}
                    </div>
                  </div>
                  
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-3 mb-1.5">
                      <span class="px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-500">
                        {{ getEventTypeLabel(event.event_type) }}
                      </span>
                      <span v-if="event.event_type === 'holiday'" class="text-sm">🎉</span>
                      <span v-if="event.event_type === 'birthday'" class="text-sm">🎂</span>
                    </div>
                    
                    <h4 class="text-lg font-bold text-slate-800 mb-1 group-hover:text-primary transition-colors">
                      {{ event.title.replace('🎂 ', '') }}
                    </h4>
                    
                    <div class="flex items-center gap-4 text-sm text-slate-500">
                      <div class="flex items-center gap-1.5">
                        <Lucide icon="Calendar" class="w-4 h-4 text-slate-400" />
                        {{ formatDate(event.start_date) }}
                        <span v-if="event.end_date && event.end_date !== event.start_date">
                          - {{ formatDate(event.end_date) }}
                        </span>
                      </div>
                    </div>
                    
                    <p v-if="event.description" class="text-slate-500 mt-2 text-sm line-clamp-1 group-hover:line-clamp-none transition-all">
                      {{ event.description }}
                    </p>
                  </div>
                  
                  <div class="flex-shrink-0 self-center opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0 duration-300">
                    <div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-primary group-hover:text-white">
                      <Lucide icon="ChevronRight" class="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
              
              <div v-if="allEventsList.length === 0" class="text-center py-20">
                <div class="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Lucide icon="CalendarSearch" class="w-10 h-10 text-slate-400" />
                </div>
                <div class="text-xl font-medium text-slate-600">No Events Found</div>
                <div class="text-slate-400">Your calendar is clear</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Add Event Modal -->
    <Dialog :open="showEventModal" @close="showEventModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Add Event</h2>
        </Dialog.Title>
        <Dialog.Description class="grid grid-cols-12 gap-4 gap-y-3">
          <div class="col-span-12">
            <FormLabel>Title</FormLabel>
            <FormInput v-model="formData.title" placeholder="Event title" />
          </div>
          <div class="col-span-12">
            <FormLabel>Event Type</FormLabel>
            <CustomDropdown
              v-model="formData.event_type"
              :options="eventTypeOptions"
            />
          </div>
          <div class="col-span-6">
            <FormLabel>Start Date</FormLabel>
            <FormInput v-model="formData.start_date" type="date" />
          </div>
          <div class="col-span-6">
            <FormLabel>End Date (Optional)</FormLabel>
            <FormInput v-model="formData.end_date" type="date" />
          </div>
          <div class="col-span-12">
            <FormLabel>Description (Optional)</FormLabel>
            <FormTextarea v-model="formData.description" rows="2" />
          </div>
          <div v-if="formError" class="col-span-12">
            <Alert variant="soft-danger">{{ formError }}</Alert>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            @click="showEventModal = false"
            class="w-20 mr-1"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            @click="handleSubmit"
            :disabled="calendarStore.loading"
          >
            <Lucide v-if="calendarStore.loading" icon="Loader2" class="w-4 h-4 mr-2 animate-spin" />
            Create
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Event Detail Modal -->
    <Dialog :open="showEventDetailModal" @close="showEventDetailModal = false">
      <Dialog.Panel v-if="selectedEvent">
        <Dialog.Title>
          <div class="flex items-center gap-3">
            <div 
              class="w-10 h-10 rounded-xl flex items-center justify-center"
              :class="getEventBadgeClass(selectedEvent.event_type)"
            >
              <Lucide 
                :icon="selectedEvent.event_type === 'holiday' ? 'PartyPopper' : selectedEvent.event_type === 'meeting' ? 'Users' : 'Calendar'" 
                class="w-5 h-5" 
              />
            </div>
            <h2 class="text-lg font-semibold">{{ selectedEvent.title }}</h2>
          </div>
        </Dialog.Title>
        <Dialog.Description class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <div class="text-sm text-slate-500">Event Type</div>
              <div class="font-medium capitalize">{{ getEventTypeLabel(selectedEvent.event_type) }}</div>
            </div>
            <div>
              <div class="text-sm text-slate-500">Date</div>
              <div class="font-medium">
                {{ formatDate(selectedEvent.start_date) }}
                <span v-if="selectedEvent.end_date && selectedEvent.end_date !== selectedEvent.start_date" class="text-slate-500">
                  → {{ formatDate(selectedEvent.end_date) }}
                </span>
              </div>
            </div>
          </div>
          <div v-if="selectedEvent.description" class="pt-2 border-t">
            <div class="text-sm text-slate-500 mb-2">Description</div>
            <div class="p-3 bg-slate-50 rounded-lg text-sm whitespace-pre-wrap">{{ selectedEvent.description }}</div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showEventDetailModal = false">
            Close
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Birthday Detail Modal -->
    <Dialog :open="showBirthdayModal" @close="showBirthdayModal = false">
      <Dialog.Panel v-if="selectedBirthday">
        <Dialog.Title>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-pink-500 flex items-center justify-center text-white text-xl shadow-md shadow-pink-200">
              🎂
            </div>
            <h2 class="text-lg font-semibold">{{ selectedBirthday.first_name }}'s Birthday</h2>
          </div>
        </Dialog.Title>
        <Dialog.Description>
          <div class="text-center py-6">
            <img
              :src="selectedBirthday.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedBirthday.first_name + ' ' + selectedBirthday.last_name)}&background=random&size=128`"
              class="w-24 h-24 rounded-full mx-auto mb-4 ring-4 ring-pink-100 shadow-lg"
              :alt="selectedBirthday.first_name"
            />
            <h3 class="text-xl font-bold text-slate-800">
              {{ selectedBirthday.first_name }} {{ selectedBirthday.last_name }}
            </h3>
            <div class="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-pink-50 border border-pink-100 rounded-full text-pink-700">
              <span class="text-xl">🎉</span>
              <div class="text-left">
                <div class="text-[10px] uppercase font-bold tracking-wider opacity-70">Birthday Date</div>
                <div class="font-bold text-pink-600">
                  {{ new Date(selectedBirthday.birthday).toLocaleDateString('en-MY', { day: 'numeric', month: 'long' }) }}
                </div>
              </div>
            </div>
            <div class="mt-6 flex flex-col items-center">
              <div class="text-slate-400 text-sm font-medium uppercase tracking-wide mb-1">Turning</div>
              <div class="text-4xl font-black text-slate-800 flex items-baseline gap-1">
                {{ calculateAge(selectedBirthday.birthday) + 1 }}
                <span class="text-base font-semibold text-slate-400">years old</span>
              </div>
            </div>
          </div>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showBirthdayModal = false">
            Close
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
