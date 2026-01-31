<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import Lucide from "@/components/Base/Lucide/Lucide.vue";
import Button from "@/components/Base/Button";
import { useAuthStore } from "@/stores/auth";
import { useAttendanceStore } from "@/stores/attendance";
import { format } from "date-fns";

const authStore = useAuthStore();
const attendanceStore = useAttendanceStore();

const loading = ref(false);
const cameraActive = ref(false);
const capturedImage = ref<string | null>(null);
const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const stream = ref<MediaStream | null>(null);
const errorMessage = ref<string | null>(null);
const successMessage = ref<string | null>(null);

const currentTime = ref(new Date());
let clockInterval: ReturnType<typeof setInterval> | null = null;

onMounted(async () => {
  await attendanceStore.fetchSettings();
  if (authStore.user?.id) {
    await attendanceStore.fetchTodayRecord(authStore.user.id);
    await attendanceStore.fetchMyRecords(authStore.user.id);
  }

  // Update clock every second
  clockInterval = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);
});

const formattedTime = computed(() => {
  return format(currentTime.value, "HH:mm:ss");
});

const formattedDate = computed(() => {
  return format(currentTime.value, "EEEE, d MMMM yyyy");
});

const canClockIn = computed(() => {
  return !attendanceStore.todayRecord?.clock_in_time;
});

const canClockOut = computed(() => {
  return (
    attendanceStore.todayRecord?.clock_in_time &&
    !attendanceStore.todayRecord?.clock_out_time
  );
});

const hasClockedOut = computed(() => {
  return (
    attendanceStore.todayRecord?.clock_in_time &&
    attendanceStore.todayRecord?.clock_out_time
  );
});

// Start camera
const startCamera = async () => {
  try {
    errorMessage.value = null;
    stream.value = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 640, height: 480 },
      audio: false,
    });
    if (videoRef.value) {
      videoRef.value.srcObject = stream.value;
      cameraActive.value = true;
    }
  } catch (err: any) {
    console.error("Error accessing camera:", err);
    errorMessage.value = "Unable to access camera. Please allow camera permissions or use gallery upload.";
  }
};

// Stop camera
const stopCamera = () => {
  if (stream.value) {
    stream.value.getTracks().forEach((track) => track.stop());
    stream.value = null;
  }
  cameraActive.value = false;
};

// Capture photo from camera
const capturePhoto = () => {
  if (!videoRef.value || !canvasRef.value) return;

  const video = videoRef.value;
  const canvas = canvasRef.value;
  const context = canvas.getContext("2d");

  if (!context) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  context.drawImage(video, 0, 0);

  capturedImage.value = canvas.toDataURL("image/jpeg", 0.8);
  stopCamera();
};

// Handle file upload from gallery
const handleFileUpload = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    errorMessage.value = "Please select an image file.";
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    capturedImage.value = e.target?.result as string;
  };
  reader.readAsDataURL(file);
};

// Open file picker
const openGallery = () => {
  fileInputRef.value?.click();
};

// Retake photo
const retakePhoto = () => {
  capturedImage.value = null;
  startCamera();
};

// Clear captured image
const clearImage = () => {
  capturedImage.value = null;
};

// Convert data URL to Blob
const dataURLtoBlob = (dataURL: string): Blob => {
  const arr = dataURL.split(",");
  const mime = arr[0].match(/:(.*?);/)?.[1] || "image/jpeg";
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
};

// Submit clock in
const submitClockIn = async () => {
  if (!capturedImage.value || !authStore.user?.id) return;

  loading.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    // Upload photo
    const blob = dataURLtoBlob(capturedImage.value);
    const photoUrl = await attendanceStore.uploadPhoto(blob, authStore.user.id, "in");

    // Get location (optional)
    let location: { lat: number; lng: number } | undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
      });
      location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch {
      // Location not available, continue without it
    }

    // Clock in
    await attendanceStore.clockIn(authStore.user.id, photoUrl, location);

    successMessage.value = "Successfully clocked in!";
    capturedImage.value = null;

    // Refresh records
    await attendanceStore.fetchMyRecords(authStore.user.id);
  } catch (err: any) {
    errorMessage.value = err.message || "Failed to clock in. Please try again.";
  } finally {
    loading.value = false;
  }
};

// Submit clock out
const submitClockOut = async () => {
  if (!capturedImage.value || !authStore.user?.id || !attendanceStore.todayRecord?.id) return;

  loading.value = true;
  errorMessage.value = null;
  successMessage.value = null;

  try {
    // Upload photo
    const blob = dataURLtoBlob(capturedImage.value);
    const photoUrl = await attendanceStore.uploadPhoto(blob, authStore.user.id, "out");

    // Get location (optional)
    let location: { lat: number; lng: number } | undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
      });
      location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch {
      // Location not available, continue without it
    }

    // Clock out
    await attendanceStore.clockOut(attendanceStore.todayRecord.id, photoUrl, location);

    successMessage.value = "Successfully clocked out!";
    capturedImage.value = null;

    // Refresh records
    await attendanceStore.fetchMyRecords(authStore.user.id);
  } catch (err: any) {
    errorMessage.value = err.message || "Failed to clock out. Please try again.";
  } finally {
    loading.value = false;
  }
};

