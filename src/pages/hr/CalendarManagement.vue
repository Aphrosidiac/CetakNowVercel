<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useCompanyCalendarStore, type CompanyEvent } from "@/stores/companyCalendar";
import Button from "@/components/Base/Button";
import { FormInput, FormLabel, FormTextarea } from "@/components/Base/Form";
import CustomDropdown from "@/components/Base/CustomDropdown";
import Lucide from "@/components/Base/Lucide";
import Alert from "@/components/Base/Alert";
import { Dialog } from "@/components/Base/Headless";

const calendarStore = useCompanyCalendarStore();

const loading = ref(true);
const showEventModal = ref(false);
const showDeleteModal = ref(false);
const isEditing = ref(false);
const selectedEvent = ref<CompanyEvent | null>(null);
const formError = ref("");
const formSuccess = ref("");
const typeFilter = ref("all");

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

const filterOptions = [
  { value: "all", label: "All Events" },
  { value: "holiday", label: "Holidays" },
  { value: "company", label: "Company Events" },
  { value: "meeting", label: "Meetings" },
  { value: "training", label: "Training" },
];

const filteredEvents = computed(() => {
  if (typeFilter.value === "all") return calendarStore.events;
  return calendarStore.events.filter((e) => e.event_type === typeFilter.value);
});

onMounted(async () => {
  try {
    await calendarStore.fetchEvents();
  } catch (err) {
    console.error("Error loading data:", err);
  } finally {
    loading.value = false;
  }
});

const resetForm = () => {
  formData.value = {
    title: "",
    description: "",
    event_type: "company",
    start_date: new Date().toISOString().split("T")[0],
    end_date: "",
    is_all_day: true,
  };
  formError.value = "";
  isEditing.value = false;
  selectedEvent.value = null;
};

const openCreateModal = () => {
  resetForm();
  showEventModal.value = true;
};

const openEditModal = (event: CompanyEvent) => {
  selectedEvent.value = event;
  isEditing.value = true;
  formData.value = {
    title: event.title,
    description: event.description || "",
    event_type: event.event_type,
    start_date: event.start_date,
    end_date: event.end_date || "",
    is_all_day: event.is_all_day,
  };
  showEventModal.value = true;
};

const openDeleteModal = (event: CompanyEvent) => {
  selectedEvent.value = event;
  showDeleteModal.value = true;
};

