<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick, Teleport } from "vue";
import Lucide from "@/components/Base/Lucide";
import { useDropdownManager } from "@/composables/useDropdownManager";

export interface DropdownOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    modelValue: string | number | undefined;
    options: DropdownOption[];
    placeholder?: string;
    disabled?: boolean;
    size?: "sm" | "md" | "lg";
    width?: string;
    position?: "bottom" | "top";
    searchable?: boolean;
  }>(),
  {
    modelValue: "",
    placeholder: "Select...",
    disabled: false,
    size: "md",
    width: "auto",
    position: "bottom",
    searchable: false,
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string | number): void;
  (e: "change", value: string | number): void;
}>();

// Use global dropdown manager
const { generateId, openDropdown, closeDropdown, isDropdownOpen } = useDropdownManager();
const dropdownId = generateId();

const searchQuery = ref("");
const dropdownRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);

// Position for teleported dropdown
const panelStyle = ref<{
  top?: string;
  left?: string;
  width?: string;
  bottom?: string;
}>({
  top: "0px",
  left: "0px",
  width: "auto",
});

// Calculate panel position based on trigger element
const updatePanelPosition = () => {
  if (!triggerRef.value) return;
  
  const rect = triggerRef.value.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  const spaceBelow = viewportHeight - rect.bottom;
  const spaceAbove = rect.top;
  const panelHeight = 280; // Approximate max height
  
  // Determine if we should show above or below
  const showAbove = props.position === "top" || (spaceBelow < panelHeight && spaceAbove > spaceBelow);
  
  if (showAbove) {
    panelStyle.value = {
      bottom: `${viewportHeight - rect.top + 4}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
    };
  } else {
    panelStyle.value = {
      top: `${rect.bottom + 4}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
    };
  }
};

// Computed to check if this dropdown is open
const isOpen = computed(() => isDropdownOpen(dropdownId));

// Get selected option label
const selectedLabel = computed(() => {
  const option = props.options.find((opt) => opt.value === props.modelValue);
  return option?.label || props.placeholder;
});

// Filter options based on search
const filteredOptions = computed(() => {
  if (!props.searchable || !searchQuery.value) {
    return props.options;
  }
  const query = searchQuery.value.toLowerCase();
  return props.options.filter((opt) =>
    opt.label.toLowerCase().includes(query)
  );
});

// Size classes
const sizeClasses = computed(() => {
  switch (props.size) {
    case "sm":
      return "pl-2.5 pr-7 py-1 text-xs";
    case "lg":
      return "pl-4 pr-9 py-3 text-base";
    default:
      return "pl-3 pr-8 py-2 text-sm";
  }
});

const iconSizeClasses = computed(() => {
  switch (props.size) {
    case "sm":
      return "w-3 h-3 right-1.5";
    case "lg":
      return "w-5 h-5 right-3";
    default:
      return "w-4 h-4 right-2";
  }
});

// Toggle dropdown
const toggleDropdown = () => {
  if (props.disabled) return;
  if (isOpen.value) {
    closeDropdown(dropdownId);
  } else {
    openDropdown(dropdownId);
    searchQuery.value = "";
    nextTick(() => {
      updatePanelPosition();
    });
  }
};

// Select option
const selectOption = (option: DropdownOption) => {
  if (option.disabled) return;
  emit("update:modelValue", option.value);
  emit("change", option.value);
  closeDropdown(dropdownId);
};

// Close on click outside
const handleClickOutside = (event: MouseEvent) => {
  const target = event.target as Node;
  const isInsideTrigger = dropdownRef.value?.contains(target);
  const isInsidePanel = panelRef.value?.contains(target);
  
  if (!isInsideTrigger && !isInsidePanel) {
    closeDropdown(dropdownId);
  }
};

// Handle scroll/resize to update position
const handleScrollResize = () => {
  if (isOpen.value) {
    updatePanelPosition();
  }
};

// Close on escape key
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    closeDropdown(dropdownId);
  }
};

onMounted(() => {
  document.addEventListener("click", handleClickOutside);
  document.addEventListener("keydown", handleKeydown);
  window.addEventListener("scroll", handleScrollResize, true);
  window.addEventListener("resize", handleScrollResize);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
  document.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("scroll", handleScrollResize, true);
  window.removeEventListener("resize", handleScrollResize);
  // Clean up: close this dropdown if it's open when unmounting
  closeDropdown(dropdownId);
});

// Reset search when closed
watch(isOpen, (newVal) => {
  if (!newVal) {
    searchQuery.value = "";
  }
});
</script>

<template>
  <div class="relative inline-block" :style="{ width }" ref="dropdownRef">
    <!-- Trigger Button -->
    <button
      ref="triggerRef"
      type="button"
      class="w-full rounded-md bg-white text-slate-700 cursor-pointer text-left flex items-center justify-between transition-colors"
      :class="[
        sizeClasses,
        disabled ? 'opacity-50 cursor-not-allowed bg-slate-100' : 'hover:border-slate-400',
      ]"
      style="border: 1px solid #cbd5e1 !important;"
      :disabled="disabled"
      @click.stop="toggleDropdown"
    >
      <span class="truncate" :class="{ 'text-slate-400': !modelValue && modelValue !== 0 }">
        {{ selectedLabel }}
      </span>
      <Lucide
        :icon="isOpen ? 'ChevronUp' : 'ChevronDown'"
        :class="['absolute top-1/2 -translate-y-1/2 text-slate-400 transition-transform', iconSizeClasses]"
      />
    </button>

    <!-- Dropdown Panel - Teleported to body to avoid z-index/overflow issues -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-100 ease-out"
        enter-from-class="transform scale-95 opacity-0"
        enter-to-class="transform scale-100 opacity-100"
        leave-active-class="transition duration-75 ease-in"
        leave-from-class="transform scale-100 opacity-100"
        leave-to-class="transform scale-95 opacity-0"
      >
        <div
          v-if="isOpen"
          ref="panelRef"
          class="fixed min-w-[140px] bg-white border border-slate-200 rounded-lg shadow-lg"
          style="z-index: 9999;"
          :style="panelStyle"
        >
        <!-- Search Input (if searchable) -->
        <div v-if="searchable" class="p-2 border-b border-slate-100">
          <input
            v-model="searchQuery"
            type="text"
            class="w-full px-2 py-1.5 text-sm border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
            placeholder="Search..."
            @click.stop
          />
        </div>

        <!-- Options List -->
        <div class="max-h-64 overflow-y-auto custom-scrollbar">
          <div v-if="filteredOptions.length === 0" class="px-3 py-2 text-sm text-slate-400 text-center">
            No options found
          </div>
          <div
            v-for="option in filteredOptions"
            :key="option.value"
            class="px-3 py-2 text-sm cursor-pointer transition-colors"
            :class="[
              option.disabled
                ? 'text-slate-300 cursor-not-allowed'
                : 'hover:bg-slate-50',
              modelValue === option.value && !option.disabled
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-slate-700',
            ]"
            @click="selectOption(option)"
          >
            {{ option.label }}
          </div>
        </div>
      </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
/* Custom scrollbar for dropdown panels */
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 3px;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>
