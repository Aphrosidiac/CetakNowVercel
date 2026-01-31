<script setup lang="ts">
import { twMerge } from "tailwind-merge";
import * as lucideIcons from "lucide-vue-next";
import { computed, useAttrs } from "vue";

export interface LucideProps {
  icon: keyof typeof lucideIcons;
}

const { icon } = defineProps<LucideProps>();

const attrs = useAttrs();

const computedClass = computed(() =>
  twMerge(["stroke-1.5 w-5 h-5", typeof attrs.class === "string" && attrs.class])
);

const IconComponent = computed(() => {
  return lucideIcons[icon] as any;
});
</script>

<template>
  <component :is="IconComponent" :class="computedClass" v-bind="attrs" />
</template>
