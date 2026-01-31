<script setup lang="ts">
import { RouterView } from "vue-router";
import { onMounted } from "vue";
import { useGeneralSettingsStore } from "@/stores/generalSettings";

const generalSettingsStore = useGeneralSettingsStore();

onMounted(() => {
  // Load theme color from localStorage on app startup
  generalSettingsStore.loadThemeFromStorage();
});
</script>

<template>
  <RouterView />
</template>