const handleSubmit = async () => {
  if (!formData.value.title.trim()) {
    formError.value = "Title is required";
    return;
  }
  if (!formData.value.start_date) {
    formError.value = "Start date is required";
    return;
  }

  formError.value = "";

  if (isEditing.value && selectedEvent.value) {
    const { error } = await calendarStore.updateEvent(selectedEvent.value.id, {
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
      formSuccess.value = "Event updated successfully";
      setTimeout(() => (formSuccess.value = ""), 3000);
    }
  } else {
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
  }
};

const handleDelete = async () => {
  if (!selectedEvent.value) return;

  const { error } = await calendarStore.deleteEvent(selectedEvent.value.id);
  if (error) {
    formError.value = error;
  } else {
    showDeleteModal.value = false;
    formSuccess.value = "Event deleted successfully";
    setTimeout(() => (formSuccess.value = ""), 3000);
  }
};

const getEventTypeBadge = (type: string) => {
  switch (type) {
    case "holiday":
      return { bg: "bg-red-100", text: "text-red-700", label: "Holiday" };
    case "company":
      return { bg: "bg-orange-100", text: "text-orange-700", label: "Company" };
    case "meeting":
      return { bg: "bg-purple-100", text: "text-purple-700", label: "Meeting" };
    case "training":
      return { bg: "bg-green-100", text: "text-green-700", label: "Training" };
    default:
      return { bg: "bg-slate-100", text: "text-slate-700", label: "Other" };
  }
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const holidayCount = computed(() => calendarStore.events.filter((e) => e.event_type === "holiday").length);
const upcomingCount = computed(() => {
  const today = new Date().toISOString().split("T")[0];
  return calendarStore.events.filter((e) => e.start_date >= today).length;
});
</script>

<template>
  <div class="intro-y mt-8">
    <div class="flex items-center justify-between mb-5">
      <h2 class="text-lg font-medium">Calendar Management</h2>
      <div class="flex items-center gap-3">
        <CustomDropdown
          v-model="typeFilter"
          :options="filterOptions"
          class="w-40"
        />
        <Button variant="primary" @click="openCreateModal">
          <Lucide icon="Plus" class="w-4 h-4 mr-2" />
          Add Event
        </Button>
      </div>
    </div>

    <Alert v-if="formError" variant="soft-danger" class="mb-4">
      {{ formError }}
      <button @click="formError = ''" class="ml-2 font-bold">×</button>
    </Alert>
    <Alert v-if="formSuccess" variant="soft-success" class="mb-4">
      {{ formSuccess }}
    </Alert>

    <!-- Summary Cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <Lucide icon="Calendar" class="w-6 h-6 text-red-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Public Holidays</div>
            <div class="text-xl font-bold">{{ holidayCount }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
            <Lucide icon="CalendarDays" class="w-6 h-6 text-blue-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Total Events</div>
            <div class="text-xl font-bold">{{ calendarStore.events.length }}</div>
          </div>
        </div>
      </div>
      <div class="intro-y box p-5">
        <div class="flex items-center">
          <div class="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
            <Lucide icon="Clock" class="w-6 h-6 text-green-600" />
          </div>
          <div class="ml-4">
            <div class="text-slate-500 text-sm">Upcoming</div>
            <div class="text-xl font-bold">{{ upcomingCount }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <Lucide icon="Loader2" class="w-8 h-8 animate-spin text-primary" />
    </div>

    <!-- Events Table -->
    <div v-else class="intro-y box overflow-hidden">
      <table class="w-full text-left">
        <thead>
          <tr class="bg-slate-50">
            <th class="px-5 py-3 font-medium">Title</th>
            <th class="px-5 py-3 font-medium">Type</th>
            <th class="px-5 py-3 font-medium">Start Date</th>
            <th class="px-5 py-3 font-medium">End Date</th>
            <th class="px-5 py-3 font-medium">Description</th>
            <th class="px-5 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="event in filteredEvents"
            :key="event.id"
            class="border-b border-slate-100 hover:bg-slate-50"
          >
            <td class="px-5 py-3 font-medium">{{ event.title }}</td>
            <td class="px-5 py-3">
              <span
                :class="[
                  'px-2 py-1 rounded-full text-xs font-medium',
                  getEventTypeBadge(event.event_type).bg,
                  getEventTypeBadge(event.event_type).text,
                ]"
              >
                {{ getEventTypeBadge(event.event_type).label }}
              </span>
            </td>
            <td class="px-5 py-3">{{ formatDate(event.start_date) }}</td>
            <td class="px-5 py-3">{{ event.end_date ? formatDate(event.end_date) : "-" }}</td>
            <td class="px-5 py-3 max-w-[200px] truncate">{{ event.description || "-" }}</td>
            <td class="px-5 py-3">
              <div class="flex items-center gap-2">
                <Button
                  variant="soft-primary"
                  size="sm"
                  @click="openEditModal(event)"
                >
                  <Lucide icon="Pencil" class="w-4 h-4" />
                </Button>
                <Button
                  variant="soft-danger"
                  size="sm"
                  @click="openDeleteModal(event)"
                >
                  <Lucide icon="Trash2" class="w-4 h-4" />
                </Button>
              </div>
            </td>
          </tr>
          <tr v-if="filteredEvents.length === 0">
            <td colspan="6" class="px-5 py-10 text-center text-slate-500">
              No events found
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Event Modal -->
    <Dialog :open="showEventModal" @close="showEventModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">{{ isEditing ? 'Edit Event' : 'Add Event' }}</h2>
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
          <Button variant="outline-secondary" @click="showEventModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="primary" @click="handleSubmit" :disabled="calendarStore.loading">
            {{ isEditing ? 'Update' : 'Create' }}
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>

    <!-- Delete Confirmation Modal -->
    <Dialog :open="showDeleteModal" @close="showDeleteModal = false">
      <Dialog.Panel>
        <Dialog.Title>
          <h2 class="text-base font-medium">Delete Event</h2>
        </Dialog.Title>
        <Dialog.Description>
          <p>Are you sure you want to delete this event?</p>
          <p class="mt-2 font-medium">{{ selectedEvent?.title }}</p>
        </Dialog.Description>
        <Dialog.Footer>
          <Button variant="outline-secondary" @click="showDeleteModal = false" class="mr-2">
            Cancel
          </Button>
          <Button variant="danger" @click="handleDelete" :disabled="calendarStore.loading">
            Delete
          </Button>
        </Dialog.Footer>
      </Dialog.Panel>
    </Dialog>
  </div>
</template>