// Format time for display
const formatTime = (dateString: string | null) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "hh:mm a");
};

// Format date for display
const formatDateShort = (dateString: string) => {
  return format(new Date(dateString), "EEE, d MMM");
};

// Format minutes as hours and minutes
const formatLateTime = (minutes: number) => {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) {
    return `${hours} hour${hours > 1 ? 's' : ''}`;
  }
  return `${hours}h ${mins}m`;
};
</script>

<template>
  <div class="p-5">
    <!-- Header -->
    <div class="flex items-center justify-between mb-8">
      <div>
        <h2 class="text-2xl font-bold">Attendance</h2>
        <p class="text-slate-500 mt-1">Clock in and out with selfie verification</p>
      </div>
    </div>

    <!-- Current Time Display -->
    <div class="box p-6 mb-6 text-center bg-gradient-to-r from-primary/10 to-primary/5">
      <div class="text-5xl font-bold text-primary font-mono">{{ formattedTime }}</div>
      <div class="text-lg text-slate-600 mt-2">{{ formattedDate }}</div>
    </div>

    <!-- Today's Status -->
    <div class="box p-6 mb-6">
      <h3 class="text-lg font-semibold mb-4">Today's Status</h3>
      
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <!-- Clock In Time -->
        <div class="p-4 bg-slate-50 rounded-lg text-center">
          <Lucide icon="LogIn" class="w-8 h-8 mx-auto text-green-500 mb-2" />
          <div class="text-sm text-slate-500">Clock In</div>
          <div class="text-lg font-semibold">
            {{ formatTime(attendanceStore.todayRecord?.clock_in_time || null) }}
          </div>
          <div
            v-if="attendanceStore.todayRecord?.is_late"
            class="text-xs text-red-500 mt-1"
          >
            Late by {{ formatLateTime(attendanceStore.todayRecord.late_minutes) }}
          </div>
        </div>

        <!-- Clock Out Time -->
        <div class="p-4 bg-slate-50 rounded-lg text-center">
          <Lucide icon="LogOut" class="w-8 h-8 mx-auto text-red-500 mb-2" />
          <div class="text-sm text-slate-500">Clock Out</div>
          <div class="text-lg font-semibold">
            {{ formatTime(attendanceStore.todayRecord?.clock_out_time || null) }}
          </div>
        </div>

        <!-- Work Hours -->
        <div class="p-4 bg-slate-50 rounded-lg text-center">
          <Lucide icon="Clock" class="w-8 h-8 mx-auto text-blue-500 mb-2" />
          <div class="text-sm text-slate-500">Work Hours</div>
          <div class="text-lg font-semibold">
            {{
              attendanceStore.todayRecord?.total_work_minutes
                ? Math.floor(attendanceStore.todayRecord.total_work_minutes / 60) +
                  "h " +
                  (attendanceStore.todayRecord.total_work_minutes % 60) +
                  "m"
                : "-"
            }}
          </div>
        </div>

        <!-- Status -->
        <div class="p-4 bg-slate-50 rounded-lg text-center">
          <Lucide
            :icon="hasClockedOut ? 'CheckCircle' : canClockOut ? 'Circle' : 'AlertCircle'"
            :class="[
              'w-8 h-8 mx-auto mb-2',
              hasClockedOut ? 'text-green-500' : canClockOut ? 'text-yellow-500' : 'text-slate-400',
            ]"
          />
          <div class="text-sm text-slate-500">Status</div>
          <div class="text-lg font-semibold">
            {{ hasClockedOut ? "Complete" : canClockOut ? "Working" : "Not Started" }}
          </div>
        </div>
      </div>
    </div>

    <!-- Clock In/Out Section -->
    <div class="box p-6 mb-6">
      <h3 class="text-lg font-semibold mb-4">
        {{ canClockIn ? "Clock In" : canClockOut ? "Clock Out" : "Attendance Complete" }}
      </h3>

      <!-- Already completed message -->
      <div v-if="hasClockedOut" class="text-center py-8">
        <Lucide icon="CheckCircle" class="w-16 h-16 mx-auto text-green-500 mb-4" />
        <p class="text-lg text-slate-600">You have completed your attendance for today.</p>
        <p class="text-sm text-slate-500 mt-2">See you tomorrow!</p>
      </div>

      <!-- Camera/Upload Section -->
      <div v-else>
        <!-- Messages -->
        <div
          v-if="errorMessage"
          class="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600"
        >
          {{ errorMessage }}
        </div>
        <div
          v-if="successMessage"
          class="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg text-green-600"
        >
          {{ successMessage }}
        </div>

        <!-- Camera Preview / Captured Image -->
        <div class="relative max-w-md mx-auto mb-6">
          <!-- Video Preview -->
          <div
            v-if="cameraActive && !capturedImage"
            class="relative aspect-[4/3] bg-black rounded-lg overflow-hidden"
          >
            <video
              ref="videoRef"
              autoplay
              playsinline
              class="w-full h-full object-cover"
            ></video>
            <button
              @click="capturePhoto"
              class="absolute bottom-4 left-1/2 -translate-x-1/2 w-16 h-16 bg-white rounded-full border-4 border-primary flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            >
              <div class="w-12 h-12 bg-primary rounded-full"></div>
            </button>
          </div>

          <!-- Captured Image Preview -->
          <div
            v-else-if="capturedImage"
            class="relative aspect-[4/3] bg-black rounded-lg overflow-hidden"
          >
            <img :src="capturedImage" class="w-full h-full object-cover" alt="Captured selfie" />
            <div class="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3">
              <Button variant="danger" @click="clearImage">
                <Lucide icon="X" class="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button variant="primary" @click="retakePhoto">
                <Lucide icon="Camera" class="w-4 h-4 mr-2" />
                Retake
              </Button>
            </div>
          </div>

          <!-- Start Camera / Upload Buttons -->
          <div v-else class="aspect-[4/3] bg-slate-100 rounded-lg flex flex-col items-center justify-center gap-4">
            <Lucide icon="Camera" class="w-16 h-16 text-slate-400" />
            <p class="text-slate-500">Take a selfie to {{ canClockIn ? "clock in" : "clock out" }}</p>
            <div class="flex gap-3">
              <Button variant="primary" @click="startCamera">
                <Lucide icon="Camera" class="w-4 h-4 mr-2" />
                Open Camera
              </Button>
              <Button
                v-if="attendanceStore.settings?.allow_gallery_upload"
                variant="outline-secondary"
                @click="openGallery"
              >
                <Lucide icon="Image" class="w-4 h-4 mr-2" />
                Gallery
              </Button>
            </div>
          </div>
        </div>

        <!-- Hidden canvas for capture -->
        <canvas ref="canvasRef" class="hidden"></canvas>

        <!-- Hidden file input -->
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          class="hidden"
          @change="handleFileUpload"
        />

        <!-- Submit Button -->
        <div v-if="capturedImage" class="text-center">
          <Button
            v-if="canClockIn"
            variant="success"
            size="lg"
            :loading="loading"
            @click="submitClockIn"
          >
            <Lucide icon="LogIn" class="w-5 h-5 mr-2" />
            Confirm Clock In
          </Button>
          <Button
            v-else-if="canClockOut"
            variant="danger"
            size="lg"
            :loading="loading"
            @click="submitClockOut"
          >
            <Lucide icon="LogOut" class="w-5 h-5 mr-2" />
            Confirm Clock Out
          </Button>
        </div>
      </div>
    </div>

    <!-- Recent Attendance History -->
    <div class="box p-6">
      <h3 class="text-lg font-semibold mb-4">Recent Attendance</h3>

      <div v-if="attendanceStore.myRecords.length === 0" class="text-center py-8 text-slate-500">
        No attendance records found.
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left">
          <thead>
            <tr class="border-b">
              <th class="pb-3 font-semibold">Date</th>
              <th class="pb-3 font-semibold">Clock In</th>
              <th class="pb-3 font-semibold">Clock Out</th>
              <th class="pb-3 font-semibold">Hours</th>
              <th class="pb-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="record in attendanceStore.myRecords.slice(0, 10)"
              :key="record.id"
              class="border-b last:border-0"
            >
              <td class="py-3">{{ formatDateShort(record.attendance_date) }}</td>
              <td class="py-3">{{ formatTime(record.clock_in_time) }}</td>
              <td class="py-3">{{ formatTime(record.clock_out_time) }}</td>
              <td class="py-3">
                {{
                  record.total_work_minutes
                    ? Math.floor(record.total_work_minutes / 60) +
                      "h " +
                      (record.total_work_minutes % 60) +
                      "m"
                    : "-"
                }}
              </td>
              <td class="py-3">
                <span
                  v-if="record.is_late"
                  class="px-2 py-1 text-xs font-medium bg-red-100 text-red-600 rounded-full"
                >
                  Late
                </span>
                <span
                  v-else-if="record.clock_in_time"
                  class="px-2 py-1 text-xs font-medium bg-green-100 text-green-600 rounded-full"
                >
                  On Time
                </span>
                <span
                  v-if="record.is_suspicious"
                  class="ml-2 px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-600 rounded-full"
                >
                  Flagged
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
