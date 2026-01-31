<script lang="ts">
export default {
  inheritAttrs: false,
};

type Variant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "pending"
  | "danger"
  | "dark"
  | "outline-primary"
  | "outline-secondary"
  | "outline-success"
  | "outline-warning"
  | "outline-pending"
  | "outline-danger"
  | "outline-dark"
  | "soft-primary"
  | "soft-secondary"
  | "soft-success"
  | "soft-warning"
  | "soft-pending"
  | "soft-danger"
  | "soft-dark";

interface AlertProps {
  variant?: Variant;
  dismissible?: boolean;
}
</script>

<script setup lang="ts">
import _ from "lodash";
import { twMerge } from "tailwind-merge";
import { computed, useAttrs, ref } from "vue";

const { variant = "primary", dismissible = false } = defineProps<AlertProps>();

const attrs = useAttrs();
const show = ref(true);

// Variant styles
const primary = ["bg-primary border-primary text-white"];
const secondary = ["bg-secondary/70 border-secondary text-slate-500 dark:border-darkmode-400 dark:bg-darkmode-400 dark:text-slate-300"];
const success = ["bg-success border-success text-slate-900"];
const warning = ["bg-warning border-warning text-slate-900"];
const pending = ["bg-pending border-pending text-white"];
const danger = ["bg-danger border-danger text-white"];
const dark = ["bg-dark border-dark text-white dark:bg-darkmode-800 dark:border-transparent"];

const outlinePrimary = ["border-primary text-primary"];
const outlineSecondary = ["border-secondary text-slate-500 dark:border-darkmode-100/40 dark:text-slate-300"];
const outlineSuccess = ["border-success text-success"];
const outlineWarning = ["border-warning text-warning"];
const outlinePending = ["border-pending text-pending"];
const outlineDanger = ["border-danger text-danger"];
const outlineDark = ["border-dark text-dark dark:border-darkmode-800 dark:text-slate-300"];

const softPrimary = ["bg-primary/20 border-primary/20 text-primary dark:border-primary"];
const softSecondary = ["bg-slate-300/20 border-secondary/20 text-slate-500 dark:bg-darkmode-100/20 dark:border-darkmode-100/30 dark:text-slate-300"];
const softSuccess = ["bg-success/20 border-success/20 text-success"];
const softWarning = ["bg-warning/20 border-warning/20 text-warning"];
const softPending = ["bg-pending/20 border-pending/20 text-pending"];
const softDanger = ["bg-danger/20 border-danger/20 text-danger"];
const softDark = ["bg-dark/20 border-dark/20 text-dark dark:bg-darkmode-800/30 dark:border-darkmode-800/60 dark:text-slate-300"];

const computedClass = computed(() =>
  twMerge([
    "relative border rounded-md px-5 py-4",
    variant == "primary" && primary,
    variant == "secondary" && secondary,
    variant == "success" && success,
    variant == "warning" && warning,
    variant == "pending" && pending,
    variant == "danger" && danger,
    variant == "dark" && dark,
    variant == "outline-primary" && outlinePrimary,
    variant == "outline-secondary" && outlineSecondary,
    variant == "outline-success" && outlineSuccess,
    variant == "outline-warning" && outlineWarning,
    variant == "outline-pending" && outlinePending,
    variant == "outline-danger" && outlineDanger,
    variant == "outline-dark" && outlineDark,
    variant == "soft-primary" && softPrimary,
    variant == "soft-secondary" && softSecondary,
    variant == "soft-success" && softSuccess,
    variant == "soft-warning" && softWarning,
    variant == "soft-pending" && softPending,
    variant == "soft-danger" && softDanger,
    variant == "soft-dark" && softDark,
    dismissible && "pr-12",
    typeof attrs.class === "string" && attrs.class,
  ])
);

const dismiss = () => {
  show.value = false;
};
</script>

<template>
  <div v-if="show" :class="computedClass" v-bind="_.omit(attrs, 'class')" role="alert">
    <slot></slot>
    <button
      v-if="dismissible"
      type="button"
      class="absolute top-0 right-0 p-4 text-current opacity-70 hover:opacity-100"
      @click="dismiss"
    >
      <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  </div>
</template>
