import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface GeneralSettings {
  id: string;
  theme_color: string;
  timezone: string;
  language: string;
  date_format: string;
  time_format: string;
  currency: string;
  currency_symbol: string;
  currency_position: "before" | "after";
  thousand_separator: string;
  decimal_separator: string;
  session_timeout: number; // in minutes
  items_per_page: number;
  default_landing_page: string;
  email_notifications: boolean;
  auto_save_draft: boolean;
  created_at?: string;
  updated_at?: string;
}

const defaultSettings: Omit<GeneralSettings, "id"> = {
  theme_color: "#1e40af", // Default blue
  timezone: "Asia/Kuala_Lumpur",
  language: "en",
  date_format: "DD/MM/YYYY",
  time_format: "12h",
  currency: "MYR",
  currency_symbol: "RM",
  currency_position: "before",
  thousand_separator: ",",
  decimal_separator: ".",
  session_timeout: 30,
  items_per_page: 10,
  default_landing_page: "dashboard",
  email_notifications: true,
  auto_save_draft: true,
};

export const useGeneralSettingsStore = defineStore("generalSettings", () => {
  const settings = ref<GeneralSettings | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function fetchSettings() {
    loading.value = true;
    error.value = null;

    try {
      const { data, error: fetchError } = await supabase
        .from("general_settings")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (fetchError && fetchError.code !== "PGRST116") {
        throw fetchError;
      }

      if (!data) {
        // Create default settings if none exist
        const { data: newSettings, error: insertError } = await supabase
          .from("general_settings")
          .insert(defaultSettings)
          .select()
          .single();

        if (insertError) {
          console.error("Failed to create default settings:", insertError);
          settings.value = { id: "", ...defaultSettings };
          return { data: settings.value, error: null };
        }

        settings.value = newSettings;
        return { data: newSettings, error: null };
      }

      settings.value = data;
      return { data, error: null };
    } catch (err) {
      console.error("Error fetching general settings:", err);
      error.value = err instanceof Error ? err.message : "Failed to fetch settings";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  async function updateSettings(updates: Partial<GeneralSettings>) {
    if (!settings.value?.id) {
      return { data: null, error: "No settings to update" };
    }

    loading.value = true;
    error.value = null;

    try {
      const { data, error: updateError } = await supabase
        .from("general_settings")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", settings.value.id)
        .select()
        .single();

      if (updateError) throw updateError;

      settings.value = data;
      
      // Apply theme color if changed
      if (updates.theme_color) {
        applyThemeColor(updates.theme_color);
      }

      return { data, error: null };
    } catch (err) {
      console.error("Error updating general settings:", err);
      error.value = err instanceof Error ? err.message : "Failed to update settings";
      return { data: null, error: error.value };
    } finally {
      loading.value = false;
    }
  }

  function applyThemeColor(color: string) {
    // Convert hex to RGB
    const hex = color.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    const rgbValue = `${r} ${g} ${b}`;
    
    // Calculate darker shade for theme-2 (reduce each component by ~10%)
    const r2 = Math.max(0, Math.floor(r * 0.85));
    const g2 = Math.max(0, Math.floor(g * 0.85));
    const b2 = Math.max(0, Math.floor(b * 0.85));
    const rgbValue2 = `${r2} ${g2} ${b2}`;

    // Set CSS custom properties for all theme colors
    document.documentElement.style.setProperty("--color-primary", rgbValue);
    document.documentElement.style.setProperty("--color-theme-1", rgbValue);
    document.documentElement.style.setProperty("--color-theme-2", rgbValue2);
    
    // Store in localStorage for persistence
    localStorage.setItem("theme_color", color);
  }

  function loadThemeFromStorage() {
    const savedColor = localStorage.getItem("theme_color");
    if (savedColor) {
      applyThemeColor(savedColor);
    }
  }

  // Format date according to settings
  function formatDate(date: string | Date): string {
    const d = new Date(date);
    const format = settings.value?.date_format || "DD/MM/YYYY";
    
    const day = d.getDate().toString().padStart(2, "0");
    const month = (d.getMonth() + 1).toString().padStart(2, "0");
    const year = d.getFullYear();

    switch (format) {
      case "MM/DD/YYYY":
        return `${month}/${day}/${year}`;
      case "YYYY-MM-DD":
        return `${year}-${month}-${day}`;
      case "DD/MM/YYYY":
      default:
        return `${day}/${month}/${year}`;
    }
  }

  // Format time according to settings
  function formatTime(date: string | Date): string {
    const d = new Date(date);
    const format = settings.value?.time_format || "12h";
    
    if (format === "24h") {
      return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  }

  // Format currency according to settings
  function formatCurrency(amount: number): string {
    const symbol = settings.value?.currency_symbol || "RM";
    const position = settings.value?.currency_position || "before";
    const formatted = amount.toFixed(2);

    return position === "before" ? `${symbol}${formatted}` : `${formatted}${symbol}`;
  }

  return {
    settings,
    loading,
    error,
    fetchSettings,
    updateSettings,
    applyThemeColor,
    loadThemeFromStorage,
    formatDate,
    formatTime,
    formatCurrency,
  };
});
