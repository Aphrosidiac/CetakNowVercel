import { ref } from "vue";

// Global state to track the currently open dropdown
const currentOpenDropdownId = ref<string | null>(null);

let dropdownCounter = 0;

export function useDropdownManager() {
  // Generate unique ID for each dropdown instance
  const generateId = () => {
    dropdownCounter++;
    return `dropdown-${dropdownCounter}-${Date.now()}`;
  };

  // Open a dropdown (closes any other open dropdown)
  const openDropdown = (id: string) => {
    currentOpenDropdownId.value = id;
  };

  // Close a specific dropdown
  const closeDropdown = (id: string) => {
    if (currentOpenDropdownId.value === id) {
      currentOpenDropdownId.value = null;
    }
  };

  // Close all dropdowns
  const closeAllDropdowns = () => {
    currentOpenDropdownId.value = null;
  };

  // Check if a specific dropdown is open
  const isDropdownOpen = (id: string) => {
    return currentOpenDropdownId.value === id;
  };

  return {
    currentOpenDropdownId,
    generateId,
    openDropdown,
    closeDropdown,
    closeAllDropdowns,
    isDropdownOpen,
  };
}
